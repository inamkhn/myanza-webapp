/**
 * Standalone chat seed — run with:
 *   npm run seed:chat
 *
 * Creates roles (if missing) → users → chats → messages
 * No dependency on other seeders.
 */
require("dotenv").config();
import { prisma } from "../prisma";
import { faker } from "@faker-js/faker";
import * as bcrypt from "bcrypt";
import { generateChatKey } from "../common/chat/chat";

const USERS_TO_CREATE = 10;
const CHATS_TO_CREATE = 20;
const MESSAGES_PER_CHAT = 15;

async function ensureUserRole() {
  let role = await prisma.rBACRole.findUnique({ where: { name: "USER" } });
  if (!role) {
    role = await prisma.rBACRole.create({ data: { name: "USER" } });
    console.log("✅ Created USER role");
  }
  return role;
}

async function seedUsers(count: number, roleId: string) {
  console.log(`🌱 Creating ${count} users...`);
  const created: { id: string }[] = [];

  for (let i = 0; i < count; i++) {
    const password = await bcrypt.hash("Password123@", 10);
    const user = await prisma.user.create({
      data: {
        username: `${faker.internet.username().toLowerCase()}_${Date.now()}_${i}`,
        name: faker.person.fullName(),
        email: `seed_${Date.now()}_${i}_${faker.internet.email()}`,
        password,
        bio: faker.lorem.sentence(),
        profileImage: faker.image.avatar(),
        location: faker.location.city(),
        emailVerified: true,
        status: "ACTIVE",
        RBACRoles: { create: { roleId } },
      },
      select: { id: true },
    });
    created.push(user);
  }

  console.log(`✅ Created ${created.length} users`);
  return created;
}

async function seedChats(
  users: { id: string }[],
  chatCount: number,
  messagesPerChat: number
) {
  console.log(`🌱 Creating ${chatCount} chats (~${messagesPerChat} messages each)...`);
  let created = 0;

  for (let i = 0; i < chatCount; i++) {
    const shuffled = [...users].sort(() => Math.random() - 0.5);
    const userA = shuffled[0];
    const userB = shuffled[1];

    const chatKey = generateChatKey(userA.id, userB.id);

    const existing = await prisma.chat.findUnique({ where: { oneToOneKey: chatKey } });
    if (existing) continue;

    // ~20% PENDING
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

    if (!isPending) {
      let lastMessageId: string | null = null;
      const msgCount = faker.number.int({ min: 3, max: messagesPerChat });

      for (let m = 0; m < msgCount; m++) {
        const sender = Math.random() < 0.5 ? userA : userB;
        const receiver = sender.id === userA.id ? userB : userA;
        const replyToId: string | null =
          lastMessageId && Math.random() < 0.1 ? lastMessageId : null;

        const message: { id: string } = await prisma.message.create({
          data: {
            chatId: chat.id,
            senderId: sender.id,
            content: faker.lorem.sentence(faker.number.int({ min: 3, max: 20 })),
            type: "TEXT",
            replyToMessageId: replyToId,
            createdAt: faker.date.recent({ days: 7 }),
          },
        });

        lastMessageId = message.id;

        // delivered
        await prisma.messageDelivery
          .create({ data: { messageId: message.id, userId: receiver.id } })
          .catch(() => {});

        // ~70% read
        if (Math.random() < 0.7) {
          await prisma.messageRead
            .create({ data: { messageId: message.id, userId: receiver.id } })
            .catch(() => {});
        }
      }
    }

    created++;
  }

  console.log(`✅ Created ${created} chats`);
}

async function main() {
  console.log("🚀 Starting standalone chat seed...");

  const role = await ensureUserRole();
  const users = await seedUsers(USERS_TO_CREATE, role.id);
  await seedChats(users, CHATS_TO_CREATE, MESSAGES_PER_CHAT);

  console.log("🎉 Done!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
