-- DropIndex
DROP INDEX "public"."EntityPushSubscription_entityId_entityType_key";

-- CreateIndex
CREATE UNIQUE INDEX "EntityPushSubscription_entityId_entityType_deviceId_key" ON "public"."EntityPushSubscription"("entityId" ASC, "entityType" ASC, "deviceId" ASC);

