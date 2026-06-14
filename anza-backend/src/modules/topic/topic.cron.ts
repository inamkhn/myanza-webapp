import cron from "node-cron";
import { trendingTopic } from "../../services/trending/trendingTopics";

export const decayTopicTrendingScores = () => {
  // Run every day at midnight
  cron.schedule("0 0 * * *", async () => {
    try {
      await trendingTopic.decayTrendingScores();
    } catch (error) {
      console.error("❌ Error running decay topic trending score:", error);
    }
  });
};
