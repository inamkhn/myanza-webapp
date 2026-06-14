import { AuthRepository } from "./auth.repository";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  decodeJwt,
} from "../../utils/jwt";
import { hashPassword, comparePassword } from "../../utils/hashing";
import { suggestUsernames } from "../../utils/username";
import {
  registerSchema,
  loginSchema,
  ChangePasswordSchema,
  changeEmailSchema,
  changeEmailOtpSchema,
  resetPasswordSchema,
} from "./auth.validation";
import { deletePasswordResetToken, getPasswordResetToken, savePasswordResetToken, generateConfirmationLink, deleteConfirmationToken, getConfirmationToken } from "./auth.helper";
import { Response } from "express";
import { generateOtp } from "../../utils/otp";
import otpEmitter from "../../events/otpEvents";
import { GraphQLError } from "graphql";
import { generateResetToken, maskEmail } from "./auth.helper";
import { EntityStatus, NotificationChannel } from "../../common/enums/entity-type.enum";
import { UsersElasticRepository } from "../user/es.user";
import { anonymizeEntity } from "../../services/anonymization/entity.anonymization.service";
import { redisClient } from "../../common/pubsub";
import { PostsElasticRepository } from "../post/es.post";
import { RbacRepository } from "../dashboard/rbac/rbac.repository";
import { ensureTrustedDeviceAndSessionOnLogin, ensureTrustedDeviceAndSessionOnRegister } from "./auth.helper";
import { consumeTrustNewDeviceToken, peekTrustNewDeviceToken, createTrustNewDeviceToken } from "./auth.helper";
import crypto from "crypto";
import { getDeviceInfo } from "../../common/parser";
import { sendNotificationToTrustedDevices } from "../push-subscription/push.subscription.helper";
import { getCountry } from "../../common/maxmind";
import { pubsub } from "../../common/pubsub";
const redis = redisClient;
const LOGIN_APPROVAL_EVENT = "LOGIN_APPROVAL_EVENT";

export class AuthService {


  private authRepository = new AuthRepository();
  private userElasticRepository = new UsersElasticRepository()
  private postElasticRepository = new PostsElasticRepository();
  private rbacRepository = new RbacRepository();

