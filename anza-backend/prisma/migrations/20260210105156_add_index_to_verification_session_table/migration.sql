-- DropIndex
DROP INDEX "public"."VerificationSession_userId_deviceId_sessionId_idx";

-- CreateIndex
CREATE INDEX "VerificationSession_userId_deviceId_sessionId_revokedAt_exp_idx" ON "public"."VerificationSession"("userId", "deviceId", "sessionId", "revokedAt", "expiresAt", "createdAt");
