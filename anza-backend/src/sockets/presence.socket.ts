import { Socket } from "socket.io";
import { pubsub, redisClient } from "../common/pubsub";
import { ChatActivePayload, JoinPayload } from "./socket.types";
import { handlePendingDeliveries, handlePendingReads } from "../modules/chat/chat.helper";
import { CHAT_TYPING } from "../modules/chat/chat.constants";

export const ONLINE_USERS_KEY = "online_users";
export const CHAT_ACTIVE_KEY = "chat_active_users";

export const registerPresenceHandlers = (socket: Socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);

  socket.on("join", async (data: JoinPayload) => {
    const { userId } = data;
    if (!userId) return;

    socket.data.userId = userId;

    await redisClient.sadd(ONLINE_USERS_KEY, userId);

    await redisClient.sadd(`user_sockets:${userId}`, socket.id);

    await handlePendingDeliveries(userId);
    
    console.log(`🟢 User online: ${userId}`);
  });
  

  socket.on("disconnect", async () => {
    const userId = socket.data.userId;
    if (!userId) return;

    await redisClient.srem(`user_sockets:${userId}`, socket.id);

    const remainingSockets = await redisClient.scard(`user_sockets:${userId}`);
    if (remainingSockets === 0) {
      await redisClient.srem(ONLINE_USERS_KEY, userId);
      console.log(`🔴 User offline: ${userId}`);
    }
  });

  socket.on("chat_active", async (data: ChatActivePayload) => {
    const userId = socket.data.userId;
    const { chatId } = data;

    if (!userId || !chatId) return;

    await redisClient.hset(CHAT_ACTIVE_KEY, userId, chatId);
    await handlePendingReads(userId);
    console.log(` User ${userId} active in chat ${chatId}`);
  });

  socket.on('chat_typing', async (data: { chatId: string, typing: boolean }) => {
    const userId = socket.data.userId;
    const { chatId, typing } = data;
    if (!userId || !chatId) return;
    const key = `typing:${chatId}`;
    const last = socket.data[key] as boolean | undefined;
    if (last !== typing) {
      socket.data[key] = typing;
      console.log(` User ${userId} ${typing ? 'typing' : 'stopped typing'} in chat ${chatId}`);
      pubsub.publish(CHAT_TYPING, { chatTyping: { chatId, typing, userId } });
    }
  });

  // ----- User leaves a chat -----
  socket.on("leave_chat", async () => {
    const userId = socket.data.userId;
    if (!userId) return;

    // Remove user from chat activity
    await redisClient.hdel(CHAT_ACTIVE_KEY, userId);
    console.log(` User ${userId} left chat`);
  });
};


