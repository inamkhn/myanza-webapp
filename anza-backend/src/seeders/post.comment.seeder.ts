import { prisma } from "../prisma";
import { faker } from "@faker-js/faker";
import { PostsElasticRepository } from "../modules/post/es.post";
import 'dotenv/config';


export async function seedPostComments(batchSize = 100) {
  console.log("🌱 Seeding comments...");

  const postsElasticRepo = new PostsElasticRepository();

  const users = await prisma.user.findMany({
    select: { id: true },
  });

  if (users.length === 0) {
    console.log("⚠️ No users found, skipping seeding.");
    return;
  }

  let postCursor: string | undefined = undefined;
  let totalComments = 0;

  while (true) {
    const posts: Array<{ id: string }> = await prisma.post.findMany({
      take: batchSize,
      skip: postCursor ? 1 : 0,
      cursor: postCursor ? { id: postCursor } : undefined,
      orderBy: { id: "asc" },
      select: { id: true },
    });

    if (posts.length === 0) break;

    postCursor = posts[posts.length - 1].id;

    const commentsData: {
      content: string;
      authorUserId: string;
      postId: string;
    }[] = [];

    // 💬 Each user comments once on each post
    for (const post of posts) {
      for (const user of users) {
        commentsData.push({
          content: faker.lorem.sentence({ min: 5, max: 15 }),
          authorUserId: user.id,
          postId: post.id,
        });
      }
    }

    // Insert in chunks to handle large datasets
    const chunkSize = 1000;
    for (let i = 0; i < commentsData.length; i += chunkSize) {
      const chunk = commentsData.slice(i, i + chunkSize);
      await prisma.comment.createMany({
        data: chunk,
        skipDuplicates: true,
      });
    }

    // Update Elasticsearch engagement scores for commented posts
    const uniquePostIds = [...new Set(commentsData.map(comment => comment.postId))];
    let esUpdateCount = 0;
    for (const postId of uniquePostIds) {
      try {
        await postsElasticRepo.updateEngagementScoreInES(postId, "COMMENT");
        esUpdateCount++;
      } catch (error) {
        // Skip if post not indexed in Elasticsearch yet
        console.log(`⚠️ Skipping ES update for post ${postId} (not indexed yet)`);
      }
    }

    totalComments += commentsData.length;
    console.log(
      `✅ Seeded ${commentsData.length} comments for ${posts.length} posts and updated ${esUpdateCount} posts in Elasticsearch...`
    );
  }

  console.log(`🎉 Finished seeding ${totalComments} comments total.`);
}
