import { pubsub, redisClient } from "../../common/pubsub";
import { prisma } from "../../prisma";
import { CHAT_ACTIVE_KEY } from "../../sockets/presence.socket";
import { MESSAGE_DELIVERED, MESSAGE_READ } from "./chat.constants";


export async function isUserOnline(userId: string) {
    const onlineUsers = await redisClient.scard(`user_sockets:${userId}`);
    return onlineUsers > 0;
}
export async function ifEntityAlreadyNotifiedForChatMessage(receiverId: string, chatId: string) {
    const key = `entity_notified:${receiverId}:${chatId}`;
    const result = await redisClient.get(key);
    return result === "true";
  }
export async function markEntityAlreadyNotifiedForChatMessage(receiverId: string, chatId: string) {
    const key = `entity_notified:${receiverId}:${chatId}`;
    const indexKey = `entity_notified_index:${receiverId}`;
  
    const result = await redisClient.set(key, "true", "EX", 300, "NX");
  
    if (result === "OK") {
      await redisClient.sadd(indexKey, chatId);
      await redisClient.expire(indexKey, 300); 
    }
  
    return result === "OK";
  }

  export async function resetEntityAlreadyNotifiedForChatMessage(receiverId: string) {
    const indexKey = `entity_notified_index:${receiverId}`;
  
    const chatIds = await redisClient.smembers(indexKey);
  
    if (chatIds.length > 0) {
      const keys = chatIds.map(
        (chatId) => `entity_notified:${receiverId}:${chatId}`
      );
      await redisClient.del(keys);
    }
      await redisClient.del(indexKey);
  }
export async function isUserActiveInChat(userId: string, chatId: string) {
    const chatActiveUsers = await redisClient.hgetall(CHAT_ACTIVE_KEY);
    return chatActiveUsers[userId] === chatId;
}
export async function handlePendingDeliveries(userId: string) {
    const undeliveredMessages = await prisma.message.findMany({
        where: {
            chat: {
                members: {
                    some: { userId }
                }
            },
            senderId: { not: userId },
            deliveredTo: {
                none: { userId }
            }
        }
    });

    await prisma.messageDelivery.createMany({
        data: undeliveredMessages.map(m => ({
            messageId: m.id,
            userId
        })),
        skipDuplicates: true
    });

    const deliveriesByChatAndSender = new Map<string, { chatId: string; userId: string; messageIds: string[] }>();
    for (const m of undeliveredMessages) {
        const key = `${m.chatId}:${m.senderId}`;
        const existing = deliveriesByChatAndSender.get(key);
        if (existing) {
            existing.messageIds.push(m.id);
        } else {
            deliveriesByChatAndSender.set(key, {
                chatId: m.chatId,
                userId: m.senderId,
                messageIds: [m.id],
            });
        }
    }

    for (const { chatId, userId: senderId, messageIds } of deliveriesByChatAndSender.values()) {
        pubsub.publish(MESSAGE_DELIVERED, {
            messageDelivered: {
                messageIds,
                chatId,
                userId: senderId,
            },
        });
    }
}

export async function handlePendingReads(userId: string) {
    const unreadMessages = await prisma.message.findMany({
        where: {
            chat: {
                members: {
                    some: { userId }
                }
            },  
            senderId: { not: userId },
            readBy: {
                none: { userId }
            }
        }
    });
    await prisma.messageRead.createMany({
        data: unreadMessages.map(m => ({
            messageId: m.id,
            userId
        })),
        skipDuplicates: true
    });

    const readsByChatAndSender = new Map<string, { chatId: string; userId: string; messageIds: string[] }>();

    for (const m of unreadMessages) {
        const key = `${m.chatId}:${m.senderId}`;
        const existing = readsByChatAndSender.get(key);
        if (existing) {
            existing.messageIds.push(m.id);
        } else {
            readsByChatAndSender.set(key, {
                chatId: m.chatId,
                userId: m.senderId,
                messageIds: [m.id],
            });
        }
    }

    for (const { chatId, userId: senderId, messageIds } of readsByChatAndSender.values()) {
        pubsub.publish(MESSAGE_READ, {
            messageRead: {
                messageIds,
                chatId,
                userId: senderId,
            },
        });
    }

}

export function compressWaveform(waveform: number[]) {
    return waveform.map(v => Math.round(v * 100))
  }

  export function encodeWaveform(compressedWaveForm: number[]) {
    const csv = compressedWaveForm.join(',')
    return Buffer.from(csv).toString('base64')
  }