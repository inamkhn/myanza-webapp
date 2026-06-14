import { anonymizeDeactivatedUsersJob } from "../modules/auth/auth.cron";
import {
  deleteOldPostsJob,
  interestScoreDecayJob,
} from "../modules/post/post.cron";

export const startCronJobs = () => {
  console.log("🕒 Initializing cron jobs...");
  deleteOldPostsJob();
  interestScoreDecayJob();
  anonymizeDeactivatedUsersJob();
};
