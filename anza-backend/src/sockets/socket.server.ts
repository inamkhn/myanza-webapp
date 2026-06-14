import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { redisClient } from "../common/pubsub";

let io: Server | null = null;

export const initSocketServer = async (server: any) => {
  if (io) return io;

  const allowedOrigins =
    process.env.NODE_ENV === "local"
      ? [
          "http://localhost:3000",
          "http://localhost:8081",
          "http://127.0.0.1:8081",
        ]
      : ["https://myanza.com", "https://www.myanza.com"];

  io = new Server(server, {
    path: "/socket.io",
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["polling", "websocket"],
  });

  io.adapter(
    createAdapter(
      redisClient.duplicate(),
      redisClient.duplicate()
    )
  );

  console.log("✅ Socket.IO initialized with Redis adapter");

  return io;
};

export const getIO = (): Server => {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
};
