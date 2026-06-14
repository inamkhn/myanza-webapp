/*
  Warnings:

  - You are about to drop the column `duration` on the `Attachment` table. All the data in the column will be lost.
  - You are about to drop the column `waveform` on the `Attachment` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."Attachment" DROP COLUMN "duration",
DROP COLUMN "waveform";

-- CreateTable
CREATE TABLE "public"."Audio" (
    "id" TEXT NOT NULL,
    "order" INTEGER,
    "webmPath" TEXT,
    "m4aPath" TEXT,
    "waveform" TEXT,
    "duration" DOUBLE PRECISION,
    "messageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Audio_messageId_key" ON "public"."Audio"("messageId");

-- AddForeignKey
ALTER TABLE "public"."Audio" ADD CONSTRAINT "Audio_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "public"."Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
