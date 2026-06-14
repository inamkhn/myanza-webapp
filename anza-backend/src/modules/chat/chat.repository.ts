import { MessageType } from "@prisma/client";
import { prisma } from "../../prisma";
import { RedisChatNotificationCountHelper } from "../../common/redis/RedisChatNotificationCountHelper";

enum AcceptChatAction {
  ACCEPTED = "ACCEPTED",
  REJECTED = "REJECTED",
}

export class ChatRepository {
  async createAttachmentsAudio(processedAudio: { webmPath: string; m4aPath: string; waveform: string; duration: number }, id: string) {
    return await prisma.audio.create({
      data: {
        webmPath: processedAudio.webmPath,
        m4aPath: processedAudio.m4aPath,
        waveform: processedAudio.waveform,
        duration: processedAudio.duration,
        messageId: id,
      },
    });
  }
  async markMessageAsRead(id: string, receiverId: string) {
    return await prisma.messageRead.create({
      data: {
        messageId: id,
        userId: receiverId,
      },
    });
  }
  async markMessageAsDelivered(id: string, receiverId: string) {
    return await prisma.messageDelivery.create({
      data: {
        messageId: id,
        userId: receiverId,
      },
    });
  }
  async findChatById(actorId: string, chatId: string) {
    return await prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        members: {
          where: {
            userId: { not: actorId },
          },
        }
      },
    });
  }
  async totalChatsUnreadCount(userId: string) {
    const totalChatUnreadCount =
      await RedisChatNotificationCountHelper.getUnreadChats(userId);
    return {
      userId,
      count: totalChatUnreadCount,
    };
  }

  async checkIfEitherPartyBlockedChat(chatId: string) {
    const chat = await prisma.chatBlock.findFirst({
      where: {
        chatId,
        blockEnd: null,
      },
    });
    return chat;
  }
  async getChatBlockHistory(userId: string, chatId: string) {
    const blocks = await prisma.chatBlock.findMany({
      where: { chatId, blockedBy: userId },
      orderBy: { blockStart: "asc" },
      select: { blockStart: true, blockEnd: true },
    });
    return blocks;
  }
  async unblockChat(id: string, chatId: string) {
    return await prisma.chatBlock.updateMany({
      where: {
        chatId,
        blockedBy: id,
        blockEnd: null,
      },
      data: {
        blockEnd: new Date(),
      },
    });
  }
  async checkIfChatBlocked(id: string, chatId: string) {
    const chat = await prisma.chatBlock.findFirst({
      where: {
        chatId,
        blockedBy: id,
        blockEnd: null,
      },
    });
    return chat;
  }
  async blockChat(id: string, chatId: string) {
    return await prisma.chatBlock.create({
      data: {
        chatId,
        blockedBy: id,
      },
    });
  }
  async activateChat(chatId: string, receiverId: string) {
    return await prisma.chatMember.updateMany({
      where: {
        chatId: chatId,
        userId: receiverId,
        deletedAt: { not: null },
      },
      data: {
        deletedAt: null,
      },
    });
  }
  async searchUserForChat(
    id: string,
    query: string,
    limit: number,
    cursor: string | null
  ) {
    // remove # and @ from the query
    const cleanQuery = query?.trim().replace(/^#/, "").replace(/^@/, "");
    const safeQuery = cleanQuery || "";
    const offset = 0;
    const results: Array<{
      id: string;
      username: string;
      name: string;
      isFollowing: boolean;
      isFollower: boolean;
    }> = await prisma.$queryRawUnsafe(
      `
    SELECT 
      u.id, 
      u.username, 
      u."name", 
      u."profileImage",
      CASE WHEN f1."followerUserId" IS NOT NULL THEN TRUE ELSE FALSE END AS "isFollowing",
      CASE WHEN f2."followingUserId" IS NOT NULL THEN TRUE ELSE FALSE END AS "isFollower"
    FROM "User" u
    LEFT JOIN "Follow" f1 
      ON f1."followerUserId" = $1 
      AND f1."followingUserId" = u.id
    LEFT JOIN "Follow" f2 
      ON f2."followingUserId" = $1 
      AND f2."followerUserId" = u.id
    WHERE 
      ($2 = '' OR u.username ILIKE '%' || $2 || '%' OR u."name" ILIKE '%' || $2 || '%')
      AND u.id != $1
      ${cursor ? `AND u.id > $4` : ""}
    ORDER BY 
      (CASE WHEN f1."followerUserId" IS NOT NULL OR f2."followingUserId" IS NOT NULL THEN 1 ELSE 0 END) DESC,
      u.username ASC
    LIMIT $3
    `,
      ...(cursor
        ? [id, safeQuery, limit + 1, cursor]
        : [id, safeQuery, limit + 1])
    );

    const hasMore = results.length > limit;
    const data = hasMore ? results.slice(0, limit) : results;
    const nextCursor = hasMore ? data[data.length - 1].id : null;

    return {
      users: data,
      nextCursor,
      hasMore,
    };
  }
  async acceptChatRequest(
    userId: string,
    chatId: string,
    action: AcceptChatAction
  ) {
    return await prisma.chat.update({
      where: { id: chatId },
      data: {
        status: { set: action },
        pendingFor: { set: null },
        requestedBy: { set: null },
      },
      include: {
        members: {
          where: { userId: { not: userId } },
          include: { user: true },
        },
      },
    });
  }
  async markChatAsRead(userId: string, unreadMessages: { id: string }[]) {
    await prisma.messageRead.createMany({
      data: unreadMessages.map((msg) => ({
        messageId: msg.id,
        userId,
      })),
      skipDuplicates: true,
    });
  }
  async getChatUnreadMessages(userId: string, chatId: string) {
    const unreadMessages = await prisma.message.findMany({
      where: {
        chatId,
        readBy: {
          none: { userId: userId },
        },
      },
      select: { id: true },
    });
    return unreadMessages;
  }
  async createAttachments(processedImages: any[], messageId: string) {
    await prisma.attachment.createMany({
      data: processedImages.map((img) => ({
        order: img.order,
        original: img.urls.original,
        preview: img.urls.preview,
        thumbnail: img.urls.thumbnail,
        messageId,
        type: "IMAGE",
      })),
    });

    const attachements = await prisma.attachment.findMany({
      where: { messageId },
      orderBy: { order: "asc" },
    });
    return attachements;
  }
  async getChatMember(chatId: string, userId: string) {
    return await prisma.chatMember.findFirst({
      where: {
        chatId,
        userId: { not: userId },
      },
      include: { user: true },
    });
  }
  async deleteMessageForMe(id: any, messageId: any) {
    await prisma.messageDelete.create({
      data: {
        messageId,
        userId: id,
      },
    });
  }
  async deleteMessageForEveryOne(messageId: any) {
    return await prisma.message.update({
      where: { id: messageId },
      data: {
        isDeletedForEveryone: true,
        content: "This message was deleted",
        attachments: {
          deleteMany: {},
        },
      },
      include: { sender: true, attachments: true, readBy: true },
    });
  }
  async getMessageById(messageId: any) {
    return await prisma.message.findUnique({
      where: { id: messageId },
      include: { replyToMessage: true },
    });
  }
  async getMessages(whereCondition: any, limit: number, cursor: string | null) {
    const messages = await prisma.message.findMany({
      where: whereCondition,
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      skip: cursor ? 1 : 0,
      orderBy: { createdAt: "desc" },
      include: {
        sender: {
          select: { id: true, name: true, username: true, profileImage: true },
        },
        attachments: true,
        audio: true,
        readBy: true,
        deletedBy: true,
        deliveredTo: true,
        replyToMessage: {include: {sender: true}},
      },
    });
    const hasMore = messages.length > limit;
    const nextCursor = hasMore ? messages[limit - 1].id : null;
    const results = hasMore ? messages.slice(0, limit) : messages;
    return { data: results, nextCursor, hasMore };
  }
  async getChatById(chatId: string) {
    return await prisma.chat.findUnique({
      where: { id: chatId },
      include: { members: true },
    });
  }
  async getChats(
    query: string,
    filter: string,
    userId: string,
    cursor: string | null,
    limit: number
  ) {
    const baseWhere = {
      members: {
        some: {
          userId,
          deletedAt: null,
        },
      },
    };

    const whereCondition: any = { ...baseWhere };
    if (query) {
      // Keep the base membership guard (current user is in the chat)
      // AND require that at least one OTHER member matches the search term.
      whereCondition.AND = [
        {
          members: {
            some: {
              userId,
              deletedAt: null,
            },
          },
        },
        {
          members: {
            some: {
              userId: { not: userId }, // the other participant
              user: {
                OR: [
                  { name: { contains: query, mode: "insensitive" as const } },
                  { username: { contains: query, mode: "insensitive" as const } },
                ],
              },
            },
          },
        },
      ];
      // Remove the overridden members condition so the AND takes precedence
      delete whereCondition.members;
    }
    if (filter === "PENDING") {
      whereCondition.status = "PENDING";
      whereCondition.chatBlocks = {
        none: { blockedBy: userId, blockEnd: null },
      };
    } else if (filter === "ACCEPTED") {
      whereCondition.status = "ACCEPTED";
    } else if (filter === "BLOCKED") {
      whereCondition.chatBlocks = {
        some: { blockedBy: userId, blockEnd: null },
      };
    }

    const notBlocked = { none: { blockedBy: userId, blockEnd: null } };
    const blockedByMe = { some: { blockedBy: userId, blockEnd: null } };

    const [chats, acceptedCount, pendingCount, blockedCount] =
      await prisma.$transaction([
        prisma.chat.findMany({
          where: whereCondition,
          cursor: cursor ? { id: cursor } : undefined,
          take: limit + 1,
          skip: cursor ? 1 : 0,
          orderBy: { updatedAt: "desc" },
          include: {
            members: {
              where: { userId: { not: userId } },
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    username: true,
                    profileImage: true,
                    verified: true,
                    status: true,
                  },
                },
              },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { sender: true },
            },
            chatBlocks: {
              include: { user: true },
            },
          },
        }),
        prisma.chat.count({
          where: {
            ...baseWhere,
            status: "ACCEPTED",
          },
        }),
        prisma.chat.count({
          where: {
            ...baseWhere,
            status: "PENDING",
            chatBlocks: notBlocked,
          },
        }),
        prisma.chat.count({
          where: { ...baseWhere, chatBlocks: blockedByMe },
        }),
      ]);

    const hasMore = chats.length > limit;
    const nextCursor = hasMore ? chats[limit - 1].id : null;
    const results = hasMore ? chats.slice(0, limit) : chats;
    const chatIds = results.map((c) => c.id);

    const unreadByChatId =
      chatIds.length > 0
        ? await prisma.message.groupBy({
            by: ["chatId"],
            where: {
              chatId: { in: chatIds },
              senderId: { not: userId },
              readBy: { none: { userId } },
            },
            _count: { id: true },
          })
        : [];

    const unreadMap = new Map(
      unreadByChatId.map((r) => [r.chatId, r._count.id])
    );

    const resultsWithUnread = results.map((chat) => {
      const isBlocked = chat.chatBlocks.some(
        (b) => b.blockedBy === userId && b.blockEnd === null
      );
      return {
        ...chat,
        unreadCount: unreadMap.get(chat.id) ?? 0,
        isBlockedByMe: isBlocked,
      };
    });

    return {
      data: resultsWithUnread,
      accepted: acceptedCount,
      pending: pendingCount,
      blocked: blockedCount,
      nextCursor,
      hasMore,
    };
  }
  async createChat(senderId: string, receiverId: string, chatKey: string) {
    const chat = await prisma.chat.upsert({
      where: { oneToOneKey: chatKey },
      update: {},
      create: {
        oneToOneKey: chatKey,
        members: {
          create: [
            { userId: senderId, role: "ADMIN" },
            { userId: receiverId, role: "MEMBER" },
          ],
        },
      },
      include: { members: { include: { user: true } } },
    });
    return chat;
  }
  async createPendingChat(
    senderId: string,
    receiverId: string,
    chatKey: string
  ) {
    const chat = await prisma.chat.upsert({
      where: { oneToOneKey: chatKey },
      update: {},
      create: {
        oneToOneKey: chatKey,
        requestedBy: senderId,
        pendingFor: receiverId,
        status: "PENDING",
        members: {
          create: [
            { userId: senderId, role: "ADMIN" },
            { userId: receiverId, role: "MEMBER" },
          ],
        },
      },
      include: { members: { include: { user: true } } },
    });
    return chat;
  }
  async existingChat(chatKey: string) {
    let existingChat = await prisma.chat.findUnique({
      where: { oneToOneKey: chatKey },
      include: { members: { include: { user: true } } },
    });
    return existingChat;
  }
  async createMessage(
    senderId: string,
    chatId: string,
    content: string | null,
    type: MessageType,
    replyToMessageId: string | null = null
  ) {
    const message = await prisma.message.create({
      data: {
        chatId,
        senderId,
        content: content || "",
        type,
        replyToMessageId,
      },
      include: { sender: true, attachments: true, readBy: true, replyToMessage: {include: {sender: true}} },
    });
    return message;
  }
  async deleteChat(id: string, chatId: string, lastMessageId: string | null) {
    return await prisma.chatMember.updateMany({
      where: {
        chatId,
        userId: id,
      },
      data: {
        deletedAt: new Date(),
        lastDeletedMessageId: lastMessageId,
      },
    });
  }
  async getLastMessage(chatId: string) {
    const lastMessage = await prisma.message.findFirst({
      where: { chatId },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    return lastMessage;
  }
}
