import { FaceAngle } from "../../common/enums/entity-type.enum";
import { redisClient } from "../../common/pubsub";
import { prisma } from "../../prisma";
import { generateChellange } from "./verification.helper";
import { VerificationAttemptType, VerificationDocumentType } from "@prisma/client";

export class VerificationRepository {
  async createVerificationAuditLog(arg1: { verificationId: string; ipAddress: any; userAgent: any; deviceId: any; deviceName: string; attemptType: VerificationAttemptType; }) {
    return await prisma.verificationAuditLog.create({
      data: {
        userVerificationId: arg1.verificationId,
        ipAddress: arg1.ipAddress,
        userAgent: arg1.userAgent,
        deviceId: arg1.deviceId,
        deviceName: arg1.deviceName,
        attemptType: arg1.attemptType,
      },
    });
  }
  async revokeVerificationSession(userId: string, deviceId: string, sessionId: string, revokedReason = "LOGOUT") {
    return await prisma.verificationSession.updateMany({
      where: { userId: userId, revokedAt: null, deviceId: deviceId, sessionId: sessionId },
      data: { revokedAt: new Date(), revokedReason: revokedReason as any },
    });
  }
  async createVerificationSession(userId: string, deviceId: string, ipAddress: string, userAgent: string | null, userSessionId: string) {
    return await prisma.verificationSession.create({
      data: {
        userId: userId,
        deviceId: deviceId,
        ipAddress: ipAddress,
        userAgent: userAgent,
        sessionId: userSessionId,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 15)  // 15 days
      },
    });
  }
  async updateVerificationSession(userId: string, deviceId: string, ipAddress: string, userAgent: string) {
    const existingSession = await prisma.verificationSession.findFirst({
      where: { userId: userId, deviceId: deviceId },
    });

    if (!existingSession) {
      throw new Error('Verification session not found');
    }

    return await prisma.verificationSession.update({
      where: { id: existingSession.id },
      data: {
        deviceId: deviceId,
        ipAddress: ipAddress,
        userAgent: userAgent,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)  // 30 days
      },
    });
  }
  async getVerificationSession(userId: string, deviceId: string, sessionId: string) {
    return await prisma.verificationSession.findFirst({
      where: { userId: userId, deviceId: deviceId, sessionId: sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, deviceId: true, ipAddress: true, userAgent: true },
    });
  }
  async getUserVerificationStatus(userId: string) {
    return await prisma.userVerification.findFirst({
      where: {
         userId: userId,
        },
        orderBy: {
          createdAt: "desc",
        },
         select: {
          status: true,
          secretIssued: true,
          reviewNote: true,
          rejectionReason: true,
          auditLogs: {
            select: {
              attemptType: true,
            },
          },
         }
    });
  }
  async getExistingVerificationData(
    userId: string,
    type: VerificationDocumentType
  ) {
    return await prisma.verificationData.findFirst({
      where: {
        userId: userId,
        type: type,
      },
      include: {
        faceImages: true,
      },
    });
  }
  async createVerificationData(
    id: string,
    data: {
      documentUrl: string;
      type: VerificationDocumentType;
      faceAngle?: FaceAngle;
    }
  ) {
    if (data.type === VerificationDocumentType.FACE_IMAGE && data.faceAngle) {
      const angle = data.faceAngle;
      return await prisma.$transaction(async (tx) => {

        let verificationData = await tx.verificationData.findFirst({
          where: {
            userId: id,
            type: VerificationDocumentType.FACE_IMAGE,
          },
        });

        if (!verificationData) {
          verificationData = await tx.verificationData.create({
            data: {
              userId: id,
              type: VerificationDocumentType.FACE_IMAGE,
            },
          });
        }

        await tx.faceImage.deleteMany({
          where: {
            verificationDataId: verificationData.id,
            angle,
          },
        });

        return await tx.faceImage.create({
          data: {
            verificationDataId: verificationData.id,
            angle,
            url: data.documentUrl,
          },
        });
      });
    } else {
      await prisma.verificationData.deleteMany({
        where: {
          userId: id,
          type: data.type,
        },
      });
      return await prisma.verificationData.create({
        data: {
          userId: id,
          documentUrl: data.documentUrl,
          type: data.type,
        },
      });
    }
  }
  async getChellange(userId: string) {
    const chellange = generateChellange();
    await redisClient.set(`challenge:${userId}`, chellange, "EX", 30000);
    return chellange;
  }
  async getAllVerificationDocuments(userId: string) {
    return await prisma.verificationData.findMany({
      where: {
        userId: userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        faceImages: true,
      },
    });
  }
}
