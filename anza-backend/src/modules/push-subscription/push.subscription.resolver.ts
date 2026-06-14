import { PushSubscriptionEntityType } from "../../common/enums/entity-type.enum";
import { PushSubscriptionService } from "./push.subscription.service";


const pushSubscriptionService = new PushSubscriptionService();
export const pushSubscriptionResolvers = {
  Query: {
    getEntityPushSubscription: async (_: any, __: any, { user, req }: any) => {
      const deviceId = req.cookies['_host-did'];
      const entityId = req.session?.activeProfile === "COMPANY" && req.session?.activeCompanyId ? req.session?.activeCompanyId : user?.id;
      const entityType = req.session?.activeProfile === "COMPANY" ? PushSubscriptionEntityType.COMPANY : PushSubscriptionEntityType.USER;
      return await pushSubscriptionService.getEntityPushSubscription(entityId, entityType, deviceId);
    },
  },
  Mutation: {
    subscribePushNotification: async (_: any, { subscription }: any, { user, req }: any) => {
        const deviceId = req.cookies['_host-did'];
        const entityId = req.session?.activeProfile === "COMPANY" && req.session?.activeCompanyId ? req.session?.activeCompanyId : user?.id;
        const entityType = req.session?.activeProfile === "COMPANY" ? PushSubscriptionEntityType.COMPANY : PushSubscriptionEntityType.USER;
       await pushSubscriptionService.subscribePushNotification(entityId, entityType, subscription, deviceId);
      //  await sendPushNotification(entityId, entityType, 'Test Notification', { entityId, entityType });
       return true;
    },
    unsubscribePushNotification: async (_: any, __: any, { user, req }: any) => {
      const deviceId = req.cookies['_host-did'];
      const entityId = req.session?.activeProfile === "COMPANY" && req.session?.activeCompanyId ? req.session?.activeCompanyId : user?.id;
      const entityType = req.session?.activeProfile === "COMPANY" ? PushSubscriptionEntityType.COMPANY : PushSubscriptionEntityType.USER;
      await pushSubscriptionService.unsubscribePushNotification(entityId, entityType, deviceId);
      return true;
    },
  },
};