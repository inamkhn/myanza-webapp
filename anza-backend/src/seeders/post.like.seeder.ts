import { Post, User } from "@prisma/client";
import { prisma } from "../prisma";
import { PostsElasticRepository } from "../modules/post/es.post";
import 'dotenv/config';


export async function seedPostLikes(batchSize = 100) {
    console.log("🌱 Seeding likes for users only...");

    const postsElasticRepo = new PostsElasticRepository();

    // Get total counts first
    const totalUsers = await prisma.user.count();
    const totalPosts = await prisma.post.count();

    console.log(`📊 Found ${totalUsers} users and ${totalPosts} posts`);

    let userCursor: string | undefined = undefined;
    let userCount = 0;

    // Loop through all users in batches
    while (true) {
        const users: User[] = await prisma.user.findMany({
            take: batchSize,
            skip: userCursor ? 1 : 0,
            cursor: userCursor ? { id: userCursor } : undefined,
            orderBy: { id: "asc" },
        });

        if (users.length === 0) break;

        userCursor = users[users.length - 1].id;
        userCount += users.length;

        // For each user, create some random likes (not all posts)
        const likesData = [];

        for (const user of users) {
            // Each user will like 5-20 random posts (not all posts)
            const likesPerUser = Math.floor(Math.random() * 16) + 5; // 5-20 likes

            // Get random post IDs for this user
            const randomPosts = await prisma.post.findMany({
                take: likesPerUser,
                select: { id: true },
                orderBy: { id: "asc" },
                // Skip a random offset to get different posts for each user
                skip: Math.floor(Math.random() * Math.max(1, totalPosts - likesPerUser)),
            });

            for (const post of randomPosts) {
                likesData.push({
                    userId: user.id,
                    postId: post.id,
                    companyId: null,
                });
            }
        }

        if (likesData.length > 0) {
            await prisma.like.createMany({
                data: likesData,
                skipDuplicates: true,
            });

            const uniquePostIds = [...new Set(likesData.map(like => like.postId))];
            let esUpdateCount = 0;
            for (const postId of uniquePostIds) {
                try {
                    await postsElasticRepo.updateEngagementScoreInES(postId, "LIKE");
                    esUpdateCount++;
                } catch (error) {
                    console.log(`⚠️ Skipping ES update for post ${postId} (not indexed yet)`);
                }
            }

            console.log(`✅ Created ${likesData.length} likes for ${users.length} users and updated ${esUpdateCount} posts in Elasticsearch`);
        }
    }

    const totalLikes = await prisma.like.count();
    console.log(`🎉 Finished seeding likes. Total likes created: ${totalLikes}`);
}
