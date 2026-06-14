import { GraphQLError } from "graphql";
import { EntityStatus, IdentityVerificationStatus, UserVerificationStatus } from "../../common/enums/entity-type.enum";
import { consumeRateLimit } from "../../common/rateLimiter";
import { CompanyService } from "../company/company.service";
import { UserService } from "../user/user.service";
import { AuthService } from "./auth.service";
import { VerificationService } from "../verification/verification.service";
import { withFilter } from "graphql-subscriptions";
import { pubsub } from "../../common/pubsub";
import { clearCookies, getClientIp } from "./auth.helper";
import { UsersElasticRepository } from "../user/es.user";
import { PostsElasticRepository } from "../post/es.post";
const authService = new AuthService();
const companyService = new CompanyService();
const userService = new UserService()
const verificationService = new VerificationService();
const usersElasticRepository = new UsersElasticRepository();
const postElasticRepository = new PostsElasticRepository();
const LOGIN_APPROVAL_EVENT = "LOGIN_APPROVAL_EVENT";
export const authResolvers = {
  Query: {
    profile: async (
      _: any,
      __: any,
      ctx: { req: Request; res: Response; user: any; session: any }
    ) => {
      const { session, user } = ctx;
      let profile: any = null;
      if (session.activeProfile === "COMPANY") {
        profile = await companyService.profile(
          user.id,
          session.activeCompanyId
        );
      } else {
        profile = await authService.profile(user.id);
      }
      return profile;
    },
    trustNewDeviceDetails: async (_: any, { token }: any, { user }: any) => {
      return authService.trustNewDeviceDetails(user.id, token);
    },
  },
  Subscription: {
    loginApproval: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(LOGIN_APPROVAL_EVENT),
        (payload: any, variables: any) => {
          return payload?.loginApproval?.approvalToken === variables.approvalToken;
        },
      ),
    },
  },

  Mutation: {
    register: async (_: any, { input }: any, { req, res }: any) => {
      const userAgent = req.headers['user-agent'] as string;
      const deviceId = req.cookies['_host-did'];
      const ipAddress = getClientIp(req);

        const key = `register:user:${input.email}`;
      if(process.env.NODE_ENV !== "local") {
        const userRes = await consumeRateLimit(key, "register");
        if (!userRes.allowed) {
          throw new GraphQLError(`Too many register attempts. Try again in ${userRes.retryAfter} seconds.`, {
            extensions: { code: "TOO_MANY_REQUESTS" },
          });
        }
      }
      return authService.register(input, res, deviceId, userAgent, ipAddress);
    },
    login: async (_: any, { input }: any, { res, req }: any) => {
      const userAgent = req.headers['user-agent'] as string;
      const deviceId = req.cookies['_host-did'];
      const ipAddress = getClientIp(req);

      const key = `login:user:${input.email}`;
      if(process.env.NODE_ENV !== "local") {
        const userRes = await consumeRateLimit(key, "login");
        if (!userRes.allowed) {
          throw new GraphQLError(`Too many login attempts. Try again in ${userRes.retryAfter} seconds.`, {
            extensions: { code: "TOO_MANY_REQUESTS" },
          });
        }
      }
      try {
        const user = await authService.login(input, res, deviceId, userAgent, ipAddress);
         try{
         }catch(error){
          console.error('Error creating user login activity:', error);
         }
        return user;
      } catch (error) {
        throw new GraphQLError(
          "Invalid email or password",
          { extensions: { code: "UNAUTHENTICATED" } }
        );
      }
    },
    finalizeLogin: async (_: any, { approvalToken }: any, { res }: any) => {
      return authService.finalizeLogin(res, approvalToken);
    },
    refreshToken: async (_: any, __: any, { res, req }: any) => {
      const token = req.cookies?.refreshToken;
      return authService.refreshToken(res, token);
    },
    verifyEmail: async (_: any, { token }: any, { user }: any) => {
      return authService.verifyEmail(token, user.id);
    },
    resendVerificationOtp: async (_: any, __: any, { user }: any) => {
      return authService.resendVerificationOtp(user.id, user.email);
    },
    logout: async (_: any, __: any, { req, res, user }: any) => {

      const accessToken = req.cookies?.['access-token']
      const refreshToken = req.cookies?.['refresh-token']
      await authService.logout(accessToken, refreshToken);

      // clear cookies
      await clearCookies(res, "app");
      const deviceId = req.cookies['_host-did'];
      const sessionId = req.cookies['_host_id'];
      await verificationService.revokeVerificationSession(user.id, deviceId, sessionId);
      return true;
    },
    changePassword: async (_: any, { input }: any, { user }: any) => {
      return authService.changePassword(user.id, input);
    },
    verifyYourself: async (_: any, __: any, { user }: any) => {
      return authService.verifyYourself(user.id);
    },
    changeEmail: async (_: any, { email, password }: any, { user }: any) => {
      return authService.changeEmail(user.id, email, password);
    },
    resendEmailChangeOtp: async (_: any, { email }: any, { user }: any) => {
      return authService.resendEmailChangeOtp(user.id, email);
    },
    verifyEmailChange: async (_: any, { otp }: any, { user }: any) => {
      return authService.verifyEmailChange(user.id, otp);
    },
    forgotPassword: async (_: any, { email }: any, { req }: any) => {
      try {
        const key = `forgotPassword:email:${email}`;
        const userRes = await consumeRateLimit(key, "forgotPassword");
        if (!userRes.allowed) {
          throw new GraphQLError(`Too many forgot password attempts. Try again in ${userRes.retryAfter} seconds.`, {
            extensions: { code: "TOO_MANY_REQUESTS" },
          });
        }
        return authService.forgotPassword(email);
      } catch (error) {
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    verifyPasswordResetOtp: async (_: any, { email, otp }: any, { req }: any) => {
      try {
        const key = `verifyPasswordResetOtp:email:${email}`;
        const userRes = await consumeRateLimit(key, "verifyPasswordResetOtp");
        if (!userRes.allowed) {
          throw new GraphQLError(`Too many verify password reset OTP attempts. Try again in ${userRes.retryAfter} seconds.`, {
            extensions: { code: "TOO_MANY_REQUESTS" },
          });
        }
        return authService.verifyPasswordResetOtp(email, otp);
      } catch (error) {
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    resetPassword: async (_: any, { token, newPassword }: any, { req, user }: any) => {
      try {
        if (user) {
          throw new GraphQLError("You are already logged in", {
            extensions: { code: "UNAUTHORIZED" },
          });
        }
        const key = `resetPassword:token:${token}`;
        const userRes = await consumeRateLimit(key, "resetPassword");
        if (!userRes.allowed) {
          throw new GraphQLError(`Too many reset password attempts. Try again in ${userRes.retryAfter} seconds.`, {
            extensions: { code: "TOO_MANY_REQUESTS" },
          });
        }
        return authService.resetPassword(token, newPassword);
      } catch (error) {
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    deactivateAccount: async (_: any, { password, deleteAccount }: any, { user }: any) => {
      try {
        return await authService.deactivateAccount(user.id, password, deleteAccount);
      } catch (error) {
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    confirmAccountDeactivation: async (_: any, { token }: any, { user, res }: any) => {
      try {
        const result = await authService.confirmAccountDeactivation(token, user.id);
        await clearCookies(res, "app");
        if (result.deleted) {
          await usersElasticRepository.updateUserInES({ id: user.id, status: EntityStatus.DELETED });
          await postElasticRepository.updateAuthorStatusInPosts(
            user.id,
            EntityStatus.DELETED
          );
        } else {
          await usersElasticRepository.updateUserInES({ id: user.id, status: EntityStatus.DEACTIVATED });
          await postElasticRepository.updateAuthorStatusInPosts(
            user.id,
            EntityStatus.DEACTIVATED
          );
        }
        return {
          success: result.success,
          message: result.message,
        };
      } catch (error) {
        throw new GraphQLError((error as Error)?.message || "Something went wrong", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    reviewNewDevice: async (_: any, { token, trust }: any, { user }: any) => {
      return authService.reviewNewDevice(user.id, token, trust);
    }
  },
  UserProfile: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
    location: async (parent: any, _: any) => {
      let location = null
      if (parent?.location) {
        try {
          const jsonLocation = JSON.parse(parent.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`
        } catch (error) {
          location = parent.location;
        }
      }
      return location;
    },

    identityVerificationStatus: async (parent: any, __: any, { req }: any) => {
      const hasSuperAdmin =
        Array.isArray(parent?.RBACRoles) &&
        parent.RBACRoles.some((ur: any) => ur?.role?.name === "SUPER_ADMIN");
      if (hasSuperAdmin) {
        return IdentityVerificationStatus.IDENTITY_VERIFIED;
      }
      const deviceId = req.cookies['_host-did'];
      const sessionId = req.cookies['_host_id'];
      const verificationSession = await userService.getVerificationSession(parent.id, deviceId, sessionId);
      const verificationStatus = await userService.getUserVerificationIgnoringRevoked(parent.id);
      const isVerified = parent?.verified === true || (verificationStatus && verificationStatus.status === UserVerificationStatus.VERIFIED);
      if (!isVerified) {
        return IdentityVerificationStatus.NOT_APPLICABLE;
      }
      if (!verificationSession) {
        return IdentityVerificationStatus.PENDING_IDENTITY_VERIFICATION;
      }
      return IdentityVerificationStatus.IDENTITY_VERIFIED;
    },
  },
  AuthUser: {
    identityVerificationStatus: async (parent: any, __: any, { req, user }: any) => {
      const hasSuperAdmin =
        Array.isArray(parent?.RBACRoles) &&
        parent.RBACRoles.some((ur: any) => ur?.role?.name === "SUPER_ADMIN");
      if (hasSuperAdmin) {
        return IdentityVerificationStatus.IDENTITY_VERIFIED;
      }
      const deviceId = req.cookies['_host-did'];
      const sessionId = req.cookies['_host_id'];
      const verificationSession = await userService.getVerificationSession(parent.id, deviceId, sessionId);
      const verificationStatus = await userService.getUserVerificationIgnoringRevoked(parent.id);
      const isVerified = parent?.verified === true || (verificationStatus && verificationStatus.status === UserVerificationStatus.VERIFIED);
      if (!isVerified) {
        return IdentityVerificationStatus.NOT_APPLICABLE;
      }
      if (!verificationSession) {
        return IdentityVerificationStatus.PENDING_IDENTITY_VERIFICATION;
      }
      return IdentityVerificationStatus.IDENTITY_VERIFIED;
    },
  },
  User: {
    location: async (parent: any, _: any) => {
      let location = null
      if (parent?.location) {
        try {
          const jsonLocation = JSON.parse(parent.location);
          location = `${jsonLocation.city}, ${jsonLocation.country}`
        } catch (error) {
          location = parent.location;
        }
      }
      return location;
    },
  },
  CompanyProfile: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  UserCompany: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
};
