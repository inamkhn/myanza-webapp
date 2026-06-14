/*
  Warnings:

  - You are about to drop the `CompanyMedia` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "public"."CompanyDocumentType" AS ENUM ('REGISTRATION_CERTIFICATE', 'TAX_REGISTRATION_CERTIFICATE', 'ADDRESS_PROOF_CERTIFICATE', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."CompanyDocumentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- DropForeignKey
ALTER TABLE "public"."CompanyMedia" DROP CONSTRAINT "CompanyMedia_companyId_fkey";

-- DropTable
DROP TABLE "public"."CompanyMedia";

-- CreateTable
CREATE TABLE "public"."CompanyDocument" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "type" "public"."CompanyDocumentType" NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "fileType" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" "public"."CompanyDocumentStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CompanyDocument_companyId_type_idx" ON "public"."CompanyDocument"("companyId", "type");

-- AddForeignKey
ALTER TABLE "public"."CompanyDocument" ADD CONSTRAINT "CompanyDocument_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
