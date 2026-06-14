/**
 * Standalone users + posts + comments seed.
 * Run with:  npm run seed:verified
 *
 * Creates:
 *  - USER role (if missing)
 *  - N users ready for content seeding (emailVerified=true)
 *  - Posts per user with random hashtags (PUBLIC only, indexed to ES)
 *  - Top-level comments on each post from random users
 *  - Nested replies (~30% of comments get 1-3 replies)
 *  - Likes from random users
 */
require("dotenv").config();
import { prisma } from "../prisma";
import { faker } from "@faker-js/faker";
import * as bcrypt from "bcrypt";
import { generateShortSlug } from "../utils/slug";
import { PostsElasticRepository } from "../modules/post/es.post";

// ── Config ────────────────────────────────────────────────────────────────────
const USERS_TO_CREATE   = 8;
const POSTS_PER_USER    = 5;
const COMMENTS_PER_POST = 6;   // top-level comments
const REPLY_CHANCE      = 0.3; // 30% of comments get replies
const MAX_REPLIES       = 3;
const LIKES_PER_POST    = 10;

const HASHTAG_POOL = [
  "tech","programming","coding","developer","webdevelopment",
  "typescript","javascript","reactjs","nextjs","graphql",
  "ai","machinelearning","datascience","startup","saas",
  "devops","cloud","docker","postgresql","opensource",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function pickMany<T>(arr: T[], n: number): T[] {
  return [...arr].sort(() => Math.random() - 0.5).slice(0, n);
}

// ── Helpers ───────────────────────────────────────────────────────────────────
async function ensureUserRole() {
  let role = await prisma.rBACRole.findUnique({ where: { name: "USER" } });
  if (!role) {
    role = await prisma.rBACRole.create({ data: { name: "USER" } });
    console.log("✅ Created USER role");
  }
  return role;
}

async function createSeedUsers(count: number, roleId: string) {
  console.log(`🌱 Creating ${count} seed users...`);
  const created: { id: string }[] = [];

  for (let i = 0; i < count; i++) {
    const password = await bcrypt.hash("Password123@", 10);
    const user = await prisma.user.create({
      data: {
        username: `verified_${Date.now()}_${i}`,
        name: faker.person.fullName(),
        email: `verified_seed_${Date.now()}_${i}@example.com`,
        password,
        bio: faker.lorem.sentence(),
        profileImage: faker.image.avatar(),
        location: faker.location.city(),
        emailVerified: true,
        status: "ACTIVE",
        RBACRoles: { create: { roleId } },
      },
      select: { id: true },
    });

    // Keep verification in-progress so login won't require signature verification
    // for seeded accounts that do not have enrolled device keys.
    await prisma.userVerification.create({
      data: {
        userId: user.id,
        status: "INPROGRESS",
        secretIssued: false,
        revoked: false,
      },
    });

    created.push(user);
  }

  console.log(`✅ Created ${created.length} seed users`);
  return created;
}

async function seedPostsForUsers(
  users: { id: string }[],
  postsPerUser: number,
  esRepo: PostsElasticRepository
) {
  console.log(`🌱 Creating posts (~${users.length * postsPerUser} total)...`);
  const allPosts: { id: string }[] = [];

  for (const user of users) {
    for (let p = 0; p < postsPerUser; p++) {
      const tagNames = pickMany(HASHTAG_POOL, faker.number.int({ min: 1, max: 4 }));
      const hashtagsText = tagNames.map((t) => `#${t}`).join(" ");
      const content =
        faker.lorem.paragraphs(faker.number.int({ min: 1, max: 3 })) +
        "\n\n" +
        hashtagsText;
      const slug = generateShortSlug(content);

      // Upsert hashtags
      const hashtags = await Promise.all(
        tagNames.map((name) =>
          prisma.hashtag.upsert({ where: { name }, create: { name }, update: {} })
        )
      );

      const post = await prisma.post.create({
        data: {
          content,
          slug,
          processed: true,
          visibility: "PUBLIC",
          authorId: user.id,
          hashtags: {
            create: hashtags.map((tag) => ({
              hashtag: { connect: { id: tag.id } },
            })),
          },
        },
        include: {
          author: true,
          postedFor: true,
          hashtags: true,
          _count: { select: { likes: true, comments: true, repost: true } },
        },
      });

      // Index to Elasticsearch
      try {
        const postHashtags = await prisma.hashtag.findMany({
          where: { posts: { some: { postId: post.id } } },
        });
        await esRepo.indexPostToES({ ...post, hashtags: postHashtags });
      } catch {
        // ES may not be running locally — non-fatal
      }

      allPosts.push({ id: post.id });
    }
  }

  console.log(`✅ Created ${allPosts.length} posts`);
  return allPosts;
}

async function seedCommentsAndReplies(
  posts: { id: string }[],
  commenters: { id: string }[],
  commentsPerPost: number,
  esRepo: PostsElasticRepository
) {
  console.log(`🌱 Creating comments & replies...`);
  let totalComments = 0;
  let totalReplies = 0;

  for (const post of posts) {
    const shuffledCommenters = [...commenters].sort(() => Math.random() - 0.5);
    const commentCount = Math.min(commentsPerPost, shuffledCommenters.length);

    for (let c = 0; c < commentCount; c++) {
      const commenter = shuffledCommenters[c];

      const comment = await prisma.comment.create({
        data: {
          content: faker.lorem.sentence({ min: 5, max: 20 }),
          authorUserId: commenter.id,
          postId: post.id,
        },
        select: { id: true },
      });
      totalComments++;

      // Update ES engagement
      try {
        await esRepo.updateEngagementScoreInES(post.id, "COMMENT");
      } catch {}

      // Nested replies
      if (Math.random() < REPLY_CHANCE) {
        const replyCount = faker.number.int({ min: 1, max: MAX_REPLIES });
        const replyCommenters = [...commenters]
          .filter((u) => u.id !== commenter.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, replyCount);

        for (const replier of replyCommenters) {
          await prisma.comment.create({
            data: {
              content: faker.lorem.sentence({ min: 4, max: 15 }),
              authorUserId: replier.id,
              postId: post.id,
              parentId: comment.id,
            },
          });
          totalReplies++;
        }
      }
    }
  }

  console.log(`✅ Created ${totalComments} comments + ${totalReplies} replies`);
}

async function seedLikes(
  posts: { id: string }[],
  likers: { id: string }[],
  likesPerPost: number,
  esRepo: PostsElasticRepository
) {
  console.log(`🌱 Creating likes...`);
  let total = 0;

  for (const post of posts) {
    const shuffled = [...likers].sort(() => Math.random() - 0.5);
    const count = Math.min(likesPerPost, shuffled.length);

    for (let i = 0; i < count; i++) {
      await prisma.like.create({
        data: { postId: post.id, userId: shuffled[i].id },
      }).catch(() => {}); // skip duplicate

      try {
        await esRepo.updateEngagementScoreInES(post.id, "LIKE");
      } catch {}

      total++;
    }
  }

  console.log(`✅ Created ${total} likes`);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🚀 Starting verified posts seed...");

  const esRepo = new PostsElasticRepository();
  const role = await ensureUserRole();
  const users = await createSeedUsers(USERS_TO_CREATE, role.id);
  const posts = await seedPostsForUsers(users, POSTS_PER_USER, esRepo);
  await seedCommentsAndReplies(posts, users, COMMENTS_PER_POST, esRepo);
  await seedLikes(posts, users, LIKES_PER_POST, esRepo);

  console.log("🎉 Done!");
  console.log(`   Users:    ${users.length}`);
  console.log(`   Posts:    ${posts.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
