import { BlockerType, EntityStatus, TargetType } from "@prisma/client";
import { prisma } from "../../prisma";
import {
  EntityType,
  ProfileVisibility,
  UserVerificationRevocationReason,
  UserVerificationStatus,
} from "../../common/enums/entity-type.enum";

export class UserRepository {
  async markUserAsVerified(userId: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { verified: true },
    });
  }
  async getBlockedUserDetails(userIds: string[]) {
    return await prisma.user.findMany({
      where: {
        id: { in: userIds }
      },
      select: {
        id: true,
        name: true,
        username: true,
        profileImage: true,
        _count: {
          select: {
            followers: true, 
            following: true
          }
        }
      }
    });
  }
  async blockedEntities(entityId: string, entityType: BlockerType, cursor: string | null, limit: number) {
    const [blockEntities, total] = await prisma.$transaction([
      prisma.block.findMany({
        where: {
          blockerId: entityId,
          blockerType: entityType
        },
        skip: cursor ? 1 : 0,
        take: limit,
        orderBy: {
          createdAt: "desc"
        }
      }),
      prisma.block.count({
        where: {
          blockerId: entityId,
          blockerType: entityType
        }
      })
    ]);
    return {
      blockEntities,
      total
    }
  }
  async blockedEntitiesCount(entityId: string, entityType: BlockerType) {
     return await prisma.block.count({
       where: {
        blockerId: entityId, 
        blockerType: entityType
       }
     })
  }
  async getBlockState(
    context: any,
    targetId: string,
    targetType: TargetType) {
      const { user, session } = context;
      if (!user || !session) {
        return { isBlockedByMe: false, isBlockedByUser: false };
      }
    
      const viewerId =
        session.activeProfile === "COMPANY" ? session.activeCompanyId : user.id;
      const viewerType =
        session.activeProfile === "COMPANY" ? BlockerType.COMPANY : BlockerType.USER;
      const targetAsBlockerType =
        targetType === TargetType.USER ? BlockerType.USER : BlockerType.COMPANY;
      const viewerAsTargetType =
        viewerType === BlockerType.USER ? TargetType.USER : TargetType.COMPANY;
    
      const [blockedByMe, blockedByUser] = await Promise.all([
        prisma.block.findFirst({
          where: {
            blockerType: viewerType,
            blockerId: viewerId,
            targetType,
            targetId,
          },
          select: { id: true },
        }),
        prisma.block.findFirst({
          where: {
            blockerType: targetAsBlockerType,
            blockerId: targetId,
            targetType: viewerAsTargetType,
            targetId: viewerId,
          },
          select: { id: true },
        }),
      ]);
    
      return {
        isBlockedByMe: !!blockedByMe,
        isBlockedByUser: !!blockedByUser,
      };
  }
  async lastVerifiedVerificationRequest(userId: string) {
    return await prisma.userVerification.findFirst({
      where: { userId: userId, status: UserVerificationStatus.VERIFIED },
      orderBy: { createdAt: "desc" },
    });
  }
  async getUserVerificationIgnoringRevoked(id: any) {
    return await prisma.userVerification.findFirst({
      where: { userId: id, status: UserVerificationStatus.VERIFIED },
      select: { id: true, status: true, secretIssued: true },
    });
  }
  async ifUserVerificationVerified(id: string) {
    return await prisma.userVerification.findFirst({
      where: { userId: id, revoked: false, status: UserVerificationStatus.VERIFIED },
      select: { id: true, status: true, secretIssued: true },
    });
  }
  async revokeUserVerification(userId: string, verificationRequestId: string, revokedReason: UserVerificationRevocationReason) {
    return await prisma.$transaction(async (tx) => {
      await tx.userVerification.updateMany({
        where: {
          userId: userId,
          requestId: {
            not: verificationRequestId,
          },
          revoked: false,
        },
        data: {
          revoked: true,
          revokedAt: new Date(),
          revokedReason: revokedReason,
          revokedById: userId,
        },
      });
      return await tx.userVerification.updateMany({
        where: { requestId: verificationRequestId },
        data: {
          revoked: false,
        },
      });
    });
  }
  async deleteUserVerificationData(userId: string) {
    return await prisma.verificationData.deleteMany({
      where: { userId },
    });
  }
  async getUserVerificationData(userId: string) {
    return await prisma.verificationData.findMany({
      where: { userId },
      include: {
        faceImages: true,
      },
    });
  }
  async userVerification(entityId: string) {
    return await prisma.userVerification.findUnique({
      where: { id: entityId },
      select: { userId: true, status: true },
    });
  }
  async cnicExists(hmacLookup: string, userId: string) {
    return await prisma.userVerification.findFirst({
      where: { hmacLookup: hmacLookup, userId: { not: userId } },
      select: { id: true },
    });
  }
  async findUserByQuery(query: { query: any }) {
    return await prisma.user.findMany(query.query);
  }
  async verificationEnroll(
    verificationId: string,
    args: { pubKeyFingerPrint: string },
  ) {
    return prisma.userVerification.update({
      where: { id: verificationId },
      data: {
        pubKeyFingerprint: args.pubKeyFingerPrint,
        secretIssued: true,
        secretIssuedAt: new Date(),
      },
    });
  }
  async findBlocksInvolingEntity(entityId: string, entityType: EntityType) {
    const blockerType =
      entityType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;
    const targetType =
      entityType === EntityType.USER ? TargetType.USER : TargetType.COMPANY;

    return prisma.block.findMany({
      where: {
        OR: [
          {
            blockerId: entityId,
            blockerType,
          },
          {
            targetId: entityId,
            targetType,
          },
        ],
      },
      select: {
        blockerId: true,
        targetId: true,
      },
    });
  }
  async findBlockFromEitherSide(
    followerId: string,
    followerType: EntityType,
    targetId: string,
    targetType: EntityType,
  ) {
    const followerTypeValue: BlockerType =
      followerType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;
    const targetTypeValue: TargetType =
      targetType === EntityType.USER ? TargetType.USER : TargetType.COMPANY;

    return await prisma.block.findFirst({
      where: {
        OR: [
          {
            blockerId: followerId,
            blockerType: followerTypeValue,
            targetId: targetId,
            targetType: targetTypeValue,
          },
          {
            blockerId: targetId,
            blockerType: targetTypeValue,
            targetId: followerId,
            targetType: followerTypeValue,
          },
        ],
      },
    });
  }

  async findBlocks(
    targetIds: string[],
    viewerId: string,
    viewerType: EntityType,
  ) {
    return await prisma.block.findMany({
      where: {
        OR: [
          {
            blockerId: viewerId,
            blockerType: viewerType as BlockerType,
            targetType: TargetType.USER,
            targetId: { in: targetIds },
          },
          {
            blockerId: viewerId,
            blockerType: viewerType as BlockerType,
            targetType: TargetType.COMPANY,
            targetId: { in: targetIds },
          },
          {
            blockerId: { in: targetIds },
            blockerType: viewerType as BlockerType,
            targetType: TargetType.USER,
            targetId: viewerId,
          },
          {
            blockerId: { in: targetIds },
            blockerType: viewerType as BlockerType,
            targetType: TargetType.COMPANY,
            targetId: viewerId,
          },
        ],
      },
      select: {
        blockerId: true,
        targetId: true,
      },
    });
  }
  async getVerificationSession(id: string, deviceId: string, sessionId: string) {
    return await prisma.verificationSession.findFirst({
      where: {
        userId: id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        deviceId: deviceId,
        sessionId: sessionId,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deviceId: true,
        ipAddress: true,
        userAgent: true,
        revokedAt: true,
      },
    });
  }
  async getUserVerificationStatus(id: string) {
    return await prisma.userVerification.findFirst({ where: { userId: id, revoked: false }, select: { id: true, status: true, revoked: true, revokedAt: true, revokedReason: true } });
  }
  async getUserVerificationRequestId(id: string, requestId: string) {
    return await prisma.userVerification.findFirst({ where: { userId: id, requestId: requestId }, select: { id: true, status: true, requestId: true } });
  }
  async findUserById(entityId: string) {
    return prisma.user.findUnique({ where: { id: entityId } });
  }
  async searchUsers(
    entityId: string,
    entityType: EntityType,
    query: string,
    cursor: string | null,
    limit: number,
  ) {
    const where: any = {};
    if (query && query.trim()) {
      where.OR = [
        {
          name: {
            contains: query.trim(),
            mode: "insensitive",
          },
        },
        {
          username: {
            contains: query.trim(),
            mode: "insensitive",
          },
        },
      ];
    }
    if (entityType === EntityType.USER && entityId) {
      where.AND = [{ id: { not: entityId } }];
    }
    const cursorCondition = cursor ? { id: cursor as string } : undefined;
    const followerWhere: any = {};
    if (entityType === EntityType.USER) {
      followerWhere.followerUserId = entityId;
      followerWhere.followerCompanyId = null;
    } else if (entityType === EntityType.COMPANY) {
      followerWhere.followerCompanyId = entityId;
      followerWhere.followerUserId = null;
    }
    return await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      cursor: cursorCondition,
      skip: cursorCondition ? 1 : 0,
      include: {
        followers: {
          where: followerWhere,
          select: { id: true },
        },
      },
    });
  }
  async updateUserVerificationStatus(
    userId: string,
    data: {
      status: UserVerificationStatus;
      phrase?: string;
      requestId?: string;
    },
  ) {
    const existing = await prisma.userVerification.findFirst({
      where: { userId, requestId: data.requestId },
    });

    if (existing) {
      return prisma.userVerification.update({
        where: { id: existing.id },
        data: {
          status: data.status as any,
          cnicHash: data.phrase,
          requestId: data.requestId,
        },
      });
    }

    return prisma.userVerification.create({
      data: {
        userId,
        status: data.status as any,
        cnicHash: data.phrase,
        requestId: data.requestId,
      },
    });
  }

  async queryUsers(input: {
    userId: string | null;
    companyId: string | null;
    query: string;
  }) {
    const normalized = input.query.trim().toLowerCase();
    if (!normalized) return [];
    const users = await prisma.user.findMany({
      where: {
        AND: [
          input.userId ? { id: { not: { equals: input.userId } } } : {},
          {
            OR: [
              { username: { contains: normalized, mode: "insensitive" } },
              { name: { contains: normalized, mode: "insensitive" } },
              { bio: { contains: normalized, mode: "insensitive" } },
            ],
          },
        ],
      },
      take: 4,
      include: {
        followers: {
          where: {
            OR: [
              { followerUserId: input.userId },
              { followerCompanyId: input.companyId },
            ],
          },
          select: {
            id: true,
          },
        },
      },
    });
    return users;
  }
  async findByUsernames(arg0: string[]) {
    const users = await prisma.user.findMany({
      where: {
        username: {
          in: arg0,
        },
      },
    });
    return users;
  }
  async unblockEntity(
    blockerId: any,
    blockerType: EntityType,
    targetId: string,
    targetType: EntityType,
  ) {
    // Convert EntityType to BlockerType
    const blockerTypeValue: BlockerType =
      blockerType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;

    const targetTypeValue: BlockerType =
      targetType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;

    return await prisma.block.deleteMany({
      where: {
        blockerId,
        blockerType: blockerTypeValue,
        targetId,
        targetType: targetTypeValue,
      },
    });
  }
  async getEntity(
    userId: string | null,
    searchKey: string,
    entityType: EntityType,
    viewerType: EntityType | null = EntityType.USER,
  ) {
    const isViewerCompany = viewerType === EntityType.COMPANY;
    const canResolveViewerFollow =
      !!userId && viewerType !== EntityType.GUEST && viewerType !== null;
    const viewerFollowerWhere = canResolveViewerFollow
      ? isViewerCompany
        ? { followerCompanyId: userId }
        : { followerUserId: userId }
      : null;

    if (entityType === EntityType.USER) {
      const user = await prisma.user.findFirst({
        where: { username: { equals: searchKey, mode: "insensitive" } },
        include: {
          _count: {
            select: {
              followers: {
                where: {
                  OR: [
                    {
                      followerUser: {
                        is: {
                          status: EntityStatus.ACTIVE,
                        },
                      },
                    },
                    {
                      followerCompany: {
                        is: {
                          verified: true,
                        },
                      },
                    },
                  ],
                },
              },
              following: {
                where: {
                  OR: [
                    {
                      followingUser: {
                        is: {
                          status: EntityStatus.ACTIVE,
                        },
                      },
                    },
                    {
                      followingCompany: {
                        is: {
                          verified: true,
                        },
                      },
                    },
                  ],
                },
              },
            },
          },

          followers: viewerFollowerWhere
            ? { where: viewerFollowerWhere, select: { id: true } }
            : false,
        },
      });

      if (!user || user.status !== EntityStatus.ACTIVE) {
        return {
          entityUnavailable: true,
          entityUnavailableMessage: "This profile is unavailable.",
        };
      }

      const targetAsBlockerType = BlockerType.USER;
      const targetAsTargetType = TargetType.USER;
      const viewerAsBlockerType =
        viewerType === EntityType.COMPANY ? BlockerType.COMPANY : BlockerType.USER;
      const viewerAsTargetType =
        viewerType === EntityType.COMPANY ? TargetType.COMPANY : TargetType.USER;

      const [blockedByMe, blockedByEntity] =
        canResolveViewerFollow && userId
          ? await Promise.all([
              prisma.block.findFirst({
                where: {
                  blockerType: viewerAsBlockerType,
                  blockerId: userId,
                  targetType: targetAsTargetType,
                  targetId: user.id,
                },
                select: { id: true },
              }),
              prisma.block.findFirst({
                where: {
                  blockerType: targetAsBlockerType,
                  blockerId: user.id,
                  targetType: viewerAsTargetType,
                  targetId: userId,
                },
                select: { id: true },
              }),
            ])
          : [null, null];

      if (blockedByEntity) {
        return {
          entityUnavailable: true,
          entityUnavailableMessage: "This profile is unavailable.",
        };
      }

      return {
        ...user,
        followers: user?._count?.followers,
        following: user?._count?.following,
        isFollowing: userId
          ? user?.followers?.length || 0 > 0
            ? true
            : false
          : false,
        isBlockedByMe: !!blockedByMe,
        isBlockedByEntity: !!blockedByEntity,
      };
    }
    if (entityType === EntityType.COMPANY) {
      const company = await prisma.company.findUnique({
        where: { displayName: searchKey },
        include: {
          _count: {
            select: {
              followers: true,
              following: true,
            },
          },

          followers: viewerFollowerWhere
            ? { where: viewerFollowerWhere, select: { id: true } }
            : false,
        },
      });

      if (!company || company.status !== "APPROVED") {
        return {
          entityUnavailable: true,
          entityUnavailableMessage: "This profile is unavailable.",
        };
      }

      const targetAsBlockerType = BlockerType.COMPANY;
      const targetAsTargetType = TargetType.COMPANY;
      const viewerAsBlockerType =
        viewerType === EntityType.COMPANY ? BlockerType.COMPANY : BlockerType.USER;
      const viewerAsTargetType =
        viewerType === EntityType.COMPANY ? TargetType.COMPANY : TargetType.USER;

      const [blockedByMe, blockedByEntity] =
        canResolveViewerFollow && userId
          ? await Promise.all([
              prisma.block.findFirst({
                where: {
                  blockerType: viewerAsBlockerType,
                  blockerId: userId,
                  targetType: targetAsTargetType,
                  targetId: company.id,
                },
                select: { id: true },
              }),
              prisma.block.findFirst({
                where: {
                  blockerType: targetAsBlockerType,
                  blockerId: company.id,
                  targetType: viewerAsTargetType,
                  targetId: userId,
                },
                select: { id: true },
              }),
            ])
          : [null, null];

      if (blockedByEntity) {
        return {
          entityUnavailable: true,
          entityUnavailableMessage: "This profile is unavailable.",
        };
      }

      return {
        ...company,
        followers: company?._count?.followers,
        following: company?._count?.following,
        isFollowing: userId ? company?.followers?.length || 0 > 0 : false,
        isBlockedByMe: !!blockedByMe,
        isBlockedByEntity: !!blockedByEntity,
      };
    }
  }
  async findBlock(
    blockerId: string,
    blockerType: EntityType,
    targetId: string,
    targetType: EntityType,
  ) {
    // Convert EntityType to BlockerType and TargetType
    const blockerTypeValue: BlockerType =
      blockerType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;
    const targetTypeValue: TargetType =
      targetType === EntityType.USER ? TargetType.USER : TargetType.COMPANY;

    return prisma.block.findFirst({
      where: {
        blockerId,
        blockerType: blockerTypeValue,
        targetId,
        targetType: targetTypeValue,
      },
    });
  }
  async blockEntity(
    blockerId: string,
    blockerType: EntityType,
    targetId: string,
    targetType: EntityType,
  ) {
    const blockerTypeValue: BlockerType =
      blockerType === EntityType.USER ? BlockerType.USER : BlockerType.COMPANY;

    const targetTypeValue: TargetType =
      targetType === EntityType.USER ? TargetType.USER : TargetType.COMPANY;

    return prisma.block.create({
      data: {
        blockerId,
        blockerType: blockerTypeValue,
        targetId,
        targetType: targetTypeValue,
      },
    });
  }
  async getUserFingerPrint(userId: string) {
    return prisma.userVerification.findFirst({
      where: { userId, revoked: false, status: UserVerificationStatus.VERIFIED },
      select: { pubKeyFingerprint: true },
    });
  }
  // addUserVerification(
  //   userId: string,
  //   args: {
  //     salt: string;
  //     hash: string;
  //     pubKeyFingerPrint: string;
  //     hmacLookup: string;
  //   }
  // ) {
  //   return prisma.userVerification.upsert({
  //     where: { userId },
  //     update: {
  //       cnicSalt: args.salt,
  //       cnicHash: args.hash,
  //       pubKeyFingerprint: args.pubKeyFingerPrint,
  //       status: true,
  //       hmacLookup: args.hmacLookup,
  //     },
  //     create: {
  //       userId,
  //       cnicSalt: args.salt,
  //       cnicHash: args.hash,
  //       status: true,
  //       pubKeyFingerprint: args.pubKeyFingerPrint,
  //       hmacLookup: args.hmacLookup,
  //     },
  //   });
  // }
  async findUserByHmacLookup(hmacLookup: string) {
    return prisma.userVerification.findFirst({
      where: { hmacLookup },
    });
  }
  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }
  async ifUserVerified(receiverId: string) {
    const user = await prisma.user.findUnique({
      where: { id: receiverId },
      include: { userVerification: { where: { status: UserVerificationStatus.VERIFIED } } },
    });
    return user;
  }
  async findByUsername(username: string, userId: string) {
    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        _count: {
          select: {
            followers: true,
            following: true,
          },
        },
        followers: {
          where: {
            followerUserId: userId,
          },
          select: {
            id: true,
          },
        },
      },
    });
    return {
      ...user,
      followers: user?._count?.followers,
      following: user?._count?.following,
      isFollowing: user?.followers?.length || 0 > 0 ? true : false,
    };
  }
  async findAll() {
    return prisma.user.findMany();
  }
  async findUsersByUsernames(usernames: string[]) {
    return prisma.user.findMany({
      where: {
        username: { in: usernames },
      },
      select: { id: true, username: true },
    });
  }

  async findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  }
  async update(
    id: string,
    data: Partial<{
      name: string;
      bio: string;
      location: string;
      website: string;
      profileImage: string | null;
      coverImage: string | null;
      visibility: ProfileVisibility;
    }>,
  ) {
    return prisma.user.update({
      where: { id },
      data,
    });
  }
  async findUserByUsername(username: string) {
    return prisma.user.findFirst({
      where: {
        username: {
          equals: username,
          mode: "insensitive",
        },
      },
    });
  }
}
