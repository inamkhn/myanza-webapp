import { Client } from "@elastic/elasticsearch";

export const elasticClient = new Client({
  node: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
  // auth: { username: "elastic", password: "password" } // if security enabled
});

export async function checkElasticConnection() {
  const health = await elasticClient.cluster.health();
  console.log("🟢 Elasticsearch connected:", health.status);
}
