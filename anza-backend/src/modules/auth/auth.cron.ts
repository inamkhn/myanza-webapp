import cron from "node-cron";
import { PrismaClient, EntityStatus } from "@prisma/client";
import { anonymizeEntity } from "../../services/anonymization/entity.anonymization.service";

const prisma = new PrismaClient();
const CONCURRENCY_LIMIT = 5; 


async function anonymizeUser(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, username: true },
    });

    if (!user) {
      console.warn(`⚠️ User ${userId} not found`);
      return;
    }

    const anonId = `anon-${userId.slice(0, 8)}-${Date.now()}`;

    await prisma.user.update({
      where: { id: userId },
      data: {
        username: `${anonId}-${user?.username}`,
        email: `${anonId}-${user?.email}`,
        password: "",
        name: `${anonId}-${user?.name}`,
        bio: null,
        profileImage: null,
        coverImage: null,
        status: EntityStatus.DELETED,
        verified: false,
        emailVerified: false,
        updatedAt: new Date(),
      },
    });

    console.log(`🕵️‍♂️ User ${userId} anonymized successfully.`);
  } catch (err: any) {
    console.error(`❌ Failed to anonymize user ${userId}:`, err.message);
  }
}

export const anonymizeDeactivatedUsersJob = () => {
  // Schedule: run every day at 2:00 AM
  cron.schedule("0 2 * * *", async () => {
    console.log("🔄 Running anonymizeDeactivatedUsersJob...");

    const now = new Date();
    const gracePeriodDays = 30;
    const cutoffDate = new Date(now.getTime() - gracePeriodDays * 24 * 60 * 60 * 1000); // 30 days grace period

    try {
      const usersToAnonymize = await prisma.user.findMany({
        where: {
          status: EntityStatus.DEACTIVATED,
          updatedAt: { lte: cutoffDate },
        },
        select: { id: true },
      });

      if (!usersToAnonymize.length) {
        console.log("✅ No users to anonymize.");
        return;
      }
      const { default: pLimit } = await import("p-limit");
      const limit = pLimit(CONCURRENCY_LIMIT);
      await Promise.all(usersToAnonymize.map(user => limit(() => anonymizeEntity(user.id))));

      console.log(`✅ Processed ${usersToAnonymize.length} users.`);
    } catch (err: any) {
      console.error("❌ Error in anonymizeDeactivatedUsersJob:", err.message);
    }
  });
};
