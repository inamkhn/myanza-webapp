import { EntityType } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";
export class TopicRepository {
  async searchTopic(entityId: string, entityType: EntityType, query: string | null, cursor: string | null, limit: number) {
    const where: any = {};

    if (query && query.trim()) {
      where.name = {
        contains: query.trim(),
        mode: "insensitive",
      };
    }

    const cursorCondition = cursor ? { id: cursor } : undefined;

    const followerWhere: any = {};
    if (entityType === EntityType.USER) {
      followerWhere.userId = entityId;
      followerWhere.companyId = null;
    } else if (entityType === EntityType.COMPANY) {
      followerWhere.companyId = entityId;
      followerWhere.userId = null;
    }

    return await prisma.hashtag.findMany({
      where,
      orderBy: { name: "asc" },
      take: limit + 1,
      include: {
        hashtagFollowers: {
          where: entityType !== EntityType.GUEST ? followerWhere : undefined,
        },
        _count: {
          select: {
            hashtagFollowers: true,
          },
        },
      },
      ...(cursorCondition && {
        cursor: cursorCondition,
        skip: 1,
      }),
    });
  }
  async queryTopics(input: {
    userId: string | null;
    companyId: string | null;
    query: string;
  }) {
    const normalized = input.query.trim().toLowerCase();
    if (!normalized) return [];

    const followerWhereForInclude: any = {};
    if (input.userId) {
      followerWhereForInclude.userId = input.userId;
      followerWhereForInclude.companyId = null;
    } else if (input.companyId) {
      followerWhereForInclude.companyId = input.companyId;
      followerWhereForInclude.userId = null;
    }

    const topics =  await prisma.hashtag.findMany({
      where: {
        name: { contains: normalized, mode: "insensitive" },
      },
      orderBy: { name: "asc" },
      take: 5,
      include: {
        hashtagFollowers: {
          where: (input.userId || input.companyId) ? followerWhereForInclude : undefined,
        },
        _count: {
          select: {
            hashtagFollowers: true,
          },
        },
      },
    });
    return topics;
  }
  async followedTopics(
    entityId: string,
    entityType: EntityType,
    cursor: string,
    limit: number,
  ) {
    const viewerFollowWhere: any = {};
    if (entityType === EntityType.USER) {
      viewerFollowWhere.userId = entityId;
      viewerFollowWhere.companyId = null;
    } else if (entityType === EntityType.COMPANY) {
      viewerFollowWhere.companyId = entityId;
      viewerFollowWhere.userId = null;
    }

    return await prisma.hashtagFollower.findMany({
      where: {
        ...(entityType === EntityType.USER ? { userId: entityId } : { companyId: entityId }),
      },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      include: {
        hashtag: {
          select: {
            id: true,
            name: true,
            hashtagFollowers: {
              where: viewerFollowWhere,
              select: { id: true },
              take: 1,
            },
            _count: {
              select: { hashtagFollowers: true },
            },
          },
        },

      },
      
    });
  }
  async unfollowTopic(input: {
    entityId: string;
    entityType: EntityType;
    topicId: string;
  }) {
    const existing = await prisma.hashtagFollower.findFirst({
      where: {
        ...(input.entityType === EntityType.USER ? { userId: input.entityId } : { companyId: input.entityId }),
        hashtagId: input.topicId,
      },
    });

    if (!existing) return false;

    await prisma.hashtagFollower.delete({
      where: { id: existing.id },
    });
  }
  async followTopic(input: {
    entityId: string;
    entityType: EntityType;
    topicId: string;
  }) {
    await prisma.hashtagFollower.create({
      data: {
        ...(input.entityType === EntityType.USER ? { userId: input.entityId } : { companyId: input.entityId }),
        hashtagId: input.topicId,
      },
    });
  }
  async checkIfTopicFollowed(entityId: string, entityType: EntityType, topicId: string) {
    const existing = await prisma.hashtagFollower.findFirst({
      where: {
        hashtagId: topicId,
        ...(entityType === EntityType.USER ? { userId: entityId } : { companyId: entityId })
      },
    });

    return !!existing;
  }

  async findTopicByName(topic: string) {
    return prisma.hashtag.findUnique({ where: { name: topic } });
  }
  async calculateTopicFollowers(topicId: string) {
    const followers = await prisma.hashtagFollower.count({
      where: { hashtagId: topicId },
    });
    return followers;
  }
}
