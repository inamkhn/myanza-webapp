-- AlterTable
ALTER TABLE "public"."UserLoginActivity" ADD COLUMN     "email" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;
