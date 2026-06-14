import { GraphQLError } from "graphql";
import { NotificationRepository } from "./notification.repository";
import { pubsub } from "../../common/pubsub";
import { NEW_NOTIFICATION } from "./notification.constants";
import { NotificationChannel, RecipientType } from "../../common/enums/entity-type.enum";

export class NotificationService {

  async deleteNotifications(entityId: string, notificationIds: string[]) {
    if(notificationIds.length === 0) {
      throw new GraphQLError("Notification IDs are required", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const result = await this.notificationRepository.deleteNotifications(entityId, notificationIds);
    return {
      success: true,
      notificationIds: notificationIds,
      deletedCount: result.count,
    }
  }

 async deleteNotification(entityId: string, notificationId: string) {
    const notification = await this.notificationRepository.findNotificationById(
      notificationId
    );
    if (!notification)
      throw new GraphQLError("Notification not found", {
        extensions: { code: "NOT_FOUND" },
      });
    if (notification.recipientId !== entityId)
      throw new GraphQLError("You are not authorized to perform this action", {
        extensions: { code: "UNAUTHORIZED" },
      });
    await this.notificationRepository.deleteNotification(notificationId);
    return true
  }
  private notificationRepository = new NotificationRepository();

  private findNodeById(nodes: any[], id: string): any | null {
    for (const node of nodes) {
      if (node.id === id) {
        return node;
      }
      if (node.children && node.children.length > 0) {
        const found = this.findNodeById(node.children, id);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  async updateNotificationSetting(
    entityId: string,
    entityType: any,
    notificationTypeId: string
  ) {
    const notificationType =
      await this.notificationRepository.getNotificationSetting(
        notificationTypeId
      );
    if (!notificationType) {
      throw new GraphQLError("Notification type not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    if (notificationType.parentId) {
      const parentSetting = await this.notificationRepository.getNotificationSettingForEntity(
        entityId,
        entityType,
        notificationType.parentId
      );
      
      if (parentSetting?.enabled === true) {
        throw new GraphQLError(
          "Cannot update notification setting: parent notification is muted",
          {
            extensions: { code: "PARENT_MUTED" },
          }
        );
      }
    }

    const updatedNotificationSettings =
      await this.notificationRepository.updateNotificationSetting(
        entityId,
        entityType,
        notificationTypeId
      );

    const allSettings = await this.notificationRepository.getNotificationSettings(
      entityId,
      entityType
    );
    const tree = await this.buildNotificationTree(allSettings);
    
    const updatedNode = this.findNodeById(tree, notificationTypeId);

    return {
      success: true,
      notificationTypeId: notificationTypeId,
      enabled: updatedNotificationSettings.enabled,
      node: updatedNode,
    };
  }
  async getNotificationSettings(entityId: string, entityType: any) {
    const notificationSetting =
      await this.notificationRepository.getNotificationSettings(
        entityId,
        entityType
      );
    return await this.buildNotificationTree(notificationSetting);
  }
  private resolveNode(node: any, parentMuted: boolean = false, anyAncestorMuted: boolean = false): any {
    const selfMuted = node.settings && node.settings.length > 0 && node.settings[0]?.enabled === true;
    
    const effectiveMuted = anyAncestorMuted || parentMuted || selfMuted;
    
    const disabledByParent = anyAncestorMuted;
    
    const newAncestorMuted = anyAncestorMuted || selfMuted;
    const resolvedChildren = (node.children || []).map((child: any) =>
      this.resolveNode(child, selfMuted, newAncestorMuted)
    );
    
    const resolvedNode = {
      ...node,
      muted: selfMuted,
      effectiveMuted, 
      disabledByParent, 
      children: resolvedChildren, 
    };
    
    return resolvedNode;
  }

  async buildNotificationTree(types: any[]) {
    const map = new Map();
    const roots: any[] = [];
    
    // Create lookup map
    types.forEach(type => {
      map.set(type.id, { ...type, children: [] });
    });
  
    // Link parents and children
    types.forEach(type => {
      if (type.parentId) {
        map.get(type.parentId)?.children.push(map.get(type.id));
      } else {
        roots.push(map.get(type.id));
      }
    });
  
    return roots.map(root => this.resolveNode(root, false, false));
  }
  
  async notificationPreview(
    id: string,
    entityType: RecipientType,
    scope: NotificationChannel
  ) {
    return await this.notificationRepository.notificationPreview(id, entityType, scope);
  }

  async notificationCount(id: string, channel: NotificationChannel = NotificationChannel.APP) {
    return await this.notificationRepository.notificationCount(id, channel);
  }
  async getNotifications(
    entityId: string,
    entityType: any,
    query: string,
    type: string,
    cursor: string,
    limit: number,
    scope: NotificationChannel = NotificationChannel.APP,

  ) {
    return await this.notificationRepository.getNotifications(
      entityId,
      entityType,
      query,
      type,
      cursor,
      limit,
      scope,
    );
  }
  async markNotificationsAsSeen(userId: string, scope: NotificationChannel) {
    return await this.notificationRepository.markNotificationsAsSeen(userId, scope);
  }
  async markNotificationAsRead(userId: string, notificationId: string, scope: NotificationChannel) {
    const notification = await this.notificationRepository.findNotificationById(
      notificationId
    );
    if (!notification)
      throw new GraphQLError("Notification not found", {
        extensions: { code: "NOT_FOUND" },
      });
    if (notification.recipientId !== userId)
      throw new GraphQLError("You are not authorized to perform this action", {
        extensions: { code: "UNAUTHORIZED" },
      });

    await this.notificationRepository.markNotificationAsRead(notificationId);
    const notificationCount =
      await this.notificationRepository.notificationCount(userId, scope);

    await pubsub.publish(`${NEW_NOTIFICATION}_${userId}`, {
      newNotification: {
        count: notificationCount.count,
      },
    });
    return true;
  }
}
