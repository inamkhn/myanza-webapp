/**
 * Verification Gate — Chat Seed
 * ─────────────────────────────
 * Run with:
 *   npm run seed:chat:verification
 *
 * Creates EXACTLY 4 users and 5 chats that cover every branch
 * of the Verification Gate logic in chat.service.ts:
 *
 *  Sender       Receiver      Chat Status   Why
 *  ──────────── ───────────── ────────────  ───────────────────────────────────
 *  ✅ Verified  ✅ Verified   ACCEPTED      Both verified → instant accept
 *  ❌ Unverified❌ Unverified ACCEPTED      Neither verified → instant accept
 *  ✅ Verified  ❌ Unverified ACCEPTED      Sender verified → instant accept
 *  ❌ Unverified✅ Verified   PENDING       Only case that triggers a request
 *  ❌ Unverified✅ Verified   PENDING       Second unverified → same verified (different pair)
 *
 * Users created (all ACTIVE, password = "Password123@"):
 *   verified_alice   — has UserVerification (VERIFIED)
 *   verified_bob     — has UserVerification (VERIFIED)
 *   unverified_carol — no UserVerification
 *   unverified_dave  — no UserVerification
 */

require("dotenv").config();
import { prisma } from "../prisma";
import * as bcrypt from "bcrypt";
import { generateChatKey } from "../common/chat/chat";

// ─── Constants ───────────────────────────────────────────────────────────────

const PASSWORD = "Password123@";

interface SeedUser {
  label: string;        // human-readable key used in logs
  username: string;
  name: string;
  email: string;
  verified: boolean;    // whether to create a UserVerification record
}

