import { redisClient } from "../../common/pubsub";

interface UserData {
  id: string;
  name: string;
  username: string;
  verified: boolean;
  profileImage: string | null;
}

class TrendingService {
  private weights = {
    follower: 0.4,
    profileView: 0.3,
    mention: 0.2,
    engagement: 0.1,
  };

  private getKey(period = "daily") {
    return `profile:trending:${period}`;
  }

  async updateTrend(
    user: UserData,
    type: keyof typeof this.weights,
    action: "increment" | "decrement" = "increment"
  ) {
    const score = this.weights[type];
    if (!score) return;

    const key = this.getKey();
    const incrementValue = action === "increment" ? score : -score;

    await redisClient.zincrby(key, incrementValue, user.id);

    const userKey = `profile:data:${user.id}`;
    await redisClient.hset(userKey, {
      name: user.name || null,
      username: user.username || null,
      verified: user.verified,
      profileImage: user.profileImage || null,
    });

    // reset expiration to 7 days
    await redisClient.expire(userKey, 60 * 60 * 24 * 7);
  }

  async getTopProfiles(prefix?: string, limit = 10) {
    const key = this.getKey();
    const result = await redisClient.zrevrange(key, 0, limit - 1, "WITHSCORES");

    if (!prefix || prefix.trim() === "") {
      const profiles = [];
      for (let i = 0; i < result.length; i += 2) {
        const userId = result[i];
        const score = parseFloat(result[i + 1]);
        const userData = await redisClient.hgetall(`profile:data:${userId}`);

        profiles.push({
          id: userId,
          name: userData.name || null,
          verified: userData.verified === "true",
          username: userData.username,
          profileImage: userData.profileImage,
          score,
        });
      }
      return profiles;
    }

    const profiles: {
      id: string;
      name: string | null;
      username: string;
      verified: boolean;
      profileImage: string | null;
      score: number;
    }[] = [];

    const matchPrefix = prefix.trim().toLowerCase();

    const allResults = await redisClient.zrevrange(key, 0, -1, "WITHSCORES");
    for (let i = 0; i < allResults.length; i += 2) {
      const userId = allResults[i];
      const score = parseFloat(allResults[i + 1]);
      const userData = await redisClient.hgetall(`profile:data:${userId}`);

      if (!userData.username) continue;

      if (
        userData.username.toLowerCase().startsWith(matchPrefix) ||
        (userData.name && userData.name.toLowerCase().startsWith(matchPrefix))
      ) {
        profiles.push({
          id: userId,
          name: userData.name || null,
          verified: userData.verified === "true",
          username: userData.username,
          profileImage: userData.profileImage,
          score,
        });
      }
    }

    return profiles.slice(0, limit);
  }

  async resetDaily() {
    await redisClient.del(this.getKey());
  }
}

export const trendingService = new TrendingService();
