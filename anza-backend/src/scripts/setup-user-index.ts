import { elasticClient } from "../shared/core/elastic.client";

const INDEX_NAME = "users";

async function setupUserIndex() {
  const exists = await elasticClient.indices.exists({ index: INDEX_NAME });

  if (exists) {
    console.log("✅ Index already exists");
    return;
  }

  await elasticClient.indices.create({
    index: INDEX_NAME,
    body: {
      settings: {
        analysis: {
          analyzer: {
            edge_ngram_analyzer: {
              tokenizer: "edge_ngram_tokenizer",
              filter: ["lowercase"],
            },
          } as Record<string, any>,
          tokenizer: {
            edge_ngram_tokenizer: {
              type: "edge_ngram",
              min_gram: 2,
              max_gram: 20,
              token_chars: ["letter", "digit"],
            },
          } as Record<string, any>,
        },
      },
      mappings: {
        properties: {
          id: { type: "keyword" },
          username: {
            type: "text",
            analyzer: "standard",
            fields: {
              keyword: { type: "keyword" },
              autocomplete: {
                type: "text",
                analyzer: "edge_ngram_analyzer",
                search_analyzer: "standard",
              },
            },
          },

          name: {
            type: "text",
            analyzer: "standard",
          },

          bio: {
            type: "text",
            analyzer: "standard",
          },

          location: {
            type: "text",
            analyzer: "standard",
          },

          website: {
            type: "keyword",
            index: false,
          },

          profileImage: {
            type: "keyword",
            index: false,
          },
          emailVerified: { type: "boolean" },
          coverImage: {
            type: "keyword",
            index: false,
          },

          verifiedBadge: { type: "boolean" },
          status: { type: "keyword" },

          followersCount: { type: "integer" },
          followingCount: { type: "integer" },
          postsCount: { type: "integer" },

          createdAt: { type: "date" },
          updatedAt: { type: "date" },

          search: {
            properties: {
              username: { type: "text" },
              name: { type: "text" },
              bio: { type: "text" },
            },
          },
        },
      },
    },
  });

  console.log("🚀 User index created");
}

setupUserIndex().catch(console.error);
