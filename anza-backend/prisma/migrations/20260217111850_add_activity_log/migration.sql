-- CreateEnum
CREATE TYPE "public"."ActivityActionType" AS ENUM ('POST_CREATED', 'POST_REPOSTED', 'POST_UPDATED', 'POST_DELETED', 'POST_UNDELETED', 'POST_SAVED', 'POST_UNSAVED', 'POST_REPORTED', 'POST_NOT_INTERESTED', 'POST_SHARED', 'POST_LIKED', 'POST_UNLIKED', 'COMMENT_ADDED', 'COMMENT_REPLIED', 'COMMENT_LIKED', 'COMMENT_UNLIKED', 'POST_COMMENT_COMMENTED', 'ENTITY_FOLLOWED', 'ENTITY_UNFOLLOWED', 'ENTITY_REPORTED', 'ENTITY_BLOCKED', 'ENTITY_UNBLOCKED', 'TAG_FOLLOWED', 'TAG_UNFOLLOWED', 'TAG_REPORTED', 'TAG_BLOCKED', 'TAG_UNBLOCKED', 'COLLECTION_CREATED', 'COLLECTION_UPDATED', 'COLLECTION_DELETED', 'COLLECTION_SHARED', 'PROFILE_UPDATED');

-- CreateEnum
CREATE TYPE "public"."ActivityEntityType" AS ENUM ('POST', 'COMMENT', 'USER', 'COMPANY', 'TAG', 'COLLECTION');

-- CreateTable
CREATE TABLE "public"."ActivityLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorType" "public"."ActorType" NOT NULL,
    "action" "public"."ActivityActionType" NOT NULL,
    "entityId" TEXT,
    "entityType" "public"."ActivityEntityType",
    "targetId" TEXT,
    "targetType" "public"."ActivityEntityType",
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ActivityLog_actorId_actorType_idx" ON "public"."ActivityLog"("actorId", "actorType");

-- CreateIndex
CREATE INDEX "ActivityLog_entityId_entityType_idx" ON "public"."ActivityLog"("entityId", "entityType");

-- CreateIndex
CREATE INDEX "ActivityLog_createdAt_idx" ON "public"."ActivityLog"("createdAt");
