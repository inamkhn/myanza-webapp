-- CreateTable
CREATE TABLE "public"."EntityPushSubscription" (
    "id" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityType" "public"."EntityType" NOT NULL,
    "subscription" JSONB NOT NULL,
    "userId" TEXT,
    "companyId" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntityPushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EntityPushSubscription_entityId_entityType_key" ON "public"."EntityPushSubscription"("entityId", "entityType");

-- AddForeignKey
ALTER TABLE "public"."EntityPushSubscription" ADD CONSTRAINT "EntityPushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EntityPushSubscription" ADD CONSTRAINT "EntityPushSubscription_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
