import { prisma } from "../prisma";
import { PostsElasticRepository } from "../modules/post/es.post";

const BATCH_SIZE = 200;
const CONCURRENCY_LIMIT = 5;

async function loadPLimit() {
  const importDynamic = new Function('specifier', 'return import(specifier)');
  const module = await importDynamic('p-limit');
  return module.default;
}

export async function indexPostsToElasticsearch() {
  console.log("🌱 Indexing posts to Elasticsearch (cursor-based)...");

  const pLimit = await loadPLimit();

  const limit = pLimit(CONCURRENCY_LIMIT);
  const postElasticRepository = new PostsElasticRepository();

  let lastId: string | null = null;
  let totalIndexed = 0;

  while (true) {
    const posts: any[] = await prisma.post.findMany({
      take: BATCH_SIZE,
      ...(lastId && {
        cursor: { id: lastId },
        skip: 1,
      }),
      orderBy: { id: "asc" },
      include: {
        author: true,
        images: { take: 1, select: { id: true } },
        hashtags: {
          include: {
            hashtag: true,
          },
        },
        _count: {
          select: { likes: true, comments: true, repost: true, postShares: true },
        },
        postedFor: true,
      },
    });

    if (posts.length === 0) {
      break;
    }

    const postIds = posts.map((p) => p.id);
    const viewedShareRows = await prisma.postShare.groupBy({
      by: ["postId"],
      where: {
        postId: { in: postIds },
        viewed: true,
      },
      _count: { _all: true },
    });
    const viewedShareCountByPostId = new Map<string, number>();
    for (const r of viewedShareRows) {
      viewedShareCountByPostId.set(r.postId, r._count._all);
    }

    await Promise.all(
      posts.map((post) =>
        limit(async () => {
          try {
            // Upsert (overwrite if exists) so re-runs refresh visibility/content; `indexPostToES` uses op_type create and skips 409s.
            await postElasticRepository.updatePostInES({
              ...post,
              viewedShareCount: viewedShareCountByPostId.get(post.id) ?? 0,
            });
            totalIndexed++;
          } catch (err: any) {
            console.error(
              `❌ Failed to index post ${post.id}:`,
              err?.message
            );
          }
        })
      )
    );

    lastId = posts[posts.length - 1].id;

    console.log(
      `🚀 Indexed batch: ${posts.length} posts (Total: ${totalIndexed})`
    );
  }

  console.log(`✅ Finished indexing ${totalIndexed} posts to Elasticsearch.`);
}
