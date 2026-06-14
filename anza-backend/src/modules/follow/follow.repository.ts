import { ID } from "graphql-ws";
import { prisma } from "../../prisma";
import { getGuestSuggestions, getUserSuggestions } from "./follow.helper";
import { EntityStatus, EntityType, UserVerificationStatus } from "../../common/enums/entity-type.enum";



export class FollowRepository {
  async getEntityFollowings(entityId: string, entityType: EntityType) {
    return await prisma.follow.findMany({
      where: { ...(entityType === EntityType.USER ? { followerUserId: entityId } : { followerCompanyId: entityId }) },
      include: {
        followingUser: {
          select: { 
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true,
          },
        },
        followingCompany: {
          select: {
            id: true,
            name: true,
            logo: true,
            verified: true,
            description: true,
          },
        },
      },
    });
  }
  async deleteFollowByEntity(blockerId: string, blockerType: EntityType, targetId: string, targetType: EntityType) {
    return await prisma.follow.deleteMany({
      where: {
        OR: [
          {
            ...(blockerType === EntityType.USER
              ? { followerUserId: blockerId }
              : { followerCompanyId: blockerId }),
            ...(targetType === EntityType.USER
              ? { followingUserId: targetId }
              : { followingCompanyId: targetId }),
          },
          {
            ...(blockerType === EntityType.USER
              ? { followingUserId: blockerId }
              : { followingCompanyId: blockerId }),
            ...(targetType === EntityType.USER
              ? { followerUserId: targetId }
              : { followerCompanyId: targetId }),
          },
        ],
      },
    });
  }
  async isFollowing(actorId: string | null, actorType: EntityType, followingIds: string[]) {
    return await prisma.follow.findMany({
      where: {
        ...(actorType === EntityType.USER ? { followerUserId: actorId } : { followerCompanyId: actorId }),
        followingUserId: { in: followingIds },
      },
    });
  }

  async getFollowedIdsByActor(
    actorId: string | null,
    actorType: EntityType,
    userIds: string[],
    companyIds: string[]
  ): Promise<{ followedUserIds: string[]; followedCompanyIds: string[] }> {
    if (!actorId || (actorType !== EntityType.USER && actorType !== EntityType.COMPANY)) {
      return { followedUserIds: [], followedCompanyIds: [] };
    }
    const followerWhere =
      actorType === EntityType.USER
        ? { followerUserId: actorId }
        : { followerCompanyId: actorId };

    const [userFollows, companyFollows] = await Promise.all([
      userIds.length > 0
        ? prisma.follow.findMany({
            where: {
              ...followerWhere,
              followingUserId: { in: userIds },
            },
            select: { followingUserId: true },
          })
        : [],
      companyIds.length > 0
        ? prisma.follow.findMany({
            where: {
              ...followerWhere,
              followingCompanyId: { in: companyIds },
            },
            select: { followingCompanyId: true },
          })
        : [],
    ]);

    return {
      followedUserIds: userFollows.map((f) => f.followingUserId!).filter(Boolean),
      followedCompanyIds: companyFollows.map((f) => f.followingCompanyId!).filter(Boolean),
    };
  }

