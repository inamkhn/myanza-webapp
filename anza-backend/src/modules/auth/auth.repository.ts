import { GraphQLError } from "graphql";
import { prisma } from "../../prisma";
import { EntityStatus } from "../../common/enums/entity-type.enum";

export class AuthRepository {
  async updateTrustedDeviceName(trustedDeviceId: string, deviceName: string) {
    await prisma.trustedDevice.update({
      where: { id: trustedDeviceId },
      data: { deviceName },
      select: { id: true },
    });
  }

  async revokeSessionByTokenId(userId: string, tokenId: string, reason: string) {
    await prisma.session.updateMany({
      where: {
        userId,
        tokenId,
        isRevoked: false,
      },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        reason,
      },
    });
  }

  async touchTrustedDevice(trustedDeviceId: string) {
    await prisma.trustedDevice.update({
      where: { id: trustedDeviceId },
      data: { lastUsedAt: new Date() },
      select: { id: true },
    });
  }
  async revokeTrustedDevice(userId: string, trustedDeviceId: string) {
    return await prisma.trustedDevice.update({
      where: {
        id: trustedDeviceId,
        userId,
      },
      data: {
        revoked: true,
        revokedAt: new Date(),
        isTrusted: false,
      },
      select: {
        id: true,
        deviceId: true,
        revoked: true,
        revokedAt: true,
      },
    });
  }

  async revokeSessionsForDevice(userId: string, deviceId: string) {
    await prisma.session.updateMany({
      where: {
        userId,
        deviceId,
        isRevoked: false,
      },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        reason: "DEVICE_REVOKED",
      },
    });
  }

  async markTrustedDevice(userId: string, trustedDeviceId: string) {
    return await prisma.trustedDevice.update({
      where: {
        id: trustedDeviceId,
        userId,
      },
      data: {
        isTrusted: true,
        trustedAt: new Date(),
        revoked: false,
        revokedAt: null,
        lastUsedAt: new Date(),
      },
      select: {
        id: true,
        deviceId: true,
        isTrusted: true,
        trustedAt: true,
      },
    });
  }
  async createSession(
    userId: string,
    deviceId: string,
    tokenId: string,
    ipAddress: string,
    country: string,
    city: string,
    latitude: number,
    longitude: number,
    userAgent: string,
    expiresAt: Date | null,
  ) {
    return await prisma.session.create({
      data: {
        user: { connect: { id: userId } },
        device: { connect: { deviceId_userId: { deviceId, userId } } },
        tokenId,
        ipAddress,
        country,
        city,
        latitude,
        longitude,
        userAgent,
        expiresAt,
      },
    });
  }
  async findTrustedDevices(userId: string, deviceId: string) {
    return await prisma.trustedDevice.findMany({
      where: {
        userId,
        deviceId: { not: deviceId }
      },
      select: {
        id: true,
        deviceId: true,
        deviceName: true,
        userAgent: true,
        isTrusted: true,
        lastUsedAt: true,
      },
      orderBy: {
        lastUsedAt: "desc",
      },
    });
  }
  async findTrustedDevice(userId: string, deviceId: string, userAgent: string) {
    return await prisma.trustedDevice.findFirst({
      where: { userId, deviceId, userAgent },
      select: {
        id: true,
        deviceId: true,
        deviceName: true,
        userAgent: true,
        lastUsedAt: true,
        isTrusted: true,
        revoked: true,
      },
    });
  }
  async createTrustedDevice(userId: string, deviceId: string, deviceName: string, userAgent: string, trusted: boolean) {
    return await prisma.trustedDevice.create({
      data: {
        userId,
        deviceId,
        deviceName,
        userAgent,
        isTrusted: trusted,
        trustedAt: trusted ? new Date() : null,
        lastUsedAt: new Date(),
      },
    });
  }
  async incrementTokenVersion(userId: any) {
    return await prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  }
  async createUserLoginActivity(data: { userId: string | null, email: string | null, userAgent: string, deviceId: string, ipAddress: string, success: boolean, location: string | null }) {
    return await prisma.userLoginActivity.create({
      data: {
        userId: data.userId,
        email: data.email,
        userAgent: data.userAgent,
        deviceId: data.deviceId,
        ipAddress: data.ipAddress,
        location: data.location,
        success: data.success,
      },
    });
  }
  async reactivateAccount(id: string) {
    return await prisma.user.update({
      where: { id },
      data: { status: EntityStatus.ACTIVE },
    });
  }
  async deactivateAccount(id: string) {
    return await prisma.user.update({
      where: { id },
      data: { status: "DEACTIVATED" },
    });
  }
  async deleteResetPasswordOtp(userId: string) {
    await prisma.resetPasswordOtp.deleteMany({
      where: { userId },
    });
  }
  async updatePassword(userId: string, hashedPassword: string) {
    return await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword , tokenVersion: { increment: 1 } },
    });
  }
  async verifyResetPasswordOtp(id: string, otp: string) {
    return await prisma.resetPasswordOtp.findFirst({
      where: { userId: id, otp, expiresAt: { gte: new Date() } },
    });
  }
  async createResetPasswordOtp(id: string, otp: string, expiresAt: Date) {
    return await prisma.resetPasswordOtp.upsert({
      where: { userId: id },
      update: {
        otp,
        expiresAt,
        createdAt: new Date(),
      },
      create: {
        userId: id,
        otp,
        expiresAt,
        createdAt: new Date(),
      },
    });
  }
  async getEmailChangeOtp(userId: string, email: string) {
    return prisma.emailChangeToken.findFirst({
      where: {
        userId,
        newEmail: email,
        expiresAt: {
          gte: new Date(),
        },
      },
    });
  }
  async deleteEmailChangeOtp(userId: string) {
    await prisma.emailChangeToken.deleteMany({
      where: { userId },
    });
  }
  async changeEmail(userId: string, newEmail: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { email: newEmail },
    });
  }
  async verifyEmailChangeOtp(userId: string, otp: string) {
    const otpRecord = await prisma.emailChangeToken.findFirst({
      where: {
        userId,
        token: otp,
        expiresAt: {
          gte: new Date(),
        },
      },
    });
    return otpRecord;
  }
  async saveEmailChangeOtp(
    userId: string,
    email: string,
    token: string,
    expiresInMinutes = 5
  ) {
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000); // 5 minutes

    return prisma.emailChangeToken.upsert({
      where: { userId },
      update: {
        newEmail: email,
        token: token,
        expiresAt,
        createdAt: new Date(),
      },
      create: {
        userId,
        newEmail: email,
        token: token,
        expiresAt,
        createdAt: new Date(),
      },
    });
  }
  async verifyYourself(id: string) {
    return prisma.user.update({
      where: { id },
      data: { verified: true },
    });
  }
  async profile(id: string) {
    const me = await prisma.user.findUnique({
      where: { id },
      include: {
        RBACRoles: {
          select: {
            role: {
              select: {
                name: true,
              },
            },
          },
        },
        _count: {
          select: {
            followers: true,
            following: true,
          },
        },
        employees: {
          include: {
            company: {
              select: {
                id: true,
                name: true,
                displayName: true,
                logo: true,
                verified: true,
                status: true,
              },
            },
          },
        },
      },
    });
    const { employees, password, ...rest } = me || {};
    return {
      ...rest,
      companies: me?.employees?.map((e) => {
        return {
          id: e.company.id,
          name: e.company.name,
          displayName: e.company.displayName,
          logo: e.company.logo,
          verified: e.company.verified,
          status: e.company.status,
          role: e.role,
          memberStatus: e.status,
        };
      }),
      followers: me?._count?.followers,
      following: me?._count?.following,
      visibility: me?.visibility,
    };
  }
  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: { RBACRoles: { include: { role: true } } },
    });
  }
  async findByUsername(username: string) {
    return prisma.user.findUnique({ where: { username } });
  }
  async findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  }

  async register({
    name: name,
    username: username,
    email: email,
    password: password,
  }: any) {
    return prisma.user.create({ data: { name, username, email, password } });
  }
  async createOtp(userId: string, otp: string, expiresAt: Date) {
    return prisma.emailVerification.create({
      data: { userId, otp, expiresAt },
    });
  }
  async verifyOtp(otp: string, userId: string) {
    const otpRecord = await prisma.emailVerification.findFirst({
      where: {
        userId,
        otp,
      },
    });
    return otpRecord;
  }
  async deleteOtp(otpRecordId: string) {
    await prisma.emailVerification.deleteMany({
      where: { userId: otpRecordId },
    });
  }
  async markUserEmailVerified(userId: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
  }
  async changePassword(id: string, password: string) {
    try {
      return await prisma.user.update({
        where: { id },
        data: { password },
      });
    } catch (error) {
      throw new GraphQLError("Something went wrong", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
}
