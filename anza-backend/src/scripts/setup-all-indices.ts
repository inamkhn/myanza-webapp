import "./setup-post-index";
import "./setup-user-index";

async function run() {
  console.log("✅ Elasticsearch indices setup completed");
}

run().catch(console.error);
