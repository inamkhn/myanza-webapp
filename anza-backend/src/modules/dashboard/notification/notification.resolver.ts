import { EntityType, NotificationChannel, RecipientType } from "../../../common/enums/entity-type.enum";
import { NotificationService } from "../../notification/notification.service";

const notificationService = new NotificationService();
export const notificationResolvers = {
  Query: {
    notificationsCount: async (_: any, __: any, { user }: any) => {
      return await notificationService.notificationCount(user.id, NotificationChannel.DASHBOARD);
    },
    getNotifications: async (_: any, { query = null, type, cursor, limit }: any, { user }: any) => {
      return await notificationService.getNotifications(
        user.id,
        EntityType.USER,
        query,
        type,
        cursor,
        limit,
        user.scope, 
      );
    },
    notificationsPreview: async (_: any, __: any, { user }: any) => {
      const notifications = await notificationService.notificationPreview(
        user.id,
        RecipientType.USER,
        user.scope, 
      );
      return {
        items: notifications || [],
      };
    },    
  },
  Mutation: {
    markNotificationsAsSeen: async (_: any, __: any, { user }: any) => {
      const scope = user.scope || NotificationChannel.DASHBOARD;

      const result = await notificationService.markNotificationsAsSeen(user.id, scope);
      return result;
    },
    markNotificationAsRead: async (_: any, { notificationId }: any, { user }: any) => {
      const scope = user.scope || NotificationChannel.DASHBOARD;
      const result = await notificationService.markNotificationAsRead(user.id, notificationId, scope);
      return result;
    },
  },
};