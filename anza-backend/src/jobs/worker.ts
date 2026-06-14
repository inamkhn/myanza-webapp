import { JobQueue } from "../common/jobQueue";
import { NotificationFanoutJob } from "./notifications/notificationFanoutJob";
import { ActivityRepository } from "../modules/activity/activity.repository";
import { NotificationRepository } from "../modules/notification/notification.repository";
import { PostRepository } from "../modules/post/post.repository";
import { FollowRepository } from "../modules/follow/follow.repository";
import { UserRepository } from "../modules/user/user.repository";
import { CompanyRepository } from "../modules/company/company.repository";
import { InterestScoreJob } from "./InterestScore/InterestScoreJob";
import { ChatRepository } from "../modules/chat/chat.repository";
import { ProcessPostDocumentJob } from "./processDocuments/process.post.documents";
import { NotificationPreferenceService } from "../modules/notification/NotificationPreferenceService";
const activityRepo = new ActivityRepository();
const notificationRepo = new NotificationRepository();
const postRepo = new PostRepository();
const followRepo = new FollowRepository();
const userRepo = new UserRepository();
const companyRepo = new CompanyRepository();
const chatRepo = new ChatRepository();
const notificationPreferenceService = new NotificationPreferenceService();
export const notificationFanoutQueue = new JobQueue("notification-fanout-queue");
export const interestScoreQueue = new JobQueue("interest-score-queue");
export const processPostDocumentQueue = new JobQueue("process-post-document-queue");

const fanoutJob = new NotificationFanoutJob(
  activityRepo,
  notificationRepo,
  postRepo,
  followRepo,
  userRepo,
  companyRepo,
  chatRepo,
  notificationPreferenceService
);

const interestScoreJob = new InterestScoreJob(postRepo);
const processPostDocumentJob = new ProcessPostDocumentJob();


interestScoreQueue.process("interest-score-queue", async (job) => {
  await interestScoreJob.handle(job);
});

notificationFanoutQueue.process("notification-fanout-queue", async (job) => {
  await fanoutJob.handle(job);
});


processPostDocumentQueue.process("process-post-document-queue", async (jobData) => {
  try {
    console.log("Processing post document job", jobData);
    await processPostDocumentJob.handle(jobData);
    console.log("✅ Post document job completed", jobData.postId);
  } catch (error) {
    console.error("❌ Error processing post document job:", error);
    throw error;
  }
});