const SEED_USERS: SeedUser[] = [
  {
    label: "verified_alice",
    username: "seed_verified_alice",
    name: "Alice (Verified)",
    email: "seed_verified_alice@anza-seed.dev",
    verified: true,
  },
  {
    label: "verified_bob",
    username: "seed_verified_bob",
    name: "Bob (Verified)",
    email: "seed_verified_bob@anza-seed.dev",
    verified: true,
  },
  {
    label: "unverified_carol",
    username: "seed_unverified_carol",
    name: "Carol (Unverified)",
    email: "seed_unverified_carol@anza-seed.dev",
    verified: false,
  },
  {
    label: "unverified_dave",
    username: "seed_unverified_dave",
    name: "Dave (Unverified)",
    email: "seed_unverified_dave@anza-seed.dev",
    verified: false,
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function ensureUserRole(): Promise<string> {
  let role = await prisma.rBACRole.findUnique({ where: { name: "USER" } });
  if (!role) {
    role = await prisma.rBACRole.create({ data: { name: "USER" } });
    console.log("  ✅ Created USER RBAC role");
  }
  return role.id;
}

async function upsertUser(
  def: SeedUser,
  hashedPassword: string,
  roleId: string
): Promise<{ id: string; label: string }> {
  // Upsert by unique username so re-running the seed is idempotent
  const existing = await prisma.user.findUnique({
    where: { username: def.username },
    select: { id: true },
  });

  if (existing) {
    console.log(`  ↩️  User already exists: ${def.username} (${existing.id})`);
    return { id: existing.id, label: def.label };
  }

  const user = await prisma.user.create({
    data: {
      username: def.username,
      name: def.name,
      email: def.email,
      password: hashedPassword,
      emailVerified: true,
      status: "ACTIVE",
      RBACRoles: { create: { roleId } },
    },
    select: { id: true },
  });

  // Attach a VERIFIED UserVerification record if this is a verified user
  if (def.verified) {
    await prisma.userVerification.create({
      data: {
        userId: user.id,
        status: "VERIFIED",
        secretIssued: true,
        secretIssuedAt: new Date(),
        reviewedAt: new Date(),
      },
    });
  }

  const badge = def.verified ? "✅ Verified" : "❌ Unverified";
  console.log(`  👤 Created ${badge} user: ${def.username} (${user.id})`);
  return { id: user.id, label: def.label };
}

// Wraps the create-chat logic to mirror what chat.service.ts does
async function createChatScenario(
  senderLabel: string,
  senderId: string,
  receiverLabel: string,
  receiverId: string,
  expectedStatus: "ACCEPTED" | "PENDING",
  messages: string[]
) {
  const chatKey = generateChatKey(senderId, receiverId);

  const existing = await prisma.chat.findUnique({ where: { oneToOneKey: chatKey } });
  if (existing) {
    console.log(
      `  ↩️  Chat already exists between ${senderLabel} → ${receiverLabel} (${existing.id})`
    );
    return;
  }

  const isPending = expectedStatus === "PENDING";

  const chat = await prisma.chat.create({
    data: {
      oneToOneKey: chatKey,
      status: expectedStatus,
      requestedBy: isPending ? senderId : null,
      pendingFor: isPending ? receiverId : null,
      members: {
        create: [
          { userId: senderId, role: "ADMIN" },
          { userId: receiverId, role: "MEMBER" },
        ],
      },
    },
  });

  console.log(
    `  💬 Chat [${expectedStatus}]  ${senderLabel} → ${receiverLabel}  (${chat.id})`
  );

  // PENDING chats: seed only the first message (sender's initial request message)
  // Subsequent sends would throw "PENDING" error in the real service
  const msgsToSeed = isPending ? messages.slice(0, 1) : messages;

  let lastMsgId: string | null = null;
  let msgIndex = 0;

  for (const content of msgsToSeed) {
    // Alternate sender/receiver for ACCEPTED chats to simulate a real conversation
    const isEven = msgIndex % 2 === 0;
    const currentSenderId = isPending ? senderId : isEven ? senderId : receiverId;
    const currentReceiverId = currentSenderId === senderId ? receiverId : senderId;

    const message = await prisma.message.create({
      data: {
        chatId: chat.id,
        senderId: currentSenderId,
        content,
        type: "TEXT",
        replyToMessageId: msgIndex === 2 && lastMsgId ? lastMsgId : null, // 3rd msg replies to 2nd
        createdAt: new Date(Date.now() - (msgsToSeed.length - msgIndex) * 60_000),
      },
      select: { id: true },
    });

    lastMsgId = message.id;

    // Only mark delivery/read for ACCEPTED chats (pending receiver hasn't seen anything)
    if (!isPending) {
      await prisma.messageDelivery
        .create({ data: { messageId: message.id, userId: currentReceiverId } })
        .catch(() => {});

      // Mark all but the last 2 messages as read (simulating unread tail)
      if (msgIndex < msgsToSeed.length - 2) {
        await prisma.messageRead
          .create({ data: { messageId: message.id, userId: currentReceiverId } })
          .catch(() => {});
      }
    }

    msgIndex++;
  }

  // Touch updatedAt so ordering in getChats is correct
  await prisma.chat.update({
    where: { id: chat.id },
    data: { updatedAt: new Date() },
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🚀 Starting Verification Gate chat seed...\n");

  // 1. Ensure RBAC role
  const roleId = await ensureUserRole();

  // 2. Hash password once
  console.log("\n📦 Upserting users...");
  const hashedPassword = await bcrypt.hash(PASSWORD, 10);

  // 3. Upsert all 4 seed users
  const userMap: Record<string, string> = {};
  for (const def of SEED_USERS) {
    const { id, label } = await upsertUser(def, hashedPassword, roleId);
    userMap[label] = id;
  }

  const alice = userMap["verified_alice"];   // ✅ Verified
  const bob   = userMap["verified_bob"];     // ✅ Verified
  const carol = userMap["unverified_carol"]; // ❌ Unverified
  const dave  = userMap["unverified_dave"];  // ❌ Unverified

  // 4. Seed the 5 scenarios
  console.log("\n💬 Creating chats (Verification Gate scenarios)...\n");

  // ── Scenario 1: Verified → Verified = ACCEPTED ────────────────────────────
  await createChatScenario(
    "verified_alice", alice,
    "verified_bob",   bob,
    "ACCEPTED",
    [
      "Hey Bob! Congrats on getting verified 🎉",
      "Thanks Alice! You too. Finally got the badge.",
      "Haha yes! Makes the platform feel more legit.",
      "Agreed. Are you going to the event next week?",
      "Definitely! See you there 👋",
    ]
  );

  // ── Scenario 2: Unverified → Unverified = ACCEPTED ───────────────────────
  await createChatScenario(
    "unverified_carol", carol,
    "unverified_dave",  dave,
    "ACCEPTED",
    [
      "Hey Dave, saw your post about the project!",
      "Oh hey Carol! Yeah I've been working on it for a while.",
      "Looks amazing. Would love to collab sometime.",
      "Totally, let's set something up.",
      "Great! I'll send over my availability.",
      "Perfect 👍",
    ]
  );

  // ── Scenario 3: Verified → Unverified = ACCEPTED ─────────────────────────
  await createChatScenario(
    "verified_alice", alice,
    "unverified_carol", carol,
    "ACCEPTED",
    [
      "Hi Carol, I came across your profile and loved your work!",
      "Oh wow, thank you Alice! That means a lot.",
      "Would you be interested in a collaboration?",
      "Absolutely, I'd love that!",
      "Awesome, I'll send over the details soon.",
    ]
  );

  // ── Scenario 4: Unverified → Verified = PENDING ──────────────────────────
  // Only the first message is seeded — further messages are blocked in real service
  await createChatScenario(
    "unverified_dave", dave,
    "verified_alice",  alice,
    "PENDING",
    [
      "Hi Alice! I'm a big fan of your work. Would love to connect! 🙏",
      // ← this message would throw PENDING error in real service — not seeded
      "Can we talk sometime?",
    ]
  );

  // ── Scenario 5: Unverified → Verified = PENDING (second pending request) ──
  await createChatScenario(
    "unverified_carol", carol,
    "verified_bob",    bob,
    "PENDING",
    [
      "Hey Bob! I saw you're working on some interesting stuff. Mind if I reach out?",
    ]
  );

  console.log("\n✅ Summary of seeded accounts:");
  console.log("  ──────────────────────────────────────────────────────");
  console.log("  Username               Password        Verified?");
  console.log("  ──────────────────────────────────────────────────────");
  for (const def of SEED_USERS) {
    const badge = def.verified ? "✅ Yes" : "❌ No ";
    console.log(`  ${def.username.padEnd(22)} ${PASSWORD.padEnd(15)} ${badge}`);
  }
  console.log("  ──────────────────────────────────────────────────────");
  console.log("\n🎉 Verification Gate seed completed!\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
