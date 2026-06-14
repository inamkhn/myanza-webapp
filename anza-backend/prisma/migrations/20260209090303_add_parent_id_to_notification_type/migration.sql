/*
  Warnings:

  - You are about to drop the column `global` on the `NotificationType` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "public"."GlobalNotificationSetting_key_key";

-- AlterTable
ALTER TABLE "public"."NotificationType" DROP COLUMN "global",
ADD COLUMN     "isCritical" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "parentId" TEXT,
ADD COLUMN     "priorityLevel" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "NotificationType_parentId_idx" ON "public"."NotificationType"("parentId");

-- AddForeignKey
ALTER TABLE "public"."NotificationType" ADD CONSTRAINT "NotificationType_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "public"."NotificationType"("id") ON DELETE SET NULL ON UPDATE CASCADE;
