import { GraphQLError } from "graphql";
import { loginSchema } from "../../auth/auth.validation";
import { AuthRepository } from "../../auth/auth.repository";
import { RbacRepository } from "../rbac/rbac.repository";
import { comparePassword } from "../../../utils/hashing";
import { signAccessToken, signRefreshToken } from "../../../utils/jwt";
import { Response } from "express";
import { NotificationChannel } from "../../../common/enums/entity-type.enum";


export class AuthService {

    private authRepository = new AuthRepository();
    private rbacRepository = new RbacRepository();
    
    async loginDashboard(input: any, res: Response) {
        const validatedData = loginSchema.safeParse(input);
        if (!validatedData.success) {
          throw new GraphQLError(
            validatedData.error.issues[0].message || "Invalid input",
            {
              extensions: { code: "BAD_USER_INPUT" },
            }
          );
        }
    
        const user = await this.authRepository.findByEmail(
          validatedData.data.email
        );
        if (!user) {
          throw new GraphQLError("Invalid email or password", {
            extensions: { code: "UNAUTHORIZED" },
          });
        }
        // check if user role exits 
        const userRole = await this.rbacRepository.findEffectiveUserRoles(user.id);
        if (!userRole || userRole.length === 0) {
          throw new GraphQLError("User not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        const dashboardRoles = await this.rbacRepository.findDashboardRoles();
        const canAccessDashboard = userRole.some((role) => dashboardRoles.some((dashboardRole) => dashboardRole.id === role.id));
    
        if (!canAccessDashboard) {
          throw new GraphQLError("Invalid email or password", {
            extensions: { code: "UNAUTHORIZED" },
          });
        }
        // Check password
        const isMatch = await comparePassword(
          validatedData.data.password,
          user.password
        );
        if (!isMatch) {
          throw new GraphQLError("Invalid email or password", {
            extensions: { code: "UNAUTHORIZED" },
          });
        }
        const accessToken = signAccessToken({ userId: user.id, email: user.email, tokenVersion: user.tokenVersion, app: NotificationChannel.DASHBOARD });
        const refreshToken = signRefreshToken({
          userId: user.id,
          email: user.email,
          app: "dashboard"
        });
    
    
        // ✅ Set cookies
        res.cookie("dashboard-access-token", accessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
          sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
          domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,  // ✅ Works across all myanza.com subdomains
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
          path: "/",
        });
    
        res.cookie("dashboard-refresh-token", refreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
          sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
          domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
          path: "/",
        });
        return { 
          id: user.id, 
          username: user.username, 
          name: user.name, 
          profileImage: user.profileImage ?? null 
        };
      }
}