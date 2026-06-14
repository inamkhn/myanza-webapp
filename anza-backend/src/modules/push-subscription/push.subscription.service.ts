import { PushSubscriptionEntityType } from "../../common/enums/entity-type.enum";
import { PushSubscriptionRepository } from "./push.subscription.repository";

export class PushSubscriptionService {
  async unsubscribePushNotification(entityId: string, entityType: PushSubscriptionEntityType, deviceId: string) {
    return await this.pushSubscriptionRepository.unsubscribePushNotification(entityId, entityType, deviceId);
  }
  private pushSubscriptionRepository = new PushSubscriptionRepository();

  async subscribePushNotification(entityId: string, entityType: PushSubscriptionEntityType, subscription: any, deviceId: string) {
    let subscriptionData: JSON = subscription as JSON;
    try{
       subscriptionData = JSON.parse(subscription);
        await this.pushSubscriptionRepository.subscribePushNotification(entityId, entityType, subscriptionData, deviceId);
        return true
    }catch(error){
        console.log("Invalid subscription data", error instanceof Error ? error.message : 'Unknown error');
        return false
    }
  }
  async getEntityPushSubscription(entityId: string, entityType: PushSubscriptionEntityType, deviceId: string) {
    return await this.pushSubscriptionRepository.getEntityPushSubscription(entityId, entityType, deviceId);
  }
  async getEntityPushSubscriptions(entityId: string, entityType: PushSubscriptionEntityType) {
    return await this.pushSubscriptionRepository.getEntityPushSubscriptions(entityId, entityType);
  }
  async getEntitySubscriptionByDeviceId(deviceIds: string[]) {
    return await this.pushSubscriptionRepository.getEntitySubscriptionByDeviceId(deviceIds);
  }
}