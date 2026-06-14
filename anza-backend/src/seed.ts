import { runAllSeeders } from "./seeders";
import { prisma } from "./prisma";

async function main() {
  const args = process.argv.slice(2);

  const usersArg = args.find((arg) => arg.startsWith("--users="));
  const postsArg = args.find((arg) => arg.startsWith("--posts="));
  const likesArg = args.find((arg) => arg.startsWith("--likes="));
  const commentsArg = args.find((arg) => arg.startsWith("--comments="));
  const reportCategoryArg = args.includes("--reportCategory");
  const notificationTypeArg = args.includes("--notificationType");
  const entityReportArg = args.includes("--entityReportCategory");
  const indexPostsToElasticsearchArg = args.includes("--indexPostsToElasticsearch");
  const indexUsersToElasticsearchArg = args.includes("--indexUsersToElasticsearch");
  const seedRolesArg = args.includes("--seedRoles");
  const generateImagePreviewsArg = args.includes("--generateImagePreviews");

  const userCount = usersArg ? parseInt(usersArg.split("=")[1], 10) : 0;
  const postCount = postsArg ? parseInt(postsArg.split("=")[1], 10) : 0;
  const likeCount = likesArg ? parseInt(likesArg.split("=")[1], 10) : 0;
  const commentCount = commentsArg
    ? parseInt(commentsArg.split("=")[1], 10)
    : 0;

  

  console.log("🚀 Starting seeder...");

  await runAllSeeders(prisma, {
    users: userCount,
    posts: postCount,
    likes: likeCount,
    comments: commentCount,
    reportCategory: reportCategoryArg,
    notificationType: notificationTypeArg,
    entityReportCategory: entityReportArg,
    indexPostsToElasticsearch: indexPostsToElasticsearchArg,
    indexUsersToElasticsearch: indexUsersToElasticsearchArg,
    seedRoles: seedRolesArg,
    generateImagePreviews: generateImagePreviewsArg,
  });

  console.log("🎉 All seeders completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
