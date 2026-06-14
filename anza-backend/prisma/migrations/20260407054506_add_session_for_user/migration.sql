/*
  Warnings:

  - You are about to drop the column `browser` on the `TrustedDevice` table. All the data in the column will be lost.
  - You are about to drop the column `ipAddress` on the `TrustedDevice` table. All the data in the column will be lost.
  - You are about to drop the column `os` on the `TrustedDevice` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[deviceId,userId]` on the table `TrustedDevice` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."TrustedDevice_deviceId_key";

-- AlterTable
ALTER TABLE "public"."TrustedDevice" DROP COLUMN "browser",
DROP COLUMN "ipAddress",
DROP COLUMN "os",
ADD COLUMN     "isTrusted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "trustedAt" TIMESTAMP(3),
ADD COLUMN     "userAgent" TEXT;

-- CreateTable
CREATE TABLE "public"."Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "ipAddress" TEXT,
    "country" TEXT,
    "city" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "userAgent" TEXT,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "revokedAt" TIMESTAMP(3),
    "isSuspicious" BOOLEAN NOT NULL DEFAULT false,
    "riskScore" INTEGER,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActive" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenId_key" ON "public"."Session"("tokenId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "public"."Session"("userId");

-- CreateIndex
CREATE INDEX "Session_deviceId_idx" ON "public"."Session"("deviceId");

-- CreateIndex
CREATE INDEX "Session_isRevoked_idx" ON "public"."Session"("isRevoked");

-- CreateIndex
CREATE UNIQUE INDEX "TrustedDevice_deviceId_userId_key" ON "public"."TrustedDevice"("deviceId", "userId");

-- AddForeignKey
ALTER TABLE "public"."Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Session" ADD CONSTRAINT "Session_deviceId_userId_fkey" FOREIGN KEY ("deviceId", "userId") REFERENCES "public"."TrustedDevice"("deviceId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;
