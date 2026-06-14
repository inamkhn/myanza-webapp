import { PushSubscriptionEntityType } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";

export class PushSubscriptionRepository {
  async unsubscribePushNotification(entityId: string, entityType: PushSubscriptionEntityType, deviceId: string) {
    return await prisma.entityPushSubscription.update({
      where: {
        entityId_entityType_deviceId: {
          entityId,
          entityType,
          deviceId,
        },
      },
      data: {
        status: false,
      },
    });
  }
  async getEntityPushSubscriptions(entityId: string, entityType: PushSubscriptionEntityType) {
    return await prisma.entityPushSubscription.findMany({
      where: {
        entityId,
        entityType,
        status: true,
      },
      select: {
        subscription: true,
      },
    });
  }
  async getEntitySubscriptionByDeviceId(deviceIds: string[]) {
    return await prisma.entityPushSubscription.findMany({
      where: {
        deviceId: { in: deviceIds },
        status: true,
      },
    });
  }
  async getEntityPushSubscription(entityId: string, entityType: PushSubscriptionEntityType, deviceId: string) {
    return await prisma.entityPushSubscription.findFirst({
      where: {
        entityId,
        entityType,
        deviceId,
        status: true,
      },
    });
  }
  async subscribePushNotification(entityId: string, entityType: PushSubscriptionEntityType, jsonSubscriptionData: any, deviceId: string) {
    
    return await prisma.entityPushSubscription.upsert({
      where: {
        entityId_entityType_deviceId: {
          entityId,
          entityType,
          deviceId,
        },
      },
      update: {
        subscription: jsonSubscriptionData,
        status: true,
      },
      create: {
        entityId,
        entityType,
        subscription: jsonSubscriptionData,
        deviceId,
        status: true,
      },
    });
  }
}