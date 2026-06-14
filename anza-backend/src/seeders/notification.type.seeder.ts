import { prisma } from "../prisma";
import 'dotenv/config';


export async function seedNotificationType() {
  console.log("🌱 Seeding notification type...");

  await prisma.notificationType.deleteMany();

  async function upsertType(
    key: string,
    label: string,
    description: string,
    parentId?: string,
    priorityLevel = 0,
    isCritical = false
  ) {
    return prisma.notificationType.upsert({
      where: { key },
      update: {
        label,
        description,
        parentId,
        priorityLevel,
        isCritical,
      },
      create: {
        key,
        label,
        description,
        parentId,
        priorityLevel,
        isCritical,
      },
    });
  }

  const muteAll = await upsertType(
    "master_notifications_toggle",
    "Mute All",
    "Temporarily disable most notifications except critical security alerts.",
    undefined,
    100
  );

  /*
    ACTIVITY
  */

  const activity = await upsertType(
    "activity",
    "Activity",
    "Notifications about activity related to your content and interactions from other users.",
    muteAll.id
  );

  const engagement = await upsertType(
    "engagement",
    "Engagement",
    "Stay informed when people directly interact with your content or mention you.",
    activity.id
  );

  await upsertType(
    "comments",
    "Comments / Replies",
    "Get notified when someone comments on your posts or replies to your discussions.",
    engagement.id,
    6
  );

  await upsertType(
    "likes",
    "Likes",
    "Receive alerts when users like or react to your posts.",
    engagement.id,
    3
  );

  await upsertType(
    "shares",
    "Shares / Reposts",
    "Be notified when others share or repost your content.",
    engagement.id,
    4
  );

  await upsertType(
    "mentions",
    "Mentions / Tags",
    "Receive notifications when someone mentions or tags you.",
    engagement.id,
    8
  );

  const content = await upsertType(
    "content",
    "Content",
    "Stay updated on important content activity from people or topics you follow.",
    activity.id
  );

  await upsertType(
    "post_updates",
    "Post Updates",
    "Get notified about important updates or new interactions on posts you are involved in.",
    content.id,
    5
  );

  await upsertType(
    "new_content",
    "New Content",
    "Discover when new content is published by creators you follow.",
    content.id,
    4
  );

  await upsertType(
    "trending",
    "Trending Activity",
    "Receive alerts about trending discussions and popular activity.",
    content.id,
    2
  );

  /*
    COMMUNICATION
  */

  const communication = await upsertType(
    "communication",
    "Communication",
    "Notifications related to private conversations and direct communication.",
    muteAll.id
  );

  await upsertType(
    "direct_messages",
    "Direct Messages",
    "Get notified instantly when you receive a new direct message.",
    communication.id,
    9
  );

  /*
    CONNECTIONS
  */

  const connections = await upsertType(
    "connections",
    "Connections",
    "Stay informed about changes to your network and opportunities to connect.",
    muteAll.id
  );

  await upsertType(
    "new_followers",
    "New Followers",
    "Get notified when someone starts following you.",
    connections.id,
    6
  );


  await upsertType(
    "suggestions",
    "Suggestions",
    "Discover recommended people you may want to follow.",
    connections.id,
    2
  );

  /*
    SYSTEM
  */

  const system = await upsertType(
    "system",
    "System",
    "Important notifications related to your account and platform updates.",
    muteAll.id
  );

  await upsertType(
    "account",
    "Account",
    "Receive notifications about important account updates and changes.",
    system.id,
    8
  );

  await upsertType(
    "security",
    "Security",
    "Get alerts about suspicious activity and security-related changes.",
    system.id,
    10,
    true // CRITICAL
  );

  await upsertType(
    "product_updates",
    "Product Updates",
    "Stay informed about new features and platform announcements.",
    system.id,
    1
  );

  console.log("✅ Seeded notification type successfully.");
}
