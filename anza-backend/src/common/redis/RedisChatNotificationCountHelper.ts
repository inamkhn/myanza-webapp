import { redisClient, pubsub } from "../pubsub";
import { TOTAL_CHAT_UNREAD_COUNT } from "../../modules/chat/chat.constants";

export class RedisChatNotificationCountHelper {
  static getKey(userId: string) {
    return `user-chat:${userId}:unreadChats`;
  }
  static async markChatUnread(userId: string, chatId: string) {
    const key = this.getKey(userId);
    await redisClient.sadd(key, chatId);
    const totalUnreadChats = await redisClient.scard(key);
    pubsub.publish(TOTAL_CHAT_UNREAD_COUNT, {
      totalChatsUnreadCount: {
        userId,
        count: totalUnreadChats,
      },
    });
    return totalUnreadChats;
  }
    
  static async markChatRead(userId: string, chatId: string) {
    const key = this.getKey(userId);
    await redisClient.srem(key, chatId);
    const totalUnreadChats = (await redisClient.scard(key)) || 0;
    pubsub.publish(TOTAL_CHAT_UNREAD_COUNT, {
      totalChatsUnreadCount: {
        userId,
        count: totalUnreadChats,
      },
    });
    return totalUnreadChats;
  }

  static async getUnreadChats(userId: string) {
    const key = this.getKey(userId);
    return await redisClient.scard(key);
  }

  static async resetAll(userId: string) {
    const key = this.getKey(userId);
    await redisClient.del(key);
  }
}
