import { NotificationChannel, UserVerificationStatus } from "@prisma/client";
import { EntityType } from "../../common/enums/entity-type.enum";
import { pubsub } from "../../common/pubsub";
import { NEW_NOTIFICATION } from "./notification.constants";
import { NotificationService } from "./notification.service";

const notificationService = new NotificationService();
export const notificationResolvers = {
  Query: {

    notificationsCount: async (_: any, __: any, { user }: any) => {
      return await notificationService.notificationCount(user.id);
    },
    getNotifications: async (
      _: any,
      { query = null, type, cursor, limit }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await notificationService.getNotifications(
        entityId,
        entityType,
        query,
        type,
        cursor,
        limit
      );
    },
    notificationSettings: async (_: any, __: any, { user, session }: any) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await notificationService.getNotificationSettings(
        entityId,
        entityType
      );
    },
  },
  Mutation: {
    markNotificationsAsSeen: async (
      _: any,
      __: any,
      { user }: any
    ) => {
      const scope = user.scope || NotificationChannel.APP;
      return await notificationService.markNotificationsAsSeen(user.id, scope);
    },
    
    markNotificationAsRead: async (
      _: any,
      { notificationId }: any,
      { user }: any
    ) => {
      return await notificationService.markNotificationAsRead(
        user.id,
        notificationId,
        user.scope,
      );
    },
    updateNotificationSetting: async (
      _: any,
      { notificationTypeId }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await notificationService.updateNotificationSetting(
        entityId,
        entityType,
        notificationTypeId
      );
    },
    deleteNotifications: async (
      _: any,
      { notificationIds }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      return await notificationService.deleteNotifications(
        entityId,
        notificationIds
      );
    },
    deleteNotification: async (
      _: any,
      { notificationId }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      return await notificationService.deleteNotification(
        entityId,
        notificationId
      );
    },
  },
  Subscription: {
    newNotification: {
      subscribe: async (_: any, args: { userId: string }) => {
        if (!args.userId) {
          throw new Error("userId is required for newNotification subscription");
        }
        const channelName = `${NEW_NOTIFICATION}_${args.userId}`;
        console.log(
          `🟢 Subscription connected | userId: ${args.userId} | channel: ${channelName}`
        );
        return pubsub.asyncIterator(channelName);
      }, 
      resolve: (payload: any) => {
        console.log("📩 Notification received by subscriber:", payload);
    
        if (!payload || !payload.newNotification) {
          return { count: 0 };
        }
    
        return payload.newNotification;
      },
    },
  },
  ActivityActor: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
  ActivityCompany: {
    verifiedBadge: async (parent: any, _: any) => {
      return parent.verified ? true : false;
    },
  },
};
