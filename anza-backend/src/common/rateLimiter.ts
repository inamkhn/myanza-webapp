import { redisClient } from "./pubsub";
import { RateLimiterRedis, RateLimiterRes } from "rate-limiter-flexible";

const limiters = {
  login: new RateLimiterRedis({
    storeClient: redisClient,
    points: 5,         // 5 login attempts
    duration: 900,     // 15 minutes
    keyPrefix: "rate:login"
  }),
  register: new RateLimiterRedis({
    storeClient: redisClient,
    points: 10,       // request
    duration: 60,    // 1 minute
    keyPrefix: "rate:register"
  }),
  loginDashboard: new RateLimiterRedis({
    storeClient: redisClient,
    points: 5,       // request
    duration: 900,     // 15 minutes
    keyPrefix: "rate:loginDashboard"
  }),
  forgotPassword: new RateLimiterRedis({
    storeClient: redisClient,
    points: 5,       // request
    duration: 60,    // 1 minute
    keyPrefix: "rate:forgotPassword"
  }),
  resetPassword: new RateLimiterRedis({
    storeClient: redisClient,
    points: 5,       // request
    duration: 60,    // 1 minute
    keyPrefix: "rate:resetPassword"
  }),
  
  verifyPasswordResetOtp: new RateLimiterRedis({
    storeClient: redisClient,
    points: 5,       // request
    duration: 60,    // 1 minute
    keyPrefix: "rate:verifyPasswordResetOtp"
  }),

  feed: new RateLimiterRedis({
    storeClient: redisClient,
    points: 10,       // request
    duration: 600,    // 10 minutes
    keyPrefix: "rate:feed"
  }),
  post: new RateLimiterRedis({
    storeClient: redisClient,
    points: 10,       // request
    duration: 3600,    // 1 hour
    keyPrefix: "rate:post"
  }),
  comment: new RateLimiterRedis({
    storeClient: redisClient,
    points: 30,       // request
    duration: 3600,    // 1 hour
    keyPrefix: "rate:comment"
  }),
  like: new RateLimiterRedis({
    storeClient: redisClient,
    points: 200,       // request
    duration: 3600,    // 1 hour
    keyPrefix: "rate:like"
  }),
  follow: new RateLimiterRedis({
    storeClient: redisClient,
    points: 100,       // request
    duration: 3600,    // 1 hour
    keyPrefix: "rate:follow"
  }),
  recordPostView: new RateLimiterRedis({
    storeClient: redisClient,
    points: 30,       // request
    duration: 60,    // 1 minute
    keyPrefix: "rate:recordPostView"
  })
}
export interface RateLimitResult {
  allowed: boolean;
  retryAfter?: number; // seconds
}

export async function consumeRateLimit(
  key: string,
  action: keyof typeof limiters
): Promise<RateLimitResult> {
  const limiter = limiters[action];
  if (!limiter) throw new Error(`Invalid action: ${action}`);

  try {
    await limiter.consume(key);
    return { allowed: true };
  } catch (err: any) {
    const rlRes: RateLimiterRes = err;
    return {
      allowed: false,
      retryAfter: Math.ceil(rlRes.msBeforeNext / 1000)
    };
  }
}