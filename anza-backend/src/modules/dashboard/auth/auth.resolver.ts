import { GraphQLError } from "graphql";
import { consumeRateLimit } from "../../../common/rateLimiter";
import { AuthService as DashboardAuthService } from "./auth.service";
import { AuthService } from "../../auth/auth.service";
import { clearCookies } from "../../auth/auth.helper";

const authService = new AuthService();
const dashboardAuthService = new DashboardAuthService();

export const authResolvers = {
    Query: {
        profile: async (parent: any, args: any, context: any, info: any) => {
            return {
                id: "1",
                name: "John Doe",
            };
        },
    },
    Mutation: {
        loginDashboard: async (_: any, { input }: any, { res, req }: any) => {

            const userAgent = req.headers['user-agent'] as string;
            const deviceId = req.headers['x-device-id'] as string || process.env.DEFAULT_DEVICE_ID as string;
            const ipAddress =
                (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
                (req.headers["x-real-ip"] as string) ||
                req.socket.remoteAddress ||
                null;

            if(process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development") {
                const key = `login:user:${input.email}`;
            const userRes = await consumeRateLimit(key, "loginDashboard");
            if (!userRes.allowed) {
                throw new GraphQLError(`Too many login attempts. Try again in ${userRes.retryAfter} seconds.`, {
                    extensions: { code: "TOO_MANY_REQUESTS" },
                });
            }
            }
            try {
                const user = await dashboardAuthService.loginDashboard(input, res);
                await authService.createUserLoginActivity({
                    userId: user?.id ?? null,
                    email: null,
                    userAgent: userAgent,
                    deviceId: deviceId,
                    ipAddress: ipAddress,
                    success: true,
                    location: null
                });
                return user;
            } catch (error) {
                await authService.createUserLoginActivity({
                    userId: null,
                    email: input.email,
                    userAgent: userAgent,
                    deviceId: deviceId,
                    ipAddress: ipAddress,
                    success: false,
                    location: null
                });
                throw new GraphQLError(
                    "Invalid email or password",
                    { extensions: { code: "UNAUTHENTICATED" } }
                );
            }
        },
        logout: async (_: any, __: any, { req, res, user }: any) => {

            const accessToken = req.cookies?.['dashboard-access-token']
            const refreshToken = req.cookies?.['dashboard-refresh-token']
            await authService.logout(accessToken, refreshToken);
      
            // clear cookies
            await clearCookies(res, "dashboard");
            return true;
          },
    },
};