  async entityFollowers(
    entityId: string,
    entityType: EntityType,
    cursor: string | null,
    limit: number,
    verified: boolean | undefined,
    viewerId: string,
    viewerType: EntityType
  ) {
    return await prisma.follow.findMany({
      where: {
        ...(entityType === EntityType.USER ? { followingUser: { id: entityId } } : { followingCompany: { id: entityId } }),
        AND:[
          {
            OR:[
              { followerUser: { status: EntityStatus.ACTIVE } },
              { followerCompany: {is: {verified: true} } },
            ]
          }
        ],
        ...(verified
          ? {
              OR: [
                { followerUser: { is: { userVerification: { some: { status: UserVerificationStatus.VERIFIED } } } } },
                { followerCompany: { is: { verified: true } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      skip: cursor ? 1 : 0,
      include: {
        followerUser: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true,
            followers: {
              where: {
                ...(viewerType === EntityType.USER
                  ? { followerUserId: viewerId }
                  : { followerCompanyId: viewerId }),
              },
              select: { id: true },
              take: 1,
            },
          },
        },
        followerCompany: {
          select: {
            id: true,
            name: true,
            logo: true,
            verified: true,
            description: true,
            followers: {
              where: {
                ...(viewerType === EntityType.USER
                  ? { followerUserId: viewerId }
                  : { followerCompanyId: viewerId }),
              },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });
  }
  async entityFollowings(
    entityId: string,
    entityType: EntityType,
    cursor: string | null,
    limit: number,
    viewerId: string,
    viewerType: EntityType
  ) {
    console.log(entityId)
    return await prisma.follow.findMany({
      where: {
        ...(entityType === EntityType.USER ? { followerUserId: entityId } : { followerCompanyId: entityId }),
        AND:[
          {
            OR:[
              { followingUser: { status: EntityStatus.ACTIVE } },
              { followingCompany: {is: {verified: true} } },
            ]
          }
        ],
      },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      skip: cursor ? 1 : 0,
      include: {
        followingUser: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true,
            followers: {
              where: {
                ...(viewerType === EntityType.USER
                  ? { followerUserId: viewerId }
                  : { followerCompanyId: viewerId }),
              },
              select: { id: true },
              take: 1,
            },
          },
        },
        followingCompany: {
          select: {
            id: true,
            name: true,
            logo: true,
            verified: true,
            description: true,
            followers: {
              where: {
                ...(viewerType === EntityType.USER
                  ? { followerUserId: viewerId }
                  : { followerCompanyId: viewerId }),
              },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });
  }
  async findEntityById(targetId: string, targetType: EntityType) {
    if (targetType === EntityType.USER) {
      return await prisma.user.findUnique({ where: { id: targetId } });
    }
    if (targetType === EntityType.COMPANY) {
      return await prisma.company.findUnique({ where: { id: targetId } });
    }
    return null;
  }
  async followings(userId: string, cursor: string | null, limit: number) {
    const followings = await prisma.follow.findMany({
      where: { followerUserId: userId },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      skip: cursor ? 1 : 0,
      include: {
        followingUser: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true,
            followers: {
              where: {
                followerUserId: userId,
              },
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    let nextCursor: ID | null = null;

    if (followings.length > limit) {
      nextCursor = followings[limit].id;
      followings.pop();
    }
    const result = followings.map((f) => ({
      id: f?.followingUser?.id,
      username: f?.followingUser?.username,
      name: f?.followingUser?.name,
      profileImage: f?.followingUser?.profileImage,
      verified: f?.followingUser?.verified,
      bio: f?.followingUser?.bio,
      isFollowing: (f.followingUser?.followers?.length || 0) > 0 ? true : false,
    }));
    return {
      edge: result,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }
  async followers(userId: string, cursor: ID | null, limit: number) {
    const followers = await prisma.follow.findMany({
      where: { followingUserId: userId },
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      orderBy: { createdAt: "desc" },
      include: {
        followerUser: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
            bio: true,
            followers: {
              where: {
                followerUserId: userId,
              },
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    let nextCursor: ID | null = null;

    if (followers.length > limit) {
      nextCursor = followers[limit].id;
      followers.pop();
    }
    const result = followers.map((f) => ({
      id: f?.followerUser?.id,
      username: f?.followerUser?.username,
      name: f?.followerUser?.name,
      profileImage: f?.followerUser?.profileImage,
      verified: f?.followerUser?.verified,
      bio: f?.followerUser?.bio,
      isFollowing: (f.followerUser?.followers?.length || 0) > 0 ? true : false,
    }));
    return {
      edge: result,
      nextCursor,
      hasMore: !!nextCursor,
    };
  }

  async countFollowing(followerId: string, followerType: EntityType) {
    return prisma.follow.count({
      where: {
        ...(followerType === EntityType.USER
          ? { followerUserId: followerId }
          : { followerCompanyId: followerId }),
      },
    });
  }
  async countFollowers(targetId: string, targetType: EntityType) {
    return prisma.follow.count({
      where: {
        ...(targetType === EntityType.USER
          ? { followingUserId: targetId }
          : { followingCompanyId: targetId }),
      },
    });
  }
  async getFollowers(actorId: string) {
    return await prisma.follow.findMany({
      where: { followingUserId: actorId },
      include: {
        followingUser: true,
      },
    });
  }
  async followSuggestions(userId: string | null, limit: number) {
    try {
      const maxLimit = Math.min(limit || 10, 50);
      if (!userId) {
        const result = await getGuestSuggestions(maxLimit, null);
        return result;
      }
      const followCount = await prisma.follow.count({
        where: {
          OR: [{ followerUserId: userId }, { followingUserId: userId }],
        },
      });
      if (followCount === 0) {
        // Exclude current user from guest suggestions
        const result = await getGuestSuggestions(maxLimit, userId);
        return result;
      } else {
        const result = await getUserSuggestions(userId, maxLimit);
        return result;
      }
    } catch (error) {
      console.error("❌ Error fetching follow suggestions:", error);
      throw new Error("Unable to fetch follow suggestions at this time.");
    }
  }

  async createFollow(
    followerId: string,
    followerType: EntityType,
    targetId: string,
    targetType: EntityType
  ) {
    return await prisma.follow.create({
      data: {
        followerUserId: followerType === EntityType.USER ? followerId : null,
        followerCompanyId:
          followerType === EntityType.COMPANY ? followerId : null,
        followingUserId: targetType === EntityType.USER ? targetId : null,
        followingCompanyId: targetType === EntityType.COMPANY ? targetId : null,
      },
    });
  }
  async deleteFollow(id: string) {
    await prisma.follow.delete({
      where: { id: id },
    });
  }
  async findFollow(
    followerId: string,
    followerType: EntityType,
    targetId: string,
    targetType: EntityType
  ) {
    const where: any = {};

    if (followerType === EntityType.USER) {
      where.followerUserId = followerId;
      where.followerCompanyId = null;
    } else {
      where.followerCompanyId = followerId;
      where.followerUserId = null;
    }

    if (targetType === EntityType.USER) {
      where.followingUserId = targetId;
      where.followingCompanyId = null;
    } else {
      where.followingCompanyId = targetId;
      where.followingUserId = null;
    }

    return prisma.follow.findFirst({ where });
  }
  async me(id: string) {
    return prisma.user.findUnique({ where: { id } });
  }
}
