import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { GraphQLError } from "graphql";
// Use centralized Redis client from pubsub instead of creating a new one
import { redisClient } from "../common/pubsub";

const redis = redisClient;

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET!;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET!;

interface JwtPayloadWithJti extends jwt.JwtPayload {
  jti: string;
  iat: number;
  exp: number;
  userId: string;
  email: string;
  tokenVersion?: number;
}

export const signAccessToken = (
  payload: object,
  expiresInSeconds: number = 604800 
) => {
  return jwt.sign({ ...payload, jti: randomUUID() }, ACCESS_TOKEN_SECRET, {
    expiresIn: expiresInSeconds,
  });
};

export const signRefreshToken = (payload: object) => {
  return jwt.sign({ ...payload, jti: randomUUID() }, REFRESH_TOKEN_SECRET, {
    expiresIn: "30d",
  });
};

export const verifyAccessToken = async (token: string) => {
  try {
    const payload = jwt.verify(token, ACCESS_TOKEN_SECRET) as JwtPayloadWithJti;
    const isBlacklisted = await redis.get(`bl:access:${payload.jti}`);
    if (isBlacklisted) {
      throw new GraphQLError("Token is blacklisted", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    return payload;
  } catch (err) {
    return null;
  }
};

export const verifyRefreshToken = async (token: string) => {
  try {
    const payload = jwt.verify(
      token,
      REFRESH_TOKEN_SECRET
    ) as JwtPayloadWithJti;
    const isBlacklisted = await redis.get(`bl:refresh:${payload.jti}`);
    if (isBlacklisted) {
      throw new GraphQLError("Token is blacklisted", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    return payload;
  } catch (err) {
    return null;
  }
};

export function generateVerificationToken(userId: string) {
  try {
    return jwt.sign(
      { userId, purpose: "kyc" },
      process.env.ACCESS_TOKEN_SECRET!,
      { expiresIn: "10m" }
    );
  } catch (err) {
    return null;
  }
}
export function decodeJwt(token: string) {
  try {
    return jwt.decode(token);
  } catch (err) {
    return null;
  }
}
