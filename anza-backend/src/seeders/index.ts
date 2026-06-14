import { seedUsers } from "./user.seeder";
import { seedPosts } from "./post.seeder";
import { seedPostLikes } from "./post.like.seeder";
import { seedPostComments } from "./post.comment.seeder";
import { seedPostReportCategories } from "./post.report.categories";
import { seedNotificationType } from "./notification.type.seeder";
import { seedEntityReportCategories } from "./entity.report.category";
import { indexPostsToElasticsearch } from "./index.posts.to.elasticsearch";
import { indexUsersToElasticsearch } from "./index.users.to.elasticsearch";
import { seedRoles } from "../modules/dashboard/seeder/seed.roles";
import { generateImagePreviews } from "./generate.image.previews.seeder";

export async function runAllSeeders(
  prisma: any,
  options: {
    users?: number;
    posts?: number;
    likes?: number;
    comments?: number;
    reportCategory?: boolean;
    notificationType?: boolean;
    entityReportCategory?: boolean;
    indexPostsToElasticsearch?: boolean;
    indexUsersToElasticsearch?: boolean;
    seedRoles?: boolean;
    generateImagePreviews?: boolean;
  }
) {
  if (options.users) {
    await seedUsers(options.users);
  }
  if (options.posts) {
    await seedPosts(options.posts);
  }
  if (options.likes) {
    await seedPostLikes(options.likes);
  }
  if (options.comments) {
    await seedPostComments(options.comments);
  }
  if (options.reportCategory) {
    await seedPostReportCategories();
  }
  if (options.notificationType) {
    await seedNotificationType();
  }
  if (options.entityReportCategory) {
    await seedEntityReportCategories();
  }
  if (options.indexPostsToElasticsearch) {
    await indexPostsToElasticsearch();
  }
  if (options.indexUsersToElasticsearch) {
    await indexUsersToElasticsearch();
  }
  if (options.seedRoles) {
    await seedRoles();
  }
  if (options.generateImagePreviews) {
    await generateImagePreviews();
  }
  // await seedComments(...);
}
