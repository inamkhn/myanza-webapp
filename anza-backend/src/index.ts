require("dotenv").config();
import cors from "cors";
import cookieParser from "cookie-parser";
import express, { Application, Request, Response, NextFunction } from "express";
import http from "http";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { typeDefs, resolvers } from "./schemas/app/schema";
import { appMiddleware } from "./middleware/app.middleware";
import { guestMiddleware } from "./middleware/guest.middleware";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { AuthDirective } from "./common/directives/auth.directive";
import { VerificationSessionDirective } from "./common/directives/verificationSession.directive";
import { VerifiedUserDirective } from "./common/directives/verifiedUser.directive";
import { mapSchema, getDirective, MapperKind } from "@graphql-tools/utils";
import { initOtpJob } from "./jobs/otpJob";
import { graphqlUploadExpress } from "graphql-upload";
import path from "path";
import { WebSocketServer } from "ws";
import { useServer } from "graphql-ws/lib/use/ws";
import { pubsub, redisClient } from "./common/pubsub";
import "./jobs/worker";
import { startCronJobs } from "./cron";
import session from "express-session";
import { checkElasticConnection } from "./shared/core/elastic.client";
import { logger } from "./common/logger/logger";
import { initSocketServer, registerPresenceHandlers } from "./sockets";
import {
  dashboardResolvers,
  dashboardTypeDefs,
} from "./schemas/dashboard/schema";
import { dashboardMiddleware } from "./middleware/dashboard.middleware";
import { deviceMiddleware } from "./middleware/device.middleware";
import { notificationTypeRegistry } from "./core/notification/registry";
const connectRedis = require("connect-redis");
const RedisStore = connectRedis(session);
const {
  ApolloServerPluginLandingPageLocalDefault,
} = require("@apollo/server/plugin/landingPage/default");

const app: Application = express();
app.use(cookieParser());
app.use(deviceMiddleware);

app.set("trust proxy", true);
app.use(guestMiddleware);

const allowedOrigins = [
  "https://myanza.com",
  "https://www.myanza.com",
  "http://api.myanza.com",
  "https://api.myanza.com",
  "https://sandbox.embed.apollographql.com",
  "https://studio.apollographql.com",
  "https://dashboard.myanza.com",
  "https://www.dashboard.myanza.com",
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        origin.includes("ngrok")
      ) {
        callback(null, true);
      } else {
        const additionalOrigins = process.env.ALLOWED_ORIGINS
          ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
          : [];
        const allAllowedOrigins = [...allowedOrigins, ...additionalOrigins];

        if (allAllowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          console.warn(`CORS rejected from origin: ${origin}`);
          callback(new Error("Not allowed by CORS"));
        }
      }
    },
    credentials: true,
  }),
);
app.use(
  session({
    name: "sid",
    secret: process.env.SESSION_SECRET || "SESSION_SECRET",
    resave: false,
    saveUninitialized: false,
    store: new RedisStore({ client: redisClient }),
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      domain:
        process.env.NODE_ENV === "production" ||
        process.env.NODE_ENV === "development"
          ? ".myanza.com"
          : undefined,
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    },
  }),
);
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
app.use("/assets", express.static(path.join(__dirname, "../assets")));

app.get("/health", (_req, res) => {
  res.status(200).send("OK");
});

app.get(
  "/verification/document/:token",
  async (req: Request, res: Response) => {
    try {
      const { token } = req.params;

      // Check Redis connection
      try {
        await redisClient.ping();
      } catch (redisError) {
        return res.status(500).json({ error: "Database connection error" });
      }

      const tokenData = await redisClient.get(`verification:temp:${token}`);

      if (!tokenData) {
        console.log("❌ Token not found or expired");
        return res.status(404).json({
          error:
            "This document is no longer available (token expired or invalid)",
        });
      }

      const { fileUrl } = JSON.parse(tokenData);

      let safeFileUrl = fileUrl;

      // Remove leading slash if exists
      if (safeFileUrl.startsWith("/")) {
        safeFileUrl = safeFileUrl.slice(1);
      }

      // Remove "uploads/" prefix if it exists
      safeFileUrl = safeFileUrl.replace(/^uploads\//, "");

      // Correct path join
      const uploadsRoot = path.resolve(__dirname, "..", "..", "uploads");
      const filePath = path.join(uploadsRoot, safeFileUrl);

      // Check if file exists
      const fs = require("fs");
      if (!fs.existsSync(filePath)) {
        return res
          .status(404)
          .json({ error: "This document is no longer available" });
      }

      // Serve the file
      res.sendFile(filePath);
    } catch (error) {
      console.error("Error serving verification document:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

app.use(express.json());

app.use(
  graphqlUploadExpress({
    maxFileSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 5,
  }),
);

initOtpJob();

const runtimeEnv = (process.env.NODE_ENV || "").toLowerCase();
const isLocalEnv = runtimeEnv === "local";

async function startServer() {
  let appSchema = makeExecutableSchema({ typeDefs, resolvers });
  let dashboardSchema = makeExecutableSchema({
    typeDefs: dashboardTypeDefs,
    resolvers: dashboardResolvers,
  });

  function applyDirectives(schema: any) {
    return (appSchema = mapSchema(schema, {
      [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
        const authDirective = getDirective(schema, fieldConfig, "auth")?.[0];
        const verificationSessionDirective = getDirective(
          schema,
          fieldConfig,
          "verificationSession",
        )?.[0];
        const verifiedUserDirective = getDirective(
          schema,
          fieldConfig,
          "verifiedUser",
        )?.[0];
        if (authDirective) {
          const originalResolver =
            fieldConfig.resolve || ((parent: any) => parent);
          fieldConfig.resolve = async function (parent, args, context, info) {
            return AuthDirective.resolve(
              originalResolver,
              parent,
              args,
              context,
              info,
            );
          };
        }
        if (verificationSessionDirective) {
          const originalResolver =
            fieldConfig.resolve || ((parent: any) => parent);
          fieldConfig.resolve = async function (parent, args, context, info) {
            return VerificationSessionDirective.resolve(
              originalResolver,
              parent,
              args,
              context,
              info,
            );
          };
        }
        if (verifiedUserDirective) {
          const originalResolver =
            fieldConfig.resolve || ((parent: any) => parent);
          fieldConfig.resolve = async function (parent, args, context, info) {
            return VerifiedUserDirective.resolve(
              originalResolver,
              parent,
              args,
              context,
              info,
            );
          };
        }
        return fieldConfig;
      },
    }));
  }

  const httpServer = http.createServer(app);
  const finalAppSchema = applyDirectives(appSchema);
  const finalDashboardSchema = applyDirectives(dashboardSchema);

  const strictHosts = new Set([
    "myanza.com",
    "www.myanza.com",
    "dashboard.myanza.com",
    "www.dashboard.myanza.com",
    "api.myanza.com",
  ]);

  console.log("isLocalEnv", isLocalEnv);

  const nodeEnv = (process.env.NODE_ENV || "").toLowerCase();
  const isProdOrDevEnv =
    nodeEnv === "production" || nodeEnv === "development";

  const isAllowedWsOrigin = (origin?: string): boolean => {
    if (isLocalEnv) {
      if (!origin) return true;
      try {
        const { hostname } = new URL(origin);
        return (
          hostname === "localhost" ||
          hostname === "127.0.0.1" ||
          hostname.endsWith("apollographql.com")
        );
      } catch {
        return false;
      }
    }

    if (!isProdOrDevEnv) return false;
    if (!origin) return false;

    try {
      const { hostname } = new URL(origin);
      if (hostname.endsWith("apollographql.com")) return true;
      return strictHosts.has(hostname);
    } catch {
      return false;
    }
  };

  const wsServerApp = new WebSocketServer({
    noServer: true,
    verifyClient: ({ origin }: { origin?: string }) => {
      if (isAllowedWsOrigin(origin)) {
        return true;
      }
      console.warn(`WebSocket connection rejected from origin: ${origin}`);
      return false;
    },
  });

  useServer(
    {
      schema: finalAppSchema,
      context: async (_ctx: any, _msg: any, _args: any) => {
        return { pubsub };
      },
    },
    wsServerApp as any,
  );

  const wsServerDashboard = new WebSocketServer({
    noServer: true,
    verifyClient: ({ origin }: { origin?: string }) => {
      if (isAllowedWsOrigin(origin)) {
        return true;
      }
      console.warn(`WebSocket connection rejected from origin: ${origin}`);
      return false;
    },
  });

  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (err) {
      let message = err.message;
      let code = "INTERNAL_SERVER_ERROR";

      if (message.includes("maxFiles")) {
        message = "You can upload a maximum of 5 files.";
        code = "MAX_FILE_LIMIT_EXCEEDED";
      } else if (message.includes("File too large")) {
        message = "File size exceeds the 10MB limit.";
        code = "MAX_FILE_SIZE_EXCEEDED";
      }

      return res.status(400).json({
        errors: [
          {
            message,
            locations: null,
            path: null,
            extensions: { code },
          },
        ],
      });
    }

    next();
  });

  const plugins = [ApolloServerPluginDrainHttpServer({ httpServer })];

  // if (!isProd) {
  plugins.push(ApolloServerPluginLandingPageLocalDefault());
  // }
  //  Setup Apollo Server v4
  const appGraphQLServer = new ApolloServer({
    schema: finalAppSchema,
    introspection: true,
    formatError: (formattedError, error) => {
      const code =
        (formattedError.extensions as any)?.code || "INTERNAL_SERVER_ERROR";
      const shouldLog = code !== "UNAUTHENTICATED" && code !== "FORBIDDEN";

      const logMeta = {
        message: formattedError.message,
        code,
        path: formattedError.path,
        stack: (error as any)?.stack ?? null,
        variables: (error as any)?.extensions?.exception?.variables ?? null,
        timestamp: new Date().toISOString(),
      };

      if (
        shouldLog &&
        (process.env.NODE_ENV === "production" ||
          process.env.NODE_ENV === "development")
      ) {
        // send to ES
        try {
          logger.error("GraphQL Error", logMeta);
        } catch (error) {
          console.error("Error sending to ES:", error);
        }
        return {
          message: formattedError.message,
          extensions: { code },
        };
      } else {
        console.error("GraphQL Error (dev):", logMeta);
        return formattedError;
      }
    },
    cache: "bounded",
    csrfPrevention: false,
    plugins: plugins,
  });

  const dashboardGraphQLServer = new ApolloServer({
    schema: finalDashboardSchema,
    introspection: true,
    formatError: (formattedError, error) => {
      const code =
        (formattedError.extensions as any)?.code || "INTERNAL_SERVER_ERROR";
      const shouldLog = code !== "UNAUTHENTICATED" && code !== "FORBIDDEN";

      const logMeta = {
        message: formattedError.message,
        code,
        path: formattedError.path,
        stack: (error as any)?.stack ?? null,
        variables: (error as any)?.extensions?.exception?.variables ?? null,
        timestamp: new Date().toISOString(),
      };

      if (
        shouldLog &&
        (process.env.NODE_ENV === "production" ||
          process.env.NODE_ENV === "development")
      ) {
        // send to ES
        try {
          logger.error("GraphQL Error", logMeta);
        } catch (error) {
          console.error("Error sending to ES:", error);
        }
        return {
          message: formattedError.message,
          extensions: { code },
        };
      } else {
        console.error("GraphQL Error (dev):", logMeta);
        return formattedError;
      }
    },
    cache: "bounded",
    csrfPrevention: false,
    plugins: plugins,
  });

  await appGraphQLServer.start();
  await dashboardGraphQLServer.start();

  useServer(
    {
      schema: finalDashboardSchema,
      context: async (_ctx: any, _msg: any, _args: any) => {
        return { pubsub };
      },
    },
    wsServerDashboard as any,
  );

  httpServer.on("upgrade", (request, socket, head) => {
    const requestPath = (request.url || "").split("?")[0];

    if (requestPath === "/graphql") {
      (wsServerApp as any).handleUpgrade(request, socket, head, (ws: any) => {
        (wsServerApp as any).emit("connection", ws, request);
      });
      return;
    }

    if (requestPath === "/dashboard/graphql") {
      (wsServerDashboard as any).handleUpgrade(
        request,
        socket,
        head,
        (ws: any) => {
          (wsServerDashboard as any).emit("connection", ws, request);
        },
      );
      return;
    }

    socket.destroy();
  });

  app.use(
    "/graphql",
    expressMiddleware(appGraphQLServer, {
      context: async ({ req, res }) => {
        const user = await appMiddleware(req, res);
        return { user, req, res, session: req.session, pubsub };
      },
    }),
  );

  app.use(
    "/dashboard/graphql",
    expressMiddleware(dashboardGraphQLServer, {
      context: async ({ req, res }) => {
        const user = await dashboardMiddleware(req, res);
        return { user, req, res, session: req.session, pubsub };
      },
    }),
  );
  try {
    await checkElasticConnection();
  } catch (error) {
    console.error("Elasticsearch connection failed");
  }

  const io = await initSocketServer(httpServer);
  // register presence handlers
  io.on("connection", (socket) => {
    registerPresenceHandlers(socket);
  });

  // Start server
  const PORT = process.env.PORT || 4000;
  httpServer.listen(PORT, () => {
    console.log(`🚀 Server ready at http://localhost:${PORT}/graphql`);
    console.log(` Subscriptions ready at ws://localhost:${PORT}/graphql`);
    console.log(` CSRF protection: Disabled for development`);
    startCronJobs();
  });
  await notificationTypeRegistry.load();

}
startServer();
