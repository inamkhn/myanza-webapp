-- AlterTable
ALTER TABLE "public"."Comment" ADD COLUMN     "deletedById" TEXT;

-- AddForeignKey
ALTER TABLE "public"."Comment" ADD CONSTRAINT "Comment_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
