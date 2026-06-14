import { prisma } from "../prisma";
import { UsersElasticRepository } from "../modules/user/es.user";


const BATCH_SIZE = 200;
const CONCURRENCY_LIMIT = 5;


export async function indexUsersToElasticsearch() {
  console.log("🌱 Indexing users to Elasticsearch (cursor-based)...");

  const userElasticRepository = new UsersElasticRepository();

  let lastId: string | null = null;
  let totalIndexed = 0;

  while (true) {
    const users: any[] = await prisma.user.findMany({
      take: BATCH_SIZE,
      ...(lastId && {
        cursor: { id: lastId },
        skip: 1,
      }),
      orderBy: { id: "asc" },
      include: {
        posts: {
          select: { id: true },
        },
        _count: {
          select: { followers: true, following: true, posts: true },
        },
        userVerification: {
          select: {
            status: true,
          },
        },
      },
    });

    if (users.length === 0) {
      break;
    }

    // Process users sequentially to avoid ES module issues
    for (const user of users) {
      try {
        await userElasticRepository.indexUserToES(user);
        totalIndexed++;
      } catch (err: any) {
        console.error(
          `❌ Failed to index user ${user.id}:`,
          err?.message
        );
      }
    }

    lastId = users[users.length - 1].id;

    console.log(
      `🚀 Indexed batch: ${users.length} users (Total: ${totalIndexed})`
    );
  }

  console.log(`✅ Finished indexing ${totalIndexed} users to Elasticsearch.`);
}
