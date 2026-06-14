import crypto from "crypto";
import { redisClient } from "../../common/pubsub";
import { Response } from "express";
import { AuthRepository } from "./auth.repository";
import { getDeviceInfo } from "../../common/parser";
import { sendNotificationToTrustedDevices } from "../push-subscription/push.subscription.helper";
import { getCountry } from "../../common/maxmind";

const repo = new AuthRepository();

export const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  const maskedName =
    name.length > 2 ? name.slice(0, 2) + "***" : name[0] + "***";
  return `${maskedName}@${domain}`;
};

export function generateResetToken() {
  return crypto.randomBytes(32).toString("hex");
}
export async function savePasswordResetToken(token: string, userId: string) {
  await redisClient.set(`reset:token:${token}`, userId, "EX", 10 * 60);
}
export async function getPasswordResetToken(token: string) {
  return await redisClient.get(`reset:token:${token}`);
}
export async function deletePasswordResetToken(token: string) {
  await redisClient.del(`reset:token:${token}`);
}
export function generateConfirmationToken() {
  return crypto.randomBytes(32).toString("hex");
}

export async function saveConfirmationToken(token: string, userId: string, deleteAccount: boolean) {
  await redisClient.set(`confirm:token:${token}`, JSON.stringify({ userId, deleteAccount }), "EX", 10 * 60); // 10 minutes expiration
}

export async function getConfirmationToken(token: string) {
  const tokenData = await redisClient.get(`confirm:token:${token}`);
  if (!tokenData) {
    return null;
  }
  return JSON.parse(tokenData);
}

export async function deleteConfirmationToken(token: string) {
  await redisClient.del(`confirm:token:${token}`);
}

export async function generateConfirmationLink(userId: string, deleteAccount: boolean) {
  const token = generateConfirmationToken();
  await saveConfirmationToken(token, userId, deleteAccount);
  if (deleteAccount) {
    return `${process.env.FRONTEND_URL}/settings/deactivate?token=${token}&deletePermanently=true`;
  }
  return `${process.env.FRONTEND_URL}/settings/deactivate?token=${token}&deletePermanently=false`;
}

export async function clearCookies(res: Response, app: "app" | "dashboard", cookieName?: string) {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production"
      || process.env.NODE_ENV === "development",
    sameSite:
      (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development"
        ? "none"
        : "lax") as "none" | "lax",
    domain:
      process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development"
        ? ".myanza.com"
        : undefined,
    path: "/",
  };

  if (app === "app" && !cookieName) {
    res.clearCookie("access-token", cookieOptions);
    res.clearCookie("refresh-token", cookieOptions);
    res.clearCookie("_host_id", cookieOptions);
  } else if (app === "dashboard" && !cookieName) {
    res.clearCookie("dashboard-access-token", cookieOptions);
    res.clearCookie("dashboard-refresh-token", cookieOptions);
  } else if (app === "app" && cookieName) {
    res.clearCookie(cookieName, cookieOptions);
  } else if (app === "dashboard" && cookieName) {
    res.clearCookie(cookieName, cookieOptions);
  }
}

export async function createTrustNewDeviceToken(input: {
  userId: string;
  deviceId: string;
  newTrustedDeviceId: string;
  deviceName: string;
  ipAddress: string;
  country: string;
  city: string;
  latitude: number;
  longitude: number;
  loginTime: string;
}) {
  const token = crypto.randomBytes(16).toString("base64url");
  const key = `trust:new_device:${token}`;
  const pendingKey = `trust:new_device:pending:${input.userId}:${input.deviceId}`;

  const prevToken = await redisClient.get(pendingKey);
  if (prevToken && typeof prevToken === "string") {
    await redisClient.del(`trust:new_device:${prevToken}`);
  }

  await redisClient.set(
    key,
    JSON.stringify({
      userId: input.userId,
      deviceId: input.deviceId,
      newTrustedDeviceId: input.newTrustedDeviceId,
      deviceName: input.deviceName,
      ipAddress: input.ipAddress,
      country: input.country,
      city: input.city,
      latitude: input.latitude,
      longitude: input.longitude,
      loginTime: input.loginTime,
    }),
    "EX",
    5 * 60,
  );

  // Track current pending token for this device (same TTL).
  await redisClient.set(pendingKey, token, "EX", 5 * 60);
  return token;
}

export async function peekTrustNewDeviceToken(input: {
  token: string;
  userId: string;
}) {
  const key = `trust:new_device:${input.token}`;
  const raw = await redisClient.get(key);
  if (!raw) return null;

  let parsed: any = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed?.userId || parsed.userId !== input.userId) return null;
  if (!parsed?.newTrustedDeviceId) return null;
  return parsed as {
    userId: string;
    deviceId: string;
    newTrustedDeviceId: string;
    deviceName: string;
    ipAddress: string;
    country: string;
    city: string;
    latitude: number;
    longitude: number;
    loginTime: string;
  };
}

