import { faker } from "@faker-js/faker";
import { prisma } from "../prisma";
import { generateChatKey } from "../common/chat/chat";
import "dotenv/config";

/**
 * Seeds realistic chat data:
 *  - Picks random user pairs from existing users
 *  - Creates ACCEPTED chats (and a few PENDING ones)
 *  - Populates each chat with a thread of messages (TEXT + some IMAGE stubs)
 *  - Creates MessageRead / MessageDelivery records so tick states work
 */
export async function seedChats(chatCount: number, messagesPerChat = 10) {
  console.log(`🌱 Seeding ${chatCount} chats (~${messagesPerChat} messages each)...`);

  const users = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true },
  });

  if (users.length < 2) {
    console.log("⚠️  Need at least 2 active users. Seed users first.");
    return;
  }

  let created = 0;

  for (let i = 0; i < chatCount; i++) {
    // Pick two distinct random users
    const shuffled = [...users].sort(() => Math.random() - 0.5);
    const [userA, userB] = shuffled;

    const chatKey = generateChatKey(userA.id, userB.id);

    // Skip if this pair already has a chat
    const existing = await prisma.chat.findUnique({ where: { oneToOneKey: chatKey } });
    if (existing) continue;

    // ~20% of chats are PENDING (unverified sender flow)
    const isPending = Math.random() < 0.2;

    const chat = await prisma.chat.create({
      data: {
        oneToOneKey: chatKey,
        status: isPending ? "PENDING" : "ACCEPTED",
        requestedBy: isPending ? userA.id : null,
        pendingFor: isPending ? userB.id : null,
        members: {
          create: [
            { userId: userA.id, role: "ADMIN" },
            { userId: userB.id, role: "MEMBER" },
          ],
        },
      },
    });

    // Seed messages for ACCEPTED chats only
    if (!isPending) {
      const msgCount = faker.number.int({ min: 3, max: messagesPerChat });
      let lastMessageId: string | null = null;

      for (let m = 0; m < msgCount; m++) {
        const sender = Math.random() < 0.5 ? userA : userB;
        const receiver = sender.id === userA.id ? userB : userA;

        // ~10% chance of replying to the previous message
        const replyToId: string | null = lastMessageId && Math.random() < 0.1 ? lastMessageId : null;

        const message: { id: string; createdAt: Date } = await prisma.message.create({
          data: {
            chatId: chat.id,
            senderId: sender.id,
            content: faker.lorem.sentence(faker.number.int({ min: 3, max: 20 })),
            type: "TEXT",
            replyToMessageId: replyToId,
            // Backdate messages so they look like a real conversation
            createdAt: faker.date.recent({ days: 7 }),
          },
        });

        lastMessageId = message.id;

        // Mark as delivered for the receiver
        await prisma.messageDelivery.create({
          data: { messageId: message.id, userId: receiver.id },
        }).catch(() => {}); // skip if duplicate

        // ~70% of messages are also read
        if (Math.random() < 0.7) {
          await prisma.messageRead.create({
            data: { messageId: message.id, userId: receiver.id },
          }).catch(() => {});
        }
      }

      // Update chat.updatedAt to match the last message time
      await prisma.chat.update({
        where: { id: chat.id },
        data: { updatedAt: new Date() },
      });
    }

    created++;
  }

  console.log(`✅ Seeded ${created} chats successfully.`);
}
