import { redisClient } from "../pubsub";

export async function cacheVerifiedIdentity(userId: string, data: any, ttlSeconds = 30 * 24 * 60 * 60) { // 30 days
  const key = `verified_identity:${userId}`;
  await redisClient.set(key, JSON.stringify(data), 'EX', ttlSeconds);
}

export async function clearVerifiedIdentityCache(userId: string) {
  const key = `verified_identity:${userId}`;
  await redisClient.del(key);
}

export async function getVerifiedIdentityFromCache(userId: string) {
  const key = `verified_identity:${userId}`;
  const cached = await redisClient.get(key);
  if (!cached) return null;
  return JSON.parse(cached);
}