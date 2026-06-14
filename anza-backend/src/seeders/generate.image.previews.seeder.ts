import { prisma } from "../prisma";
import sharp from "sharp";
import { existsSync } from "fs";
import { join } from "path";
import { uploadService } from "../modules/upload/upload.service";

const BATCH_SIZE = 50;

export async function generateImagePreviews() {
  console.log("🔍 Starting image preview generation seeder...\n");

  const totalCount = await prisma.postMedia.count({
    where: {
       preview: null,
      originalUrl: { not: null },
    },
  });

  if (totalCount === 0) {
    console.log("✅ All images already have previews. Nothing to do!");
    return;
  }

  console.log(`📊 Found ${totalCount} images without previews`);
  console.log(`📦 Processing in batches of ${BATCH_SIZE}...\n`);

  let processedCount = 0;
  let successCount = 0;
  let failedCount = 0;
  let batchNumber = 0;

  type MediaBatch = {
    id: string;
    originalUrl: string | null;
    postId: string;
  }[];

  const startTime = Date.now();
  const totalBatches = Math.ceil(totalCount / BATCH_SIZE);

  while (true) {
    const batch: MediaBatch = await prisma.postMedia.findMany({
      where: {
        preview: null,
        originalUrl: { not: null },
      },
      take: BATCH_SIZE,
      orderBy: { id: "asc" },
      select: {
        id: true,
        originalUrl: true,
        postId: true,
      },
    });

    if (batch.length === 0) break;

    batchNumber++;
    console.log(`\n📦 Batch ${batchNumber}/${totalBatches}:`);
    console.log(`   Processing ${batch.length} images...`);

    for (const media of batch) {
      try {
        const imagePath = findExistingImage(media);

        if (!imagePath) {
          continue;
        }

        const preview = await uploadService.buildLqipDataUrl(
          sharp(imagePath).rotate(),
        );

        await prisma.postMedia.update({
          where: { id: media.id },
          data: { preview },
        });

        successCount++;
      } catch (error: any) {
        console.error(`   ❌ Failed to process media ${media.id}:`, error.message);
        await prisma.postMedia.update({
          where: { id: media.id },
          data: { preview: "unavailable" },
        });
        failedCount++;
      }
    }

    processedCount += batch.length;

    const progress = Math.min(Math.round((processedCount / totalCount) * 100), 100);
    const filled = Math.floor(progress / 5);
    const progressBar = "█".repeat(filled) + "░".repeat(20 - filled);
    console.log(`   [${progressBar}] ${progress}% (${processedCount}/${totalCount})`);
  }

  const duration = Math.round((Date.now() - startTime) / 1000);
  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;

  console.log("\n" + "=".repeat(60));
  console.log("📊 Summary:");
  console.log("=".repeat(60));
  console.log(`✅ Successfully generated: ${successCount} previews`);
  console.log(`❌ Failed: ${failedCount} images`);
  console.log(`⏱️  Time taken: ${minutes}m ${seconds}s`);
  console.log("=".repeat(60) + "\n");

  if (failedCount > 0) {
    console.log("⚠️  Some images failed to process.");
  }
}

function findExistingImage(media: {
  originalUrl: string | null;
}): string | null {
  const urls = [
    media.originalUrl,
  ];

  for (const url of urls) {
    if (!url) continue;

    const filePath = join(process.cwd(), url.replace(/^\//, ""));

    if (existsSync(filePath)) {
      return filePath;
    }
  }

  return null;
}