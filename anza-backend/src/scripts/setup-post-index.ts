import { elasticClient } from "../shared/core/elastic.client";

const INDEX_NAME = "posts";

async function setupIndex() {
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
          content: {
            type: "text",
            analyzer: "standard",
            fields: {
              autocomplete: {
                type: "text",
                analyzer: "edge_ngram_analyzer",
                search_analyzer: "standard",
              },
            },
          },
          slug: { type: "keyword" },
          createdAt: { type: "date" },
          deletedAt: { type: "date" },
          processed: { type: "boolean" },
          engagementScore: { type: "float" },
          author: {
            properties: {
              id: { type: "keyword" },
              username: { type: "keyword" },
              name: { type: "text" },
              verified: { type: "boolean" },
              profileImage: { type: "keyword", index: false },
              status: { type: "keyword" },
            },
          },
          postedFor: {
            properties: {
              id: { type: "keyword" },
              name: { type: "text" },
              displayName: { type: "text" },
              verified: { type: "boolean" },
              logo: { type: "keyword", index: false },
              status: { type: "keyword" },
            },
          },
          hashtags: {
            type: "nested",
            properties: {
              id: { type: "keyword" },
              name: {
                type: "text",
                analyzer: "standard",
                fields: {
                  autocomplete: {
                    type: "text",
                    analyzer: "edge_ngram_analyzer",
                    search_analyzer: "standard",
                  },
                },
              },
            },
          },
          
          counts: {
            properties: {
              likes: { type: "integer" },
              comments: { type: "integer" },
              reposts: { type: "integer" },
              shares: { type: "integer" },
            },
          },
          hasMedia: { type: "boolean" },
          language: { type: "keyword" },
          visibility: { type: "keyword" },
          search: {
            properties: {
              content: { type: "text", analyzer: "standard" },
              author: { type: "keyword" },
              hashtags: { type: "keyword" },
            },
          },
        },
      },
    },
  });

  console.log("🚀 Post index created");
}

setupIndex().catch(console.error);
