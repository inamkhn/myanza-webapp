-- AlterTable
ALTER TABLE "public"."Message" ADD COLUMN     "replyToMessageId" TEXT;

-- CreateIndex
CREATE INDEX "Message_replyToMessageId_idx" ON "public"."Message"("replyToMessageId");

-- AddForeignKey
ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_replyToMessageId_fkey" FOREIGN KEY ("replyToMessageId") REFERENCES "public"."Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
