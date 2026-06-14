import { ChatRepository } from "./chat.repository";
import { UserRepository } from "../user/user.repository";
import { GraphQLError } from "graphql";
import { generateChatKey } from "../../common/chat/chat";
import { pubsub } from "../../common/pubsub";
import { RedisChatNotificationCountHelper } from "../../common/redis/RedisChatNotificationCountHelper";

import {
  CHAT_BLOCKED,
  CHAT_UNBLOCKED,
  CHAT_UNREAD_COUNT,
  MESSAGE_DELETED,
  MESSAGE_RECEIVED,
  NEW_CHAT,
} from "./chat.constants";
import path from "path";
import { uploadService } from "../upload/upload.service";
import { EntityType } from "../../common/enums/entity-type.enum";
import { Notification } from "../../common/notification";
import { isUserActiveInChat, isUserOnline } from "./chat.helper";

interface UploadFile {
  filename: string;
  mimetype: string;
  createReadStream: () => any;
}

interface Attachement {
  id: string;
  order: number | null;
  original: string | null;
  preview: string | null;
  thumbnail: string | null;
  type: string;
  createdAt: Date;
}

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/octet-stream",
  "audio/mpeg",
];
const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".mp3"];

export class ChatService {
  private chatRepository = new ChatRepository();
  private userRepository = new UserRepository();
  private notification = new Notification();


  async unblockChat(id: string, chatId: string) {
    const ifChatBlocked = await this.chatRepository.checkIfChatBlocked(
      id,
      chatId
    );
    if (!ifChatBlocked) {
      return {
        success: false,
        chatId,
      };
    }
    await this.chatRepository.unblockChat(id, chatId);
    pubsub.publish(CHAT_UNBLOCKED, {
      onChatUnblocked: { chatId, userId: id },
    });
    return {
      success: true,
      chatId,
    };
  }
  async totalChatsUnreadCount(userId: any) {
    return await this.chatRepository.totalChatsUnreadCount(userId);
  }
  async searchUserForChat(
    id: string,
    query: string,
    limit: number,
    cursor: string | null
  ) {
    return await this.chatRepository.searchUserForChat(
      id,
      query,
      limit,
      cursor
    );
  }

