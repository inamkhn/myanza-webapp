import { RedisPubSub } from "graphql-redis-subscriptions";
import Redis from "ioredis";

// Create Redis client with proper logging
const createRedisClient = () => {
  const client = process.env.REDIS_URL
    ? new Redis(process.env.REDIS_URL, {
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          console.log(`🔄 Redis retry attempt #${times}, retrying in ${delay}ms...`);
          return delay;
        },
      })
    : new Redis({
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: Number(process.env.REDIS_PORT) || 6379,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          console.log(`🔄 Redis retry attempt #${times}, retrying in ${delay}ms...`);
          return delay;
        },
      });

  // Connection events
  client.on("connect", () => console.log("✅ Redis connecting..."));
  client.on("ready", () => console.log("✅ Redis connection ready!"));
  client.on("error", (err) => console.error("❌ Redis Client Error:", err.message));
  client.on("close", () => console.warn("⚠️ Redis connection closed"));
  client.on("reconnecting", (delay: number) =>
    console.log(`🔄 Redis reconnecting in ${delay}ms...`)
  );
  client.on("end", () => console.warn("⚠️ Redis connection ended"));

  return client;
};

const publisher = createRedisClient();
const subscriber = createRedisClient();

export const pubsub = new RedisPubSub({ publisher, subscriber });
export const redisClient = createRedisClient();
