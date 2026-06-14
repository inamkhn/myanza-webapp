import cron from "node-cron";
import { PostRepository } from "./post.repository";
import { uploadService } from "../upload/upload.service";

const postRepository = new PostRepository();

export const deleteOldPostsJob = () => {
  // Run every day at midnight
  cron.schedule("0 0 * * *", async () => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    try {
      const trashedPosts = await postRepository.postsOlderThanDeleteWindow(
        sevenDaysAgo
      );

      if (!trashedPosts.length) {
        console.log("🧹 No posts to delete.");
        return;
      }
      const postIdsToDelete: string[] = [];

      for (const post of trashedPosts) {
        postIdsToDelete.push(post.id);

        for (const media of post.images || []) {
          const urls = [
            media.originalUrl,
            media.largeUrl,
            media.mediumUrl,
            media.smallUrl,
            media.thumbnailUrl,
          ];

          for (const url of urls) {
            if (url) {
              try {
                await uploadService.deleteFile(url);
              } catch (err: any) {
                console.warn(`⚠️ Failed to delete file: ${url}`, err.message);
              }
            }
          }
        }
      }

      if (postIdsToDelete.length > 0) {
        await postRepository.deletePostsPermanently(postIdsToDelete);
        console.log(
          `✅ Deleted ${postIdsToDelete.length} posts older than 7 days.`
        );
      }
    } catch (error) {
      console.error("❌ Error running deleteOldPostsJob:", error);
    }
  }, {
    timezone: process.env.TZ || "UTC",
  });
};

export const interestScoreDecayJob = () => {
  const DECAY_FACTOR = 0.95;
  const INACTIVE_DAYS = 7;
  const MIN_SCORE = 0.01;

  cron.schedule("0 3 * * *", async () => {
    console.log("Running interest score decay job...");

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - INACTIVE_DAYS);

    await postRepository.applyInterestScoreDecay(
      MIN_SCORE,
      DECAY_FACTOR,
      cutoffDate
    );

    // Optional cleanup
    await postRepository.cleanupZeroInterestScores(MIN_SCORE);

    console.log("Interest score decay completed");
  }, {
    timezone: process.env.TZ || "UTC",
  });
};