  async acceptChatRequest(userId: any, chatId: any, action: any) {
    const chat = await this.chatRepository.getChatById(chatId);
    if (!chat) {
      throw new GraphQLError("Chat not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    if (chat.status === "ACCEPTED") {
      throw new GraphQLError("Chat already accepted", {
        extensions: { code: "BAD_REQUEST" },
      });
    }
    if (chat.pendingFor !== userId) {
      throw new GraphQLError("You cannat accept this chat request", {
        extensions: { code: "FORBIDDEN" },
      });
    }
    const acceptedChat = await this.chatRepository.acceptChatRequest(
      userId,
      chatId,
      action
    );
    return acceptedChat;
  }
  async markChatAsRead(userId: string, chatId: string) {
    const chatUnreadMessages = await this.chatRepository.getChatUnreadMessages(
      userId,
      chatId
    );
    await RedisChatNotificationCountHelper.markChatRead(userId, chatId);
    if (!chatUnreadMessages.length) {
      return { success: true, unreadCount: 0 };
    }
    await this.chatRepository.markChatAsRead(userId, chatUnreadMessages);
    const chatUnreadCount = {
      chatId,
      unreadCount: 0,
    };
    pubsub.publish(CHAT_UNREAD_COUNT, {
      chatUnreadCount: { ...chatUnreadCount, userId: userId },
    });
    return { success: true, unreadCount: 0 };
  }
  async deleteMessage(id: any, messageId: any, forEveryone: any) {
    const message = await this.chatRepository.getMessageById(messageId);
    if (!message) {
      throw new GraphQLError("Message not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    if (forEveryone) {
      if (message.senderId !== id) {
        throw new GraphQLError(
          "Only the sender can delete message for everyone",
          { extensions: { code: "FORBIDDEN" } }
        );
      } else {
        const deletedMessage =
          await this.chatRepository.deleteMessageForEveryOne(messageId);
        pubsub.publish(MESSAGE_DELETED, {
          messageDeleted: { ...deletedMessage, chatId: message.chatId },
        });
      }
    } else {
      // Soft delete for me only
      await this.chatRepository.deleteMessageForMe(id, messageId);
    }
    return true;
  }
  async sendMessage(
    username: string,
    actorId: string,
    actorType: EntityType,
    receiverId: string,
    content: string | null,
    type: string,
    files = [],
    replyToMessageId: string | null = null
  ) {
    // check if reciever id exist
    const reciever = await this.userRepository.findById(receiverId);
    if (!reciever) {
      throw new GraphQLError("Reciever not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    if (actorId === receiverId) {
      throw new GraphQLError("You cannot send message to yourself", {
        extensions: { code: "FORBIDDEN" },
      });
    }
    //  Generate a unique deterministic key
    const chatKey = generateChatKey(actorId, receiverId);

    let existingChat: any | null = null;
    let newChat: Boolean = false;
    let processedImages: any[] = [];
    let audioAttachment: any | null = null;
    let processedAudio: { webmPath: string; m4aPath: string; waveform: string; duration: number } | null = null;

    // Create a chat if it doesn't exist
    existingChat = await this.chatRepository.existingChat(chatKey);
    if (!existingChat) {
      newChat = true;
      const sender = await this.userRepository.ifUserVerified(actorId);
      const receiver = await this.userRepository.ifUserVerified(receiverId);

      const isSenderVerified = sender && sender.userVerification?.length > 0;
      const isReceiverVerified = receiver && receiver.userVerification?.length > 0;

      if (
        (isSenderVerified && isReceiverVerified) ||
        (!isSenderVerified && !isReceiverVerified) ||
        (isSenderVerified && !isReceiverVerified)
      ) {
        existingChat = await this.chatRepository.createChat(
          actorId,
          receiverId,
          chatKey
        );
      } else {
        existingChat = await this.chatRepository.createPendingChat(
          actorId,
          receiverId,
          chatKey
        );
      }

    } else if (existingChat?.status === "PENDING") {
      throw new GraphQLError(
        "Chat request pending — the verified user needs to accept before sending message.",
        { extensions: { code: "PENDING" } }
      );
    }

    // check if sender block the chat
    const isChatBlocked =
      await this.chatRepository.checkIfEitherPartyBlockedChat(existingChat.id);

    if (isChatBlocked && isChatBlocked.blockedBy === actorId) {
      throw new GraphQLError(
        "You cannot send messages because you have blocked this chat.",
        {
          extensions: { code: "FORBIDDEN" },
        }
      );
    }
    //

    // upload files
    if (files && files.length > 0) {
      const resolvedFiles = await Promise.all(files);

      const validFiles = resolvedFiles.filter((file: UploadFile) => {
        const ext = path.extname(file.filename).toLowerCase();
        const isValidType = allowedMimeTypes.includes(file.mimetype);
        const isValidExt = allowedExtensions.includes(ext);
        if (isValidType || isValidExt) {
          return true;
        }
      });
      let limitedFiles: any[] = [];
      if(type === 'AUDIO') {
        content = null;
        limitedFiles = validFiles.slice(0, 1);
      } else {
        limitedFiles = validFiles.slice(0, 5);
      }

      if(type === 'AUDIO') {
        processedAudio = await uploadService.handleChatAudioUpload(
          limitedFiles
        );
      } else if(type === 'IMAGE') {
        processedImages = await uploadService.handleChatImagesUpload(
          limitedFiles
        );
      }
    }
    //

    let attachments: Attachement[] = [];
    const createMessage = await this.chatRepository.createMessage(
      actorId,
      existingChat.id,
      content,
      type as any,
      replyToMessageId
    );


    if (processedImages.length > 0) {
      attachments = await this.chatRepository.createAttachments(
        processedImages,
        createMessage.id
      );
    }
    if (processedAudio) {
      audioAttachment = await this.chatRepository.createAttachmentsAudio(
        processedAudio,
        createMessage.id
      );
    }
    const excludeMember = (chat: any, excludeUserId: string) => {
      return {
        ...chat,
        members: chat.members.filter(
          (member: any) => member.userId !== excludeUserId
        ),
      };
    };

    const [receiverActivated, senderActivated] = await Promise.all([
      this.chatRepository.activateChat(existingChat.id, receiverId),
      this.chatRepository.activateChat(existingChat.id, actorId),
    ]);
    if (receiverActivated.count > 0) {
      pubsub.publish(NEW_CHAT, {
        newChat: {
          ...excludeMember(existingChat, receiverId),
          messages: [createMessage],
          unreadCount: 0,
          createdAt: existingChat.createdAt.getTime().toString(),
          userId: receiverId,
        },
      });
    }
    if (senderActivated.count > 0) {
      pubsub.publish(NEW_CHAT, {
        newChat: {
          ...excludeMember(existingChat, actorId),
          messages: [createMessage],
          unreadCount: 0,
          createdAt: existingChat.createdAt.getTime().toString(),
          userId: actorId,
        },
      });
    }
    // Publish the message to the receiver
    if (newChat) {
      pubsub.publish(NEW_CHAT, {
        newChat: {
          ...excludeMember(existingChat, receiverId),
          messages: [createMessage],
          unreadCount: 1,
          createdAt: existingChat.createdAt.getTime().toString(),
          userId: receiverId,
        },
      });
      pubsub.publish(NEW_CHAT, {
        newChat: {
          ...excludeMember(existingChat, actorId),
          messages: [createMessage],
          unreadCount: 1,
          createdAt: existingChat.createdAt.getTime().toString(),
          userId: actorId,
        },
      });
    }
    if (!isChatBlocked || isChatBlocked.blockedBy !== receiverId) {
      pubsub.publish(MESSAGE_RECEIVED, {
        messageReceived: {
          ...createMessage,
          attachments,
          audio: audioAttachment,
          createdAt: createMessage.createdAt.getTime().toString(),
          chatId: existingChat.id,
        },
      });

      await this.notification.chatMessageActionNotification(
        actorId,
        actorType,
        existingChat.id,
        'CHAT',
        {
          displayName: username,
          receiverId: receiverId,
          chatId: existingChat.id,
          snippet: createMessage.content ? createMessage.content?.substring(0, 50) + '...' : '',
        }
      );
    }
    let messageDelivered = false
    let messageRead = false
    const ifUserOnline = await isUserOnline(receiverId);
    if(ifUserOnline) {
      messageDelivered = true
      await this.chatRepository.markMessageAsDelivered(createMessage.id, receiverId);
    }
    const ifUserOnChat = await isUserActiveInChat(receiverId, existingChat.id);
    if(ifUserOnChat) {
      messageRead = true
      await this.chatRepository.markMessageAsRead(createMessage.id, receiverId);
    }

  
    if (!isChatBlocked || isChatBlocked.blockedBy !== receiverId) {
      const unreadMessages = await this.chatRepository.getChatUnreadMessages(
        receiverId,
        existingChat.id
      );
      pubsub.publish(CHAT_UNREAD_COUNT, {
        chatUnreadCount: {
          unreadCount: unreadMessages.length,
          userId: receiverId,
          chatId: existingChat.id,
        },
      });

      if (!messageRead) {
        await RedisChatNotificationCountHelper.markChatUnread(
          receiverId,
          existingChat.id
        );
      }
    }

    return { ...createMessage, attachments ,audio: audioAttachment, delivered: messageDelivered, read: messageRead};
  }
  async getChats(
    query: string,
    filter: string,
    userId: string,
    cursor: string | null,
    limit: number
  ) {
    const chats = await this.chatRepository.getChats(
      query,
      filter,
      userId,
      cursor,
      limit
    );
    return chats;
  }
  async getMessages(
    userId: string,
    chatId: string,
    limit: number,
    cursor: string | null
  ) {
    // Check if the user is a member of the chat
    const chat = await this.chatRepository.getChatById(chatId);
    if (!chat || !chat.members.some((member) => member.userId === userId)) {
      throw new GraphQLError("Access denied", {
        extensions: { code: "FORBIDDEN" },
      });
    }
    const chatMember = await this.chatRepository.getChatMember(chatId, userId);
    const myMembership = chat.members.find((m: any) => m.userId === userId);

    const blocks = await this.chatRepository.getChatBlockHistory(
      userId,
      chatId
    );

    const blockFilters = blocks.map((block) => ({
      createdAt: {
        gte: block.blockStart,
        lte: block.blockEnd ?? new Date(),
      },
    }));

    const whereCondition: any = {
      chatId,
      deletedBy: { none: { userId } },
      OR: [
        { senderId: userId },
        {
          senderId: { not: userId },
          ...(blockFilters.length > 0 ? { NOT: blockFilters } : {}),
        },
      ],
    };

    if (myMembership?.lastDeletedMessageId) {
      const lastDeletedMessage = await this.chatRepository.getMessageById(
        myMembership.lastDeletedMessageId
      );
      if (lastDeletedMessage) {
        whereCondition.createdAt = { gt: lastDeletedMessage.createdAt };
      }
    }

    const messages = await this.chatRepository.getMessages(
      whereCondition,
      limit,
      cursor
    );
    const otherUserId = chatMember?.user?.id ?? null;

    const enhancedMessages = messages.data.map((m: any) => {
      const deletedForEveryone = m.isDeletedForEveryone === true;
      const deletedForMe =
        Array.isArray(m.deletedBy) &&
        m.deletedBy.some((d: any) => d.userId === userId);
      const deleted = deletedForEveryone || deletedForMe;

      if (m.senderId === userId) {
        const delivered =
          !!otherUserId &&
          Array.isArray(m.deliveredTo) &&
          m.deliveredTo.some((d: any) => d.userId === otherUserId);

        const read =
          !!otherUserId &&
          Array.isArray(m.readBy) &&
          m.readBy.some((r: any) => r.userId === otherUserId);

        return { ...m, delivered, read, deleted };
      }

      return { ...m, delivered: null, read: null, deleted };
    }); 

    return { ...messages, data: enhancedMessages, member: chatMember };
  }
  async deleteChat(id: string, chatId: string) {
    try {
      const chat = await this.chatRepository.getChatById(chatId);
      if (!chat) {
        throw new GraphQLError("Chat not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }
      const lastMessage: { id: string } | null =
        await this.chatRepository.getLastMessage(chatId);
      const deletedChat = await this.chatRepository.deleteChat(
        id,
        chatId,
        lastMessage?.id ?? null
      );
      if (deletedChat.count > 0) {
        return {
          success: true,
          chatId,
        };
      } else {
        return {
          success: false,
          chatId,
        };
      }
    } catch (error) {
      throw new GraphQLError("Something went wrong", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
  async blockChat(id: any, chatId: any) {
    try {
      const chatToBlock = await this.chatRepository.getChatById(chatId);
      if (!chatToBlock) {
        throw new GraphQLError("Chat not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }
      const ifChatBlocked = await this.chatRepository.checkIfChatBlocked(
        id,
        chatId
      );
      if (ifChatBlocked) {
        return {
          success: false,
          chatId,
          message: "Chat is already blocked",
        };
      }
      await this.chatRepository.blockChat(id, chatId);
      pubsub.publish(CHAT_BLOCKED, {
        onChatBlocked: { chatId, userId: id },
      });
      return {
        success: true,
        chatId,
        message: "Chat is blocked",
      };
    } catch (error) {
      throw new GraphQLError(`Something went wrong ${error}`, {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }
}