  async createUserLoginActivity(data: { userId: string | null, email: string | null, userAgent: string, deviceId: string, ipAddress: string, success: boolean, location: string | null }) {
    return this.authRepository.createUserLoginActivity(data);
  }
  async confirmAccountDeactivation(token: any, id: any) {
    const tokenData = await getConfirmationToken(token);
    if (!tokenData) {
      throw new GraphQLError("Invalid or expired token", {
        extensions: { code: "INVALID_TOKEN" },
      });
    }
    if (tokenData.userId !== id) {
      throw new GraphQLError("You are not authorized to confirm account deactivation", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const user = await this.authRepository.findById(tokenData.userId);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    await deleteConfirmationToken(token);
    if (tokenData.deleteAccount) {
      await anonymizeEntity(tokenData.userId);
    } else {
      await this.authRepository.deactivateAccount(tokenData.userId);
    }
    await this.authRepository.incrementTokenVersion(tokenData.userId);
    return {
      success: true,
      message: tokenData.deleteAccount ? "Account deleted successfully" : "Account deactivated successfully",
      deleted: tokenData.deleteAccount,
    }
  }
  async deactivateAccount(id: any, password: any, deleteAccount: boolean) {
    const user = await this.authRepository.findById(id);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new GraphQLError("Invalid password", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const confirmationLink = await generateConfirmationLink(id, deleteAccount);
    // send email to user with confirmation link
    otpEmitter.emit("send_account_deactivation_link", {
      to: user.email,
      username: user.name,
      link: confirmationLink,
      channel: "email",
      deleteAccount: deleteAccount,
    });
    return {
      success: true,
      message: deleteAccount
        ? "Account deletion link sent to your email. Please check your email to confirm your account deletion."
        : "Account deactivation link sent to your email. Please check your email to confirm your account deactivation.",
    };
  }
  async resetPassword(token: any, newPassword: any) {
    const userId = await getPasswordResetToken(token);
    if (!userId) {
      throw new GraphQLError("Invalid or expired token", {
        extensions: { code: "INVALID_TOKEN" },
      });
    }
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new GraphQLError("This user does not exists", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const validatedData = resetPasswordSchema.safeParse({ newPassword });
    if (!validatedData.success) {
      throw new GraphQLError(
        validatedData.error.issues[0].message || "Invalid input",
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    const hashedPassword = await hashPassword(newPassword);
    await this.authRepository.updatePassword(userId, hashedPassword);
    await deletePasswordResetToken(token);
    await this.authRepository.deleteResetPasswordOtp(userId);
    return {
      success: true,
      message: "Password reset successfully. Please login with your new password",
    };
  }
  async verifyPasswordResetOtp(email: string, otp: string) {
    const user = await this.authRepository.findByEmail(email);
    if (!user) {
      throw new GraphQLError("No account found with this email", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    const isValid = await this.authRepository.verifyResetPasswordOtp(user.id, otp);
    if (!isValid) {
      throw new GraphQLError("Invalid or expired OTP passed", {
        extensions: { code: "INVALID_OTP" },
      });
    }
    const resetToken = generateResetToken();
    await savePasswordResetToken(resetToken, user.id);
    await this.authRepository.deleteResetPasswordOtp(user.id)
    return {
      success: true,
      message: "Password reset OTP verified successfully",
      resetToken,
    };
  }
  async forgotPassword(email: string) {
    const user = await this.authRepository.findByEmail(email);
    if (!user) {
      throw new GraphQLError("No account found with this email", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // OTP expires in 10 minutes
    await this.authRepository.createResetPasswordOtp(user.id, otp, expiresAt);

    otpEmitter.emit("send_reset_password_otp", {
      to: user.email,
      otp,
      channel: "email",
    });
    return {
      message: `A new OTP has been sent to your email ${maskEmail(user.email)}`,
    };
  }
  async resendEmailChangeOtp(userId: string, email: string) {
    const validatedData = changeEmailOtpSchema.safeParse({ email });
    if (!validatedData.success) {
      throw new GraphQLError(
        validatedData.error.issues[0].message || "Invalid input",
        {
          extensions: { code: "BAD_USER_INPUTs" },
        }
      );
    }
    const existingOtp = await this.authRepository.getEmailChangeOtp(
      userId,
      email
    );

    if (existingOtp) {
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
      if (existingOtp.createdAt > oneMinuteAgo) {
        throw new GraphQLError(
          "OTP already sent. Please wait 1 minute before requesting again.",
          { extensions: { code: "TOO_MANY_REQUESTS" } }
        );
      }
    }
    await this.authRepository.deleteEmailChangeOtp(userId);
    const otp = generateOtp();
    otpEmitter.emit("send_email_change_otp", {
      to: email,
      otp,
      newEmail: email,
      channel: "email",
    });
    await this.authRepository.saveEmailChangeOtp(userId, email, otp);
    return {
      message: `A new OTP has been sent to your email ${maskEmail(email)}`,
    };
  }
  async verifyEmailChange(userId: string, otp: string) {
    const isValid = await this.authRepository.verifyEmailChangeOtp(userId, otp);
    if (!isValid) {
      throw new GraphQLError("Invalid or expired OTP", {
        extensions: { code: "INVALID_OTP" },
      });
    }
    // change user email
    await this.authRepository.changeEmail(userId, isValid.newEmail);
    await this.authRepository.deleteEmailChangeOtp(userId);
    return {
      success: true,
      message: `Your primary email has been successfully updated to ${isValid.newEmail}`,
      newEmail: isValid.newEmail,
    };
  }
  async changeEmail(userId: string, email: string, password: string) {
    const validatedData = changeEmailSchema.safeParse({ email, password });
    if (!validatedData.success) {
      throw new GraphQLError(
        validatedData.error.issues[0].message || "Invalid input",
        {
          extensions: { code: "BAD_USER_INPUTs" },
        }
      );
    }
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const existingOtp = await this.authRepository.getEmailChangeOtp(
      userId,
      email
    );
    if (existingOtp) {
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
      if (existingOtp.createdAt > oneMinuteAgo) {
        throw new GraphQLError(
          "OTP already sent. Please wait 1 minute before requesting again.",
          { extensions: { code: "TOO_MANY_REQUESTS" } }
        );
      }
    }
    const isPasswordValid = await comparePassword(
      validatedData.data.password,
      user.password
    );
    if (!isPasswordValid) {
      throw new GraphQLError("Invalid password", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const existingUser = await this.authRepository.findByEmail(email);
    if (existingUser) {
      throw new GraphQLError("Email already exists", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    await this.authRepository.deleteEmailChangeOtp(userId);
    const otp = generateOtp();
    otpEmitter.emit("send_email_change_otp", {
      to: email,
      otp,
      newEmail: email,
      channel: "email",
    });
    const result = await this.authRepository.saveEmailChangeOtp(
      userId,
      email,
      otp
    );
    if (result) {
      return {
        success: true,
        message: "OTP sent to your email successfully",
        newEmail: maskEmail(email),
      };
    } else {
      throw new GraphQLError("Error saving email change OTP", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
  async verifyYourself(id: string) {
    try {
      const user = await this.authRepository.findById(id);
      if (!user) {
        throw new GraphQLError("User not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }
      const verified = await this.authRepository.verifyYourself(id);
      return verified ? true : false;
    } catch (error) {
      throw new GraphQLError("Error verifying user", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
  async profile(id: string) {
    return this.authRepository.profile(id);
  }
  async login(input: any, res: Response, deviceId: string, userAgent: string, ipAddress: string) {
  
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
    const accessToken = signAccessToken({ userId: user.id, email: user.email, tokenVersion: user.tokenVersion, app: NotificationChannel.APP });
    const refreshToken = signRefreshToken({
      userId: user.id,
      email: user.email,
      tokenVersion: user.tokenVersion,
      app: NotificationChannel.APP
    });

    // If this device isn't trusted and the user has another signed-in device, require approval.
    // Don't set cookies until approval is granted.
    try {
      const existingDevice = await this.authRepository.findTrustedDevice(
        user.id,
        deviceId,
        userAgent,
      );
      const otherDevices = await this.authRepository.findTrustedDevices(user.id, deviceId);
      const isFirstDeviceEver = !existingDevice && otherDevices.length === 0;

      const requiresApproval =
        !isFirstDeviceEver &&
        (!existingDevice || !existingDevice.isTrusted || existingDevice.revoked);

      if (requiresApproval && process.env.DEVICE_VERIFICATION_REQUIRED === "true") {
        const approvalRequestedAt = new Date();
        const approvalExpiresAt = new Date(approvalRequestedAt.getTime() + 5 * 60 * 1000);
        const { device } = getDeviceInfo(userAgent);
        const geo = await getCountry(ipAddress);

        // If this device already exists, normalize legacy names like "Chrome on Linux".
        if (existingDevice?.id && typeof device === "string" && device.length > 0) {
          const legacy =
            typeof existingDevice.deviceName === "string" &&
            (existingDevice.deviceName.includes(" on ") || existingDevice.deviceName === "Unknown Device");
          if (legacy && existingDevice.deviceName !== device) {
            await this.authRepository.updateTrustedDeviceName(existingDevice.id, device);
            existingDevice.deviceName = device;
          }
        }

        const deviceRow =
          existingDevice ??
          (await this.authRepository.createTrustedDevice(
            user.id,
            deviceId,
            device ?? "Unknown Device",
            userAgent,
            false,
          ));

        const trustToken = await createTrustNewDeviceToken({
          userId: user.id,
          deviceId,
          newTrustedDeviceId: deviceRow.id,
          deviceName: device ?? deviceRow.deviceName ?? "Unknown Device",
          ipAddress,
          country: geo?.country?.names?.en ?? "",
          city: geo?.city?.names?.en ?? "",
          latitude: geo?.location?.latitude ?? 0,
          longitude: geo?.location?.longitude ?? 0,
          loginTime: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }),
        });

        const approvalToken = crypto.randomBytes(16).toString("base64url");
        await redis.set(
          `login:pending:${approvalToken}`,
          JSON.stringify({
            userId: user.id,
            deviceId,
            userAgent,
            ipAddress,
            accessToken,
            refreshToken,
          }),
          "EX",
          5 * 60,
        );
        await redis.set(
          `login:pending_by_device:${user.id}:${deviceId}`,
          approvalToken,
          "EX",
          5 * 60,
        );

        if (otherDevices.length > 0) {
          const lastActive = otherDevices[0];
          const lastActiveTrusted = otherDevices.find((d) => d.isTrusted);
          const deviceIdsToNotify = Array.from(
            new Set([lastActive?.deviceId, lastActiveTrusted?.deviceId].filter(Boolean)),
          ) as string[];

          const country = geo?.country?.names?.en ?? "Unknown";
          const city = geo?.city?.names?.en ?? "Unknown";
          const location = `${city}, ${country}`;

          await sendNotificationToTrustedDevices(deviceIdsToNotify, {
            location,
            device: device ?? deviceRow.deviceName ?? "Unknown Device",
            loginTime: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            }),
            trustToken,
          });
        }

        return {
          user,
          requiresApproval: true,
          approvalToken,
          trustedDeviceName: (() => {
            const trusted = otherDevices.find((d) => d.isTrusted);
            const picked = trusted ?? otherDevices[0];
            if (!picked) return null;
            // Use UA parsing so legacy stored names like "Chrome on Linux" don't leak into UI.
            const parsed = getDeviceInfo(picked.userAgent ?? undefined);
            return parsed.device ?? picked.deviceName ?? null;
          })(),
          message: null,
          approvalRequestedAt: approvalRequestedAt.toISOString(),
          approvalExpiresAt: approvalExpiresAt.toISOString(),
        };
      }
    } catch (error) {
      console.error("Error initiating approval-gated login:", error);
    }

    try {
      const decoded: any = decodeJwt(refreshToken);
      const tokenId = decoded?.jti as string | undefined;
      const expiresAt =
        typeof decoded?.exp === "number" ? new Date(decoded.exp * 1000) : null;
      if (tokenId) {
        await ensureTrustedDeviceAndSessionOnLogin({
          userId: user.id,
          deviceId,
          userAgent,
          ipAddress,
          tokenId,
          expiresAt,
        });
      }
    } catch (error) {
      console.error("Error creating trusted device/session:", error);
    }
    // re-activate user if deactivated
    if (user.status === EntityStatus.DEACTIVATED) {
      await this.authRepository.reactivateAccount(user.id);
      await this.userElasticRepository.updateUserInES({ id: user.id, status: EntityStatus.ACTIVE });
      await this.postElasticRepository.updateAuthorStatusInPosts(
        user.id,
        EntityStatus.ACTIVE
      );
    }


    // ✅ Set cookies
    res.cookie("access-token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined, 
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: "/",
    });

    res.cookie("refresh-token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      path: "/",
    });
    return { user };
  }

  async finalizeLogin(res: Response, approvalToken: string) {
    const raw = await redis.get(`login:pending:${approvalToken}`);
    if (!raw) {
      throw new GraphQLError("This login approval request is expired or invalid.", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new GraphQLError("This login approval request is invalid.", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }

    const approvedKey = `login:approved:${parsed.userId}:${parsed.deviceId}`;
    const deniedKey = `login:denied:${parsed.userId}:${parsed.deviceId}`;
    if (await redis.get(deniedKey)) {
      await redis.del(`login:pending:${approvalToken}`);
      throw new GraphQLError("This login was denied from another device.", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    if (!(await redis.get(approvedKey))) {
      throw new GraphQLError("Waiting for approval from another device.", {
        extensions: { code: "PENDING_APPROVAL" },
      });
    }

    const user = await this.authRepository.findById(parsed.userId);
    if (!user) {
      throw new GraphQLError("User not found", { extensions: { code: "NOT_FOUND" } });
    }

    try {
      const decoded: any = decodeJwt(parsed.refreshToken);
      const tokenId = decoded?.jti as string | undefined;
      const expiresAt =
        typeof decoded?.exp === "number" ? new Date(decoded.exp * 1000) : null;
      if (tokenId) {
        await ensureTrustedDeviceAndSessionOnLogin({
          userId: user.id,
          deviceId: parsed.deviceId,
          userAgent: parsed.userAgent,
          ipAddress: parsed.ipAddress,
          tokenId,
          expiresAt,
        });
      }
    } catch (error) {
      console.error("Error creating trusted device/session (finalize):", error);
    }

    res.cookie("access-token", parsed.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });
    res.cookie("refresh-token", parsed.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    await redis.del(`login:pending:${approvalToken}`);
    await redis.del(`login:pending_by_device:${parsed.userId}:${parsed.deviceId}`);
    await redis.del(approvedKey);

    return { user, requiresApproval: false };
  }
  async logout(
    accessToken?: string,
    refreshToken?: string,
  ) {
    try {
      const now = Math.floor(Date.now() / 1000);
      if (accessToken) {
        try {
          const decoded: any = decodeJwt(accessToken);

          if (decoded?.jti && decoded?.exp) {
            const ttl = decoded.exp - now;

            if (ttl > 0) {
              await redis.setex(`bl:access:${decoded.jti}`, ttl, "1");
            }
          }
        } catch {
        }
      }
      if (refreshToken) {
        try {
          const decoded: any = decodeJwt(refreshToken);

          if (decoded?.jti && decoded?.exp) {
            const ttl = decoded.exp - now;

            if (ttl > 0) {
              await redis.setex(`bl:refresh:${decoded.jti}`, ttl, "1");
            }
          }

          if (typeof decoded?.userId === "string" && typeof decoded?.jti === "string") {
            await this.authRepository.revokeSessionByTokenId(decoded.userId, decoded.jti, "LOGOUT");
          }
        } catch {
        }
      }

      return true;
    } catch (error) {
      console.error("Logout error:", error);
      return false;
    }
  }
  async register(input: any, res: Response, deviceId: string, userAgent: string, ipAddress: string) {
    const validatedData = registerSchema.safeParse(input);
    if (!validatedData.success) {
      throw new GraphQLError(
        validatedData.error.issues[0].message || "Invalid input",
        {
          extensions: { code: "BAD_USER_INPUTs" },
        }
      );
    }
    const existingEmail = await this.authRepository.findByEmail(input.email);
    if (existingEmail) {
      throw new GraphQLError("Email already exists", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    const normalizedUsername = input.username.toLowerCase().trim();
    const existingUsername = await this.authRepository.findByUsername(
      normalizedUsername
    );
    if (existingUsername) {
      const suggestions = await suggestUsernames(input.username);
      throw new GraphQLError("Username already exists", {
        extensions: { code: "UNPROCESSABLE_ENTITY", suggestions },
      });
    }
    const hashedPass = await hashPassword(input.password);
    const user = await this.authRepository.register({
      name: input.name,
      username: normalizedUsername,
      email: input.email,
      password: hashedPass,
    });

    // Find USER role and assign it to the new user
    const userRole = await this.rbacRepository.findRBACRoleByName("USER");
    if (userRole) {
      await this.rbacRepository.attachRBACRole(userRole.id, user.id);
    }
    const accessToken = signAccessToken({ userId: user.id, email: user.email, tokenVersion: user.tokenVersion, app: NotificationChannel.APP });
    const refreshToken = signRefreshToken({
      userId: user.id,
      email: user.email,
      tokenVersion: user.tokenVersion,
      app: NotificationChannel.APP
    });

    try {
      const decoded: any = decodeJwt(refreshToken);
      const tokenId = decoded?.jti as string | undefined;
      const sessionExpiresAt =
        typeof decoded?.exp === "number" ? new Date(decoded.exp * 1000) : null;
      if (tokenId) {
        await ensureTrustedDeviceAndSessionOnRegister({
          userId: user.id,
          deviceId,
          userAgent,
          ipAddress,
          tokenId,
          expiresAt: sessionExpiresAt,
        });
      }
    } catch (error) {
      console.error("Error creating trusted device/session on register:", error);
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // OTP expires in 10 minutes

    await this.authRepository.createOtp(user.id, otp, expiresAt);
    otpEmitter.emit("send_otp", {
      to: user.email,
      otp,
      channel: "email",
    });

    // ✅ Set cookies
    res.cookie("access-token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.cookie("refresh-token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    await this.userElasticRepository.indexUserToES(user);

    return { user };
  }

  async reviewNewDevice(userId: string, token: string, trust: boolean) {
    const parsed = await consumeTrustNewDeviceToken({ token, userId });
    if (!parsed) {
      throw new GraphQLError("This device approval request is expired or invalid.", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    if (trust) {
      await this.authRepository.markTrustedDevice(userId, parsed.newTrustedDeviceId);
      await redis.set(`login:approved:${userId}:${parsed.deviceId}`, "1", "EX", 10 * 60);
      await redis.del(`login:denied:${userId}:${parsed.deviceId}`);
      const approvalToken = await redis.get(`login:pending_by_device:${userId}:${parsed.deviceId}`);
      if (approvalToken) {
        await pubsub.publish(LOGIN_APPROVAL_EVENT, {
          loginApproval: { approvalToken, status: "APPROVED" },
        });
      }
      return true;
    }

    const revoked = await this.authRepository.revokeTrustedDevice(userId, parsed.newTrustedDeviceId);
    await this.authRepository.revokeSessionsForDevice(userId, revoked.deviceId);
    await redis.set(`login:denied:${userId}:${parsed.deviceId}`, "1", "EX", 10 * 60);
    const approvalToken = await redis.get(`login:pending_by_device:${userId}:${parsed.deviceId}`);
    if (approvalToken) {
      await pubsub.publish(LOGIN_APPROVAL_EVENT, {
        loginApproval: { approvalToken, status: "DENIED" },
      });
    }
    return true;
  }

  async trustNewDeviceDetails(userId: string, token: string) {
    const parsed = await peekTrustNewDeviceToken({ token, userId });
    if (!parsed) {
      throw new GraphQLError("This device approval request is expired or invalid.", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    return {
      deviceName: parsed.deviceName ?? "Unknown Device",
      ipAddress: parsed.ipAddress ?? "",
      country: parsed.country ?? "",
      city: parsed.city ?? "",
      latitude: Number(parsed.latitude ?? 0),
      longitude: Number(parsed.longitude ?? 0),
      loginTime: parsed.loginTime ?? "",
    };
  }
  async refreshToken(res: Response, token: string | undefined) {
    if (!token) {
      throw new GraphQLError("No refresh token provided", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    let payload: any;
    try {
      payload = await verifyRefreshToken(token);
      const user = await this.authRepository.findByEmail(payload.email);
      if (!user) {
        throw new GraphQLError("User not found", {
          extensions: { code: "UNAUTHORIZED" },
        });
      }
      // Check if tokenVersion matches - if not, token is invalid
      if (payload.tokenVersion !== undefined && payload.tokenVersion !== user.tokenVersion) {
        throw new GraphQLError("Session expired. Please login again.", {
          extensions: { code: "UNAUTHORIZED" },
        });
      }
      const accessToken = signAccessToken({
        userId: user.id,
        email: user.email,
        tokenVersion: user.tokenVersion,
      });
      res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 15 * 60 * 1000,
      });
      return { user };
    } catch (err) {
      throw new GraphQLError("Invalid or expired refresh token", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
  }
  async verifyEmail(otp: any, userId: string) {
    const otpRecord = await this.authRepository.verifyOtp(otp, userId);
    if (!otpRecord) {
      throw new GraphQLError("Invalid or expired OTP", {
        extensions: { code: "INVALID_OTP" },
      });
    }
    if (otpRecord.expiresAt < new Date()) {
      // Delete expired OTP
      await this.authRepository.deleteOtp(otpRecord.id);
      throw new GraphQLError("OTP expired. Please request a new one.", {
        extensions: { code: "OTP_EXPIRED" },
      });
    }
    await this.authRepository.markUserEmailVerified(userId);
    await this.authRepository.deleteOtp(userId);
    await this.userElasticRepository.updateUserInES({ id: userId, emailVerified: true });
    return {
      message: "Email verified successfully",
    };
  }
  async resendVerificationOtp(userId: string, email: string) {
    await this.authRepository.deleteOtp(userId);
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.authRepository.createOtp(userId, otp, expiresAt);
    otpEmitter.emit("send_otp", {
      to: email,
      otp,
      channel: "email",
    });
    return {
      message: `A new OTP has been sent to your email ${maskEmail(email)}`,
    };
  }
  async changePassword(
    id: string,
    input: {
      oldPassword: string;
      newPassword: string;
    }
  ) {
    const sanitizedInput = {
      oldPassword: input?.oldPassword ?? "",
      newPassword: input?.newPassword ?? "",
    };
    const validatedData = ChangePasswordSchema.safeParse(sanitizedInput);
    if (!validatedData.success) {
      throw new GraphQLError(
        validatedData.error.issues[0].message || "Invalid input",
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    const user = await this.authRepository.findById(id);
    if (!user) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const isMatch = await comparePassword(input.oldPassword, user.password);
    if (!isMatch) {
      throw new GraphQLError("Invalid old password", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const isNewAndOldPasswordSame = await comparePassword(input.newPassword, user.password);
    if (isNewAndOldPasswordSame) {
      throw new GraphQLError("New password cannot be the same as the old password", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const hashedPass = await hashPassword(input.newPassword);
    await this.authRepository.changePassword(id, hashedPass);
    return {
      success: true,
      message: "Password changed successfully",
    };
  }
}
