import { faker } from "@faker-js/faker";
import { prisma } from "../prisma";
import { generateShortSlug } from "../utils/slug";
import { PostsElasticRepository } from "../modules/post/es.post";
import 'dotenv/config';



export async function seedPosts(count: number) {
  const postElasticRepository = new PostsElasticRepository();

  console.log(`🌱 Seeding ${count} posts...`);

  const users = await prisma.user.findMany();
  if (!users.length) {
    console.log("⚠️ No users found. Please seed users first.");
    return;
  }
  const HASHTAG_POOL = [
    // Tech & Programming
    "tech",
    "technology",
    "programming",
    "coding",
    "developer",
    "software",
    "softwaredevelopment",
    "webdevelopment",
    "mobiledevelopment",
    "opensource",

    // Backend / Frontend
    "backend",
    "frontend",
    "fullstack",
    "nodejs",
    "typescript",
    "javascript",
    "reactjs",
    "nextjs",
    "nestjs",
    "graphql",

    // Data & AI
    "ai",
    "artificialintelligence",
    "machinelearning",
    "deeplearning",
    "datascience",
    "bigdata",

    // Startups & Business
    "startup",
    "startuplife",
    "founder",
    "entrepreneur",
    "saas",
    "productivity",
    "innovation",

    // DevOps & Cloud
    "devops",
    "cloud",
    "aws",
    "docker",
    "kubernetes",

    // Databases & Tools
    "database",
    "postgresql",
    "mongodb",
    "prisma",
    "api",
  ];

  function pickRandom<T>(arr: T[], count: number): T[] {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }

  for (let i = 0; i < count; i++) {
    const randomUser = users[Math.floor(Math.random() * users.length)];
    const randomHashtagsNames = pickRandom(
      HASHTAG_POOL,
      Math.floor(Math.random() * 5) + 1
    );
    const hashtagsText = randomHashtagsNames.map((t) => `#${t}`).join(" ");

    const content =
      faker.lorem.paragraphs(faker.number.int({ min: 1, max: 3 })) +
      "\n\n" +
      hashtagsText;

    const slug = generateShortSlug(content);

    const hashtags = await Promise.all(
      randomHashtagsNames.map((name) =>
        prisma.hashtag.upsert({
          where: { name },
          create: { name },
          update: {},
        })
      )
    );
    // Create post
    const visibility = ["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"];
    const post = await prisma.post.create({
      data: {
        content,
        slug,
        processed: true,
        visibility: visibility[
          Math.floor(Math.random() * visibility.length)
        ] as "PUBLIC" | "PRIVATE" | "FOLLOWERS_ONLY",
        authorId: randomUser.id,
        hashtags: {
          create: hashtags.map((tag) => ({
            hashtag: {
              connect: { id: tag.id },
            },
          })),
        },
      },
      include: {
        author: true,
        postedFor: true,
        hashtags: true,
        _count: {
          select: { likes: true, comments: true, repost: true },
        },
      },
    });
    const postHashtags = await prisma.hashtag.findMany({
      where: {
        posts: {
          some: {
            postId: post.id,
          },
        },
      },
    });
    await postElasticRepository.indexPostToES({
      ...post,
      hashtags: postHashtags,
    });
  }

  console.log(`✅ Seeded ${count} posts with images successfully.`);
}
