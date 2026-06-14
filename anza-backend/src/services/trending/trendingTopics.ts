import { redisClient } from "../../common/pubsub";

interface TopicInput {
  id: string;
  name: string;
}

interface TopTopic {
  id: string;
  topic: string;
  score: number;
  lastUpdated: string | null;
  followers: number;
}

class TrendingTopics {
  private getKey(period = "daily") {
    return `topic:trending:${period}`;
  }

  private getFollowerKey(topicId: string) {
    return `topic:followers:${topicId}`;
  }

  async updateTopicTrend(
    topics: TopicInput[],
    action: "post" | "follow" | "unfollow" = "post",
    userId?: string
  ) {
    if (!topics || topics.length === 0) return;

    const key = this.getKey();
    let scoreChange = 0;

    if (action === "post") scoreChange = 1;
    else if (action === "follow") scoreChange = 2;
    else if (action === "unfollow") scoreChange = -2;

    for (const topic of topics) {
      const normalizedName = topic.name.trim();
      if (!normalizedName) continue;

      const topicId = topic.id;

      await redisClient.zincrby(key, scoreChange, topicId);

      if (userId) {
        const followerKey = this.getFollowerKey(topicId);
        if (action === "follow") {
          await redisClient.sadd(followerKey, userId);
        } else if (action === "unfollow") {
          await redisClient.srem(followerKey, userId);
        }
        // expire follower set after 7 days
        await redisClient.expire(followerKey, 60 * 60 * 24 * 7);
      }

      const topicKey = `topic:data:${topicId}`;
      const followerCount = await redisClient.scard(
        this.getFollowerKey(topicId)
      );

      await redisClient.hset(topicKey, {
        id: topicId,
        name: normalizedName,
        lastUpdated: new Date().toISOString(),
        followers: followerCount.toString(),
      });

      // expire metadata after 7 days
      await redisClient.expire(topicKey, 60 * 60 * 24 * 7);
    }
  }

  async getTopTopics(
    userId: string | null,
    limit = 10,
    prefix?: string
  ): Promise<TopTopic[]> {
    const key = this.getKey();

    const allTopics = await redisClient.zrevrange(key, 0, -1, "WITHSCORES");

    const topics: TopTopic[] = [];

    for (let i = 0; i < allTopics.length; i += 2) {
      const topicId = allTopics[i];
      const score = parseFloat(allTopics[i + 1]);

      // Skip if user is already following
      if (userId) {
        const isFollowing = await redisClient.sismember(
          this.getFollowerKey(topicId),
          userId
        );
        if (isFollowing) continue;
      }

      const topicData = await redisClient.hgetall(`topic:data:${topicId}`);
      if (!topicData || !topicData.id) continue;

      if (
        prefix &&
        !topicData.name.toLowerCase().startsWith(prefix.trim().toLowerCase())
      ) {
        continue;
      }

      topics.push({
        id: topicData.id,
        topic: topicData.name,
        score,
        lastUpdated: topicData.lastUpdated || null,
        followers: topicData.followers ? parseInt(topicData.followers, 10) : 0,
      });

      if (topics.length >= limit) break;
    }

    return topics;
  }

  /** Decay trending scores over time (run via cron) */
  async decayTrendingScores(decayRate = 0.1) {
    const key = this.getKey();
    const allTopics = await redisClient.zrange(key, 0, -1);

    for (const topicId of allTopics) {
      await redisClient.zincrby(key, -decayRate, topicId);
    }
  }
}

export const trendingTopic = new TrendingTopics();
