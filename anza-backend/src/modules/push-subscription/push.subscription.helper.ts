import { PushSubscriptionEntityType } from "../../common/enums/entity-type.enum";
import { PushSubscriptionService } from "./push.subscription.service";
import webpush, { PushSubscription } from "web-push";

const pushSubscriptionService = new PushSubscriptionService();

export async function sendPushNotification(
  entityId: string, 
  entityType: PushSubscriptionEntityType, 
  title: string,
   message: string,
    extras: any
  ) {
  const pushSubscription = await pushSubscriptionService.getEntityPushSubscriptions(entityId, entityType);
  if (!pushSubscription || pushSubscription.length === 0) {
    return false
  }
  for (const sub of pushSubscription) {
    console.log('Push notification sending to', pushSubscription);
    try {
      const payload = webPushPayload(title, message, extras);
      const subscription = sub.subscription as unknown as PushSubscription;
      setWebpushVapidKeys();
      const response = await webpush.sendNotification(subscription, JSON.stringify(payload));
      console.log('Push notification sent successfully', response);
      return true;
    } catch (error) {
      console.log("Invalid subscription data", error instanceof Error ? error.message : 'Unknown error');
      return false
    }
  }
}

export async function sendNotificationToTrustedDevices(
  deviceIds: string[],
  extras: {
    location: string;
    device: string;
    loginTime: string;
    trustToken?: string;
  },

) {
  console.log(extras)

  const pushSubscriptions = await pushSubscriptionService.getEntitySubscriptionByDeviceId(deviceIds);
  if (pushSubscriptions.length === 0) {
    return false
  }
  for (const sub of pushSubscriptions) {
    try {
      const title = 'New login detected';
      const body = `New login from ${extras?.device || 'Unknown device'} at (${extras?.location || 'Unknown location'}). Tap to review.`

      const payload = webPushPayload(title, body, extras);
      const subscription = sub.subscription as unknown as PushSubscription;
      setWebpushVapidKeys();
      const response = await webpush.sendNotification(subscription, JSON.stringify(payload));
      console.log('Push notification sent successfully', response);
      return true;
    } catch (error) {
      console.log("Invalid subscription data for device id", deviceIds, error instanceof Error ? error.message : 'Unknown error');
      return false
    }
  }
}

export function setWebpushVapidKeys() {
  webpush.setVapidDetails(
    `mailto:info@myanza.com`,
    process.env.WEB_PUSH_PUBLIC_KEY as string,
    process.env.WEB_PUSH_PRIVATE_KEY as string,
  );
}
export function webPushPayload(title: string, body: string, extras: any) {
  // Use environment variable for base URL, fallback to default
  const baseUrl = process.env.BACKEND_URL || "https://myanza.com";
  const iconUrl = `${baseUrl}/assets/192.png`;
  const badgeUrl = `${baseUrl}/assets/72.png`;


  return {
    title,
    body,
    data: extras,
    icon: iconUrl,
    badge: badgeUrl,
    vibrate: [100, 50, 100],
    actions: [
      {
        action: "open_app",
        title: "Open App",
      }
    ]
  }
}

export function formatPushNotification(type: any, entityType: any, entityName: string) {
  let message = "New Notification from My Anza";
  if (type === "COMMENT" && entityType === "POST") {
    message = `${entityName} commented on your post.`;
  }
  if (type == 'POST_CREATED' && entityType === "POST") {
    message = `${entityName} published a new post.`;
  }
  if (type == 'LIKE' && entityType === "POST") {
    message = `${entityName} applauded your post.`;
  }
  if (type == 'ENTITY_FOLLOWED' && entityType === "USER") {
    message = `${entityName} started following you.`;
  }
  if (type == 'POST_MENTIONED' && entityType === "POST") {
    message = `${entityName} mentioned you in a post.`;
  }
  if (type == 'COMMENT_REPLY' && entityType === "COMMENT") {
    message = `${entityName} left a reply on your comment.`;
  }
  if (type == 'COMMENT_MENTIONED' && entityType === "COMMENT") {
    message = `${entityName} mentioned you in a comment.`;
  }
  if (type == 'CHAT_MESSAGE_CREATED' && entityType === "CHAT") {
    message = `${entityName} sent you a message.`;
  }
  return message;
}