-- CreateTable
CREATE TABLE "public"."UserLoginActivity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "location" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserLoginActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserLoginActivity_userId_idx" ON "public"."UserLoginActivity"("userId");

-- CreateIndex
CREATE INDEX "UserLoginActivity_createdAt_idx" ON "public"."UserLoginActivity"("createdAt");

-- AddForeignKey
ALTER TABLE "public"."UserLoginActivity" ADD CONSTRAINT "UserLoginActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