export async function consumeTrustNewDeviceToken(input: {
  token: string;
  userId: string;
}) {
  const key = `trust:new_device:${input.token}`;
  const raw = await redisClient.get(key);
  if (!raw) return null;

  let parsed: any = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed?.userId || parsed.userId !== input.userId) return null;
  if (!parsed?.newTrustedDeviceId) return null;

  await redisClient.del(key);
  if (parsed?.deviceId) {
    await redisClient.del(`trust:new_device:pending:${parsed.userId}:${parsed.deviceId}`);
  }
  return parsed as { userId: string; deviceId: string; newTrustedDeviceId: string };
}

export async function ensureTrustedDeviceAndSessionOnRegister(input: {
  userId: string;
  deviceId: string;
  userAgent: string;
  ipAddress: string | null;
  tokenId: string;
  expiresAt: Date | null;
}) {
  if (!input.deviceId) {
    throw new Error("Missing deviceId for trusted device/session creation.");
  }
  const { device } = getDeviceInfo(input.userAgent);

  const trustedDevice = await repo.findTrustedDevice(
    input.userId,
    input.deviceId,
    input.userAgent,
  );
  if (!trustedDevice) {
    await repo.createTrustedDevice(
      input.userId,
      input.deviceId,
      device ?? "Unknown Device",
      input.userAgent,
      true,
    );
  }

  const ip = input.ipAddress ?? "";
  const geo = await getCountry(ip);
  await repo.createSession(
    input.userId,
    input.deviceId,
    input.tokenId,
    ip,
    geo?.country?.names?.en ?? "",
    geo?.city?.names?.en ?? "",
    geo?.location?.latitude ?? 0,
    geo?.location?.longitude ?? 0,
    input.userAgent,
    input.expiresAt,
  );
}

export async function ensureTrustedDeviceAndSessionOnLogin(input: {
  userId: string;
  deviceId: string;
  userAgent: string;
  ipAddress: string;
  tokenId: string;
  expiresAt: Date | null;
}) {
  if (!input.deviceId) {
    throw new Error("Missing deviceId for trusted device/session creation.");
  }

  const { device } = getDeviceInfo(input.userAgent);
  const geo = await getCountry(input.ipAddress);
  const trustedDevice = await repo.findTrustedDevice(
    input.userId,
    input.deviceId,
    input.userAgent,
  );
  // Always refresh last-used timestamp when device exists.
  if (trustedDevice?.id) {
    await repo.touchTrustedDevice(trustedDevice.id);
    // Normalize legacy names like "Chrome on Linux" for existing devices.
    if (
      typeof device === "string" &&
      device.length > 0 &&
      typeof trustedDevice.deviceName === "string" &&
      (trustedDevice.deviceName.includes(" on ") || trustedDevice.deviceName === "Unknown Device") &&
      trustedDevice.deviceName !== device
    ) {
      await repo.updateTrustedDeviceName(trustedDevice.id, device);
      trustedDevice.deviceName = device;
    }
  }

  const shouldSendApproval = !trustedDevice || (!!trustedDevice && !trustedDevice.isTrusted);

  if (shouldSendApproval) {
    const otherDevices = await repo.findTrustedDevices(input.userId, input.deviceId);
    const isFirstDeviceEver = !trustedDevice && otherDevices.length === 0;

    const deviceRow =
      trustedDevice ??
      (await repo.createTrustedDevice(
        input.userId,
        input.deviceId,
        device ?? "Unknown Device",
        input.userAgent,
        isFirstDeviceEver,
      ));

    // For first-ever device, it's trusted immediately → no approval notifications.
    const needsApproval = !deviceRow.isTrusted && !isFirstDeviceEver;
    if (needsApproval && otherDevices.length > 0) {
      const trustToken = await createTrustNewDeviceToken({
        userId: input.userId,
        deviceId: input.deviceId,
        newTrustedDeviceId: deviceRow.id,
        deviceName: device ?? deviceRow.deviceName ?? "Unknown Device",
        ipAddress: input.ipAddress,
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

      const country = geo?.country?.names?.en ?? "Unknown";
      const city = geo?.city?.names?.en ?? "Unknown";
      const location = `${city}, ${country}`;

      const lastActive = otherDevices[0];
      const lastActiveTrusted = otherDevices.find((d) => d.isTrusted);
      const deviceIdsToNotify = Array.from(
        new Set(
          [lastActive?.deviceId, lastActiveTrusted?.deviceId].filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          ),
        ),
      );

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
  }

  await repo.createSession(
    input.userId,
    input.deviceId,
    input.tokenId,
    input.ipAddress,
    geo?.country?.names?.en ?? "",
    geo?.city?.names?.en ?? "",
    geo?.location?.latitude ?? 0,
    geo?.location?.longitude ?? 0,
    input.userAgent,
    input.expiresAt,
  );
}

export function getClientIp(req: any): string {
  if (process.env.NODE_ENV === "local") return "8.8.8.8";
  const ip =
    (typeof req?.ip === "string" && req.ip) ||
    (typeof req?.headers?.["x-real-ip"] === "string" && req.headers["x-real-ip"]) ||
    (typeof req?.headers?.["x-forwarded-for"] === "string" &&
      req.headers["x-forwarded-for"].split(",")[0].trim()) ||
    (typeof req?.socket?.remoteAddress === "string" && req.socket.remoteAddress) ||
    "";
  return ip || "0.0.0.0";
}