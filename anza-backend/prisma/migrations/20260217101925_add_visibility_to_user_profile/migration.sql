-- CreateEnum
CREATE TYPE "public"."ProfileVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "visibility" "public"."ProfileVisibility" NOT NULL DEFAULT 'PUBLIC';
