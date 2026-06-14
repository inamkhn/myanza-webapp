import { ActorType, EntityStatus, NotificationChannel, RecipientType } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";
import { resetEntityAlreadyNotifiedForChatMessage } from "../chat/chat.helper";

export class NotificationRepository {
  async getUserSettings(entityId: string, entityType: any) {
    const settings = await prisma.notificationSetting.findMany({
      where: { entityId, entityType, enabled: true },
      select: {
        enabled: true,
        notificationType: {
          select: { key: true },
        },
      },
    });
    return settings
  }
  async notificationPreview(id: any, entityType: RecipientType, scope: any) {
    return await prisma.notification.findMany({
      where: { recipientId: id, recipientType: entityType, channel: scope, read: false },
      select: {
        id: true,
        createdAt: true,
        activity: {
          select: {
            id: true,
            type: true,
            entityType: true,
            createdAt: true,
            actorUser: {
              select: {
                id: true,
                name: true,
                username: true,
                profileImage: true,
              },
            },
            actorCompany: {
              select: {
                id: true,
                name: true,
                displayName: true,
                logo: true,
                verified: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
  }

  async deleteNotifications(entityId: string, notificationIds: string[]) {
    return await prisma.notification.deleteMany({
      where: { id: { in: notificationIds }, recipientId: entityId },
    });
  }

  async deleteNotification(notificationId: string) {
    await prisma.notification.delete({
      where: { id: notificationId },
    });
    return true
  }

  async markNotificationsAsSeen(userId: string, scope: NotificationChannel) {
    await prisma.notification.updateMany({
      where: { recipientId: userId, seen: false, channel: scope },
      data: { seen: true},
    });
    await resetEntityAlreadyNotifiedForChatMessage(userId);
    return { count: 0 };
  }

  async updateNotificationSetting(
    entityId: string,
    entityType: any,
    notificationTypeId: string
  ) {
    const existing = await prisma.notificationSetting.findUnique({
      where: {
        entityId_entityType_notificationTypeId: {
          entityId,
          entityType,
          notificationTypeId,
        },
      },
    });
    if (existing) {
      return prisma.notificationSetting.update({
        where: { id: existing.id },
        data: { enabled: !existing.enabled },
      });
    } else {
      return prisma.notificationSetting.create({
        data: {
          entityId,
          entityType,
          notificationTypeId,
          enabled: true,
        },
      });
    }
  }
  async getNotificationSetting(notificationTypeId: string) {
    return prisma.notificationType.findUnique({
      where: {
        id: notificationTypeId,
      },
      include: {
        parent: true, // Include parent to check hierarchy
      },
    });
  }

  async getNotificationSettingForEntity(
    entityId: string,
    entityType: any,
    notificationTypeId: string
  ) {
    return prisma.notificationSetting.findUnique({
      where: {
        entityId_entityType_notificationTypeId: {
          entityId,
          entityType,
          notificationTypeId,
        },
      },
    });
  }
  async getNotificationSettings(entityId: string, entityType: any) {
    const notificationTypesWithSettings =
      await prisma.notificationType.findMany({
        include: {
          settings: {
            where: { entityId, entityType },
            select: { enabled: true, entityId: true, entityType: true },
          },
          parent: {
            select: {
              id: true,
              key: true,
            },
          },
        },
        orderBy: {
          priorityLevel: 'desc',
        },
      });
  
    return notificationTypesWithSettings;
  }
  async updateInvitationStatus(
    userId: string,
    companyId: string,
    status: "ACCEPTED" | "REJECTED"
  ) {
    // return prisma.activity.updateMany({
    //   where: {
    //     companyId,
    //     entityType: "COMPANY",
    //     notifications: {
    //       some: {
    //         recipientId: userId,
    //       },
    //     },
    //   },
    //   data: { invitationStatus: status },
    // });
  }
  async getNotifications(
    entityId: string,
    entityType: any,
    query: string,
    type: string,
    cursor: string,
    limit: number,
    scope: NotificationChannel,
  ) {
    const activeActorFilter = {
      OR: [
        {
          actorUser: {
            is: {
              status: EntityStatus.ACTIVE,
            },
          },
        },
        {
          actorCompany: {
            is: {
              verified: true,
            },
          },
        },
        {
          actorType: ActorType.SYSTEM,
        },
        {
          AND: [
            { actorUserId: null },
            { actorCompanyId: null },
          ],
        },
      ],
    };

    const activityWhere: any = {
      ...activeActorFilter,
    }
    if (type === 'MENTION') {
      activityWhere.OR = [
        { type: 'POST_MENTIONED' },
        { type: 'COMMENT_MENTIONED' },
      ];
    }
    const where: any = {
      channel: scope,
      recipientId: entityId,
      recipientType: entityType,
      ...(Object.keys(activityWhere).length > 0 && {
        activity: activityWhere,
      }),
    };
    if (type === 'SILENT') {
      where.suppressed = true;
    }else{
      where.suppressed = false;
    }
    if (query) {
      where.OR = [
        {
          activity: {
            metadata: {
              path: ['snippet'],
              string_contains: query,
              mode: 'insensitive',
            }
          }
        },
        { activity: { actorUser: { name: { contains: query, mode: 'insensitive' } } } },
        { activity: { actorUser: { username: { contains: query, mode: 'insensitive' } } } },
        { activity: { actorCompany: { name: { contains: query, mode: 'insensitive' } } } },
        { activity: { actorCompany: { displayName: { contains: query, mode: 'insensitive' } } } },
        // Include system notifications in search if metadata contains the query
        {
          activity: {
            AND: [
              {
                OR: [
                  { actorType: ActorType.SYSTEM },
                  {
                    AND: [
                      { actorUserId: null },
                      { actorCompanyId: null },
                    ],
                  },
                ],
              },
              {
                metadata: {
                  path: ['title'],
                  string_contains: query,
                  mode: 'insensitive',
                },
              },
            ],
          },
        },
        {
          activity: {
            AND: [
              {
                OR: [
                  { actorType: ActorType.SYSTEM },
                  {
                    AND: [
                      { actorUserId: null },
                      { actorCompanyId: null },
                    ],
                  },
                ],
              },
              {
                metadata: {
                  path: ['message'],
                  string_contains: query,
                  mode: 'insensitive',
                },
              },
            ],
          },
        },
      ];
    }
    const [notifications,totalCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit + 1,
        skip: cursor ? 1 : 0,
        cursor: cursor ? { id: cursor } : undefined,
        include: {
          activity: {
            include: {
               actorUser: true,
               actorCompany: true,
            },
          },
        },
      }),
      prisma.notification.count({
        where: { recipientId: entityId, recipientType: entityType },
      }),
    ]);

    const hasMore = notifications.length > limit;
    const slicedNotifications = notifications.slice(0, limit);
    const nextCursor = hasMore
      ? slicedNotifications[slicedNotifications.length - 1].id
      : null;
    return {
      items: slicedNotifications,
      nextCursor,
      hasMore,
      totalCount,
    };
  }
  async createNotification({
    activityId,
    recipientId,
    recipientType,
    channel,
    suppressed,
  }: {
    activityId: string;
    recipientId: string;
    recipientType: RecipientType;
    channel: NotificationChannel;
    suppressed: boolean;
  }) {
    return prisma.notification.create({
      data: { activityId, recipientId, recipientType, channel, suppressed },
    });
  }
  async findNotificationById(notificationId: string) {
    return prisma.notification.findUnique({
      where: { id: notificationId },
    });
  }
  async markNotificationAsRead(notificationId: string) {
    return prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
  }
  async notificationCount(userId: string, channel: NotificationChannel) {
    const count = await prisma.notification.count({
      where: { recipientId: userId, seen: false, channel: channel, suppressed: false },
    });
    return { count };
  }
}
