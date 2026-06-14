import { pubsub } from "../../common/pubsub";
import {
  CHAT_BLOCKED,
  CHAT_TYPING,
  CHAT_UNBLOCKED,
  CHAT_UNREAD_COUNT,
  MESSAGE_DELETED,
  MESSAGE_DELIVERED,
  MESSAGE_READ,
  MESSAGE_RECEIVED,
  NEW_CHAT,
  TOTAL_CHAT_UNREAD_COUNT,
} from "./chat.constants";
import { ChatService } from "./chat.service";
import { withFilter } from "graphql-subscriptions";
import { AccountStatus, EntityType } from "../../common/enums/entity-type.enum";
import { getVerifiedIdentityFromCache } from "../../common/redis/redisCache";
const chatService = new ChatService();

export const chatResolvers = {
  Query: {
    getChats: async (_: any, { query, filter, cursor, limit }: any, { user }: any) => {
      return await chatService.getChats(query, filter, user.id, cursor, limit);
    },
    getMessages: async (
      _: any,
      { chatId, limit, cursor }: any,
      { user }: any
    ) => {
      return await chatService.getMessages(user.id, chatId, limit, cursor);
    },
    searchUserForChat: async (
      _: any,
      { query, limit, cursor }: any,
      { user }: any
    ) => {
      return await chatService.searchUserForChat(user.id, query, limit, cursor);
    },
    totalChatsUnreadCount: async (_: any, __: any, { user }: any) => {
      return await chatService.totalChatsUnreadCount(user.id);
    },
  },
  Mutation: {
    sendMessage: async (
      _: any,
      { recieverId, content, type, files, replyToMessageId }: any,
      { user, session, req }: any
    ) => {
      const actorId = session?.activeProfile === "COMPANY" ? session?.activeCompanyId : user.id;
      const actorType = session?.activeProfile === "COMPANY" ? EntityType.COMPANY : EntityType.USER;
      return await chatService.sendMessage(
        user.username,
        actorId,
        actorType,
        recieverId,
        content,
        type,
        files,
        replyToMessageId
      );
    },
    deleteMessage: async (
      _: any,
      { messageId, forEveryone }: any,
      { user }: any
    ) => {
      return await chatService.deleteMessage(user.id, messageId, forEveryone);
    },
    markChatAsRead: async (_: any, { chatId }: any, { user }: any) => {
      return await chatService.markChatAsRead(user.id, chatId);
    },
    acceptChatRequest: async (
      _: any,
      { chatId, action }: any,
      { user }: any
    ) => {
      return await chatService.acceptChatRequest(user.id, chatId, action);
    },
    deleteChat: async (_: any, { chatId }: any, { user }: any) => {
      return await chatService.deleteChat(user.id, chatId);
    },
    blockChat: async (_: any, { chatId }: any, { user }: any) => {
      return await chatService.blockChat(user.id, chatId);
    },
    unblockChat: async (_: any, { chatId }: any, { user }: any) => {
      return await chatService.unblockChat(user.id, chatId);
    },
  },
  Subscription: {
    onChatBlocked: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(CHAT_BLOCKED),
        (payload, variables) => {
          return payload.onChatBlocked.chatId === variables.chatId && payload.onChatBlocked.userId === variables.userId;
        }
      ),
      resolve: (payload: any) => payload.onChatBlocked,
    },
    onChatUnblocked: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(CHAT_UNBLOCKED),
        (payload, variables) => {
          return payload.onChatUnblocked.chatId === variables.chatId && payload.onChatUnblocked.userId === variables.userId;
        }
      ),
      resolve: (payload: any) => payload.chatUnblocked,
    },
    chatTyping: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(CHAT_TYPING),
        (payload, variables) => {
          const t = payload?.chatTyping;
          if (!t) return false;
          return (
            String(t.chatId) === String(variables.chatId) &&
            String(t.userId) !== String(variables.userId)
          );
        },
      ),
      resolve: (payload: any) => payload.chatTyping,
    },
    messageDelivered: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(MESSAGE_DELIVERED),
        (payload, variables) =>
          payload.messageDelivered.chatId === variables.chatId &&
          payload.messageDelivered.userId === variables.userId,
      ),
      resolve: (payload: any) => payload.messageDelivered,
    },
    messageRead: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(MESSAGE_READ),
        (payload, variables) =>
          payload.messageRead.chatId === variables.chatId &&
          payload.messageRead.userId === variables.userId,
      ),
      resolve: (payload: any) => payload.messageRead,
    },
    messageReceived: {
      subscribe: () => pubsub.asyncIterator(MESSAGE_RECEIVED),
      resolve: (payload: any, args: { chatId: string }) => {
        if (payload.messageReceived.chatId === args.chatId) {
          return payload.messageReceived;
        }
        return null;
      },
    },
    messageDeleted: {
      subscribe: () => pubsub.asyncIterator(MESSAGE_DELETED),
      resolve: (payload: any, args: { chatId: string }) => {
        if (payload.messageDeleted.chatId === args.chatId) {
          return payload.messageDeleted;
        }
        return null;
      },
    },
    newChat: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(NEW_CHAT),
        (payload, variables) => {
          return payload.newChat.userId === variables.userId;
        }
      ),
      resolve: (payload: any) => payload.newChat,
    },
    chatUnreadCount: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(CHAT_UNREAD_COUNT),
        (payload, variables) => {
          return payload.chatUnreadCount.userId === variables.userId;
        }
      ),
      resolve: (payload: any) => {
        return payload.chatUnreadCount;
      },
    },
    totalChatsUnreadCount: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(TOTAL_CHAT_UNREAD_COUNT),
        (payload, variables) => {
          return payload.totalChatsUnreadCount.userId === variables.userId;
        }
      ),
      resolve: (payload: any) => {
        return payload.totalChatsUnreadCount;
      },
    },
  },
  ChatUser: {
    name: (parent: any) => {
      if (parent.status === AccountStatus.DELETED) return "Deleted User";
      return parent.name ?? null;
    },
    username: (parent: any) => {
      if (parent.status === AccountStatus.DELETED) return "deleted_user";
      return parent.username ?? null;
    },
    profileImage: (parent: any) => {
      if (parent.status === AccountStatus.DELETED || parent.status === AccountStatus.DEACTIVATED) return null;
      return parent.profileImage ?? null;
    },
    accountStatus: (parent: any) => {
      const status = parent.status;
      if (!status) return null;
      if (status === AccountStatus.ACTIVE || status === AccountStatus.DEACTIVATED || status === AccountStatus.DELETED) {
        return status;
      }
      return AccountStatus.DEACTIVATED;
    },
    canReceiveMessages: (parent: any)=> {
     const status = parent.status;
     if(status === AccountStatus.DEACTIVATED || status === AccountStatus.DELETED){
       return false 
     }
     return true
    },
    verifiedBadge: async (parent: any, _: any) => {
      if (typeof parent?.verifiedBadge === "boolean") return parent.verifiedBadge;
      if (typeof parent?.verifiedBadge === "string") {
        return parent.verifiedBadge.toLowerCase() === "true";
      }
      return parent?.verified ? true : false;
    },
  },
};
