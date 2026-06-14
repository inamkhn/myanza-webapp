// utils/notificationFormatter.ts
import { CompanyNotification, NotificationItem } from "@/utils/notificationTypes";
import { formatPostTime } from "./Helper";
import { ActorType } from "./enum";


export interface FormattedNotification {
  id: string;
  profileImage: string | null;
  name: string;
  message: string;
  type: "post" | "comment" | "invitation";
  createdAt: string;
  username: string;
  verifiedBadge: boolean;
  slug: string;
  read: boolean;
  company?: CompanyNotification | null
  invitationStatus?: "PENDING" | "ACCEPTED" | "REJECTED"
  invitaionAcception?: string 
  snippet?: string
  activityType?: "POST_CREATED" | "COMMENT" | "LIKE" | "ENTITY_FOLLOWED" | "POST_MENTIONED" | "COMMENT_REPLY" | "COMMENT_MENTIONED" | "CHAT_MESSAGE_CREATED" | "COMPANY_INVITE" | "COMPANY_INVITE_ACTION" | "USER_VERIFICATION" | "VERIFICATION_REVIEWED" | "COMMENT_REMOVED"
  chatId?: string
  user_username?: string
  metadata?: any
}

export function formatNotification(item: NotificationItem): FormattedNotification {
  const { activity } = item;

  let message = "";
  let type: "post" | "comment" | "invitation" = "post";

  // COMMENT ON POST
  if (activity.type === "COMMENT" && activity.entityType === "POST") {
    message = "commented on your post.";
    type = "comment";
  }

  // POST CREATED
  else if (activity.type === "POST_CREATED" && activity.entityType === "POST") {
    message = "has published a new post";
    type = "post";
  }

  // LIKE
  else if (activity.type === "LIKE" && activity.entityType === "POST") {
    message = "applauded your post";
  }
  // FOLLOWED
  else if (activity.type === "ENTITY_FOLLOWED" && activity.entityType === "USER") {
    message = "started following you";
  }

  // MENTION
  else if (activity.type === "POST_MENTIONED" && activity.entityType === "POST") {
    message = "has mentioned you in a post";
  }
  // COMMENT ON COMMENT
  else if (activity.type === "COMMENT_REPLY" && activity.entityType === "COMMENT") {
    message = "left a reply on your comment";
  }

  // MENTIONED IN COMMENT
  else if (activity.type === "COMMENT_MENTIONED" && activity.entityType === "COMMENT") {
    message = "has mentioned you in a comment.";
  }
  // COMMENT ON POST
  else if (activity.type === "COMMENT" && activity.entityType === "POST") {
    message = "comment on your comment";
  }
  // Repost Post
  else if (activity.type === "POST_REPOSTED" && activity.entityType === "POST") {
    message = "has reposted your post";
  }
  // USER VERIFICATION
  else if (activity.type === "VERIFICATION_REVIEWED" && activity.entityType === "USER_VERIFICATION" && activity.metadata?.status === "VERIFIED") {
    message = "Your identity has been verified";
  }
  else if (activity.type === "VERIFICATION_REVIEWED" && activity.entityType === "USER_VERIFICATION" && activity.metadata?.status === "REJECTED") {
    message = "Your identity verification has been rejected";
  }
// CHAT MESSAGE
else if (activity.type === "CHAT_MESSAGE_CREATED" && activity.entityType === "CHAT") {
  message = "has sent you a message";
}
  // COMMENT REMOVED (post owner or comment owner deleted; actorType = SYSTEM)
  else if (activity.type === "COMMENT_REMOVED") {
    const meta = activity.metadata as { slug?: string; removedBy?: string } | undefined;
    const slug = meta?.slug ?? "";
    const removedBy = meta?.removedBy ?? "";
    const formattedRemovedBy = String(removedBy).replace(/_/g, " ").toLowerCase();
    message = `Your comment on "${slug}" has been removed by ${formattedRemovedBy}.`;
    type = "comment";
  }
  // COMPANY_INVITE
  else if (activity.type === "COMPANY_INVITE" && activity.entityType === "COMPANY") {
    const companyName = activity.company?.name || "a company";
    const role = activity.role
      ? activity.role.charAt(0).toUpperCase() + activity.role.slice(1).toLowerCase()
      : "Member";
    const status = activity.invitationStatus;

    message = `You’ve been invited to join ${companyName} — Role: ${role} ${status}`;
    type = "invitation";
  }

  // COMPANY_INVITE_ACTION (NEW CASE)
  else if (activity.type === "COMPANY_INVITE_ACTION" && activity.entityType === "COMPANY") {
    const actorName = activity.actorUser?.name;
    const companyName = activity.company?.name || "a company";
    const role = activity.role
      ? activity.role.charAt(0).toUpperCase() + activity.role.slice(1).toLowerCase()
      : "Member";
    const status = activity.invitationStatus;

    // Build readable sentence
    if (status === "ACCEPTED") {
      message = `${actorName} accepted the invitation to join ${companyName} as an ${role}`;
    } else if (status === "REJECTED") {
      message = `${actorName} rejected the invitation to join ${companyName} as an ${role}`;
    } else {
      message = `${actorName} updated the invitation for ${companyName}`;
    }

    type = "invitation";
  }

  // FALLBACK
  else {
    message = "did something.";
  }

  const resolvedSlug =
    activity?.metadata?.slug ||
    activity?.post?.slug ||
    activity?.comment?.post?.slug ||
    "";

  return {
    id: item.id,
    profileImage: activity?.actorType === "SYSTEM" ? "https://myanza.com/assets/72.png" : activity.actorUser?.profileImage || null,
    name: activity?.actorType === "SYSTEM" ? "System" : (activity.actorUser?.name ?? ""),
    message,
    type,
    createdAt: formatPostTime(activity.createdAt),
    username: activity?.actorType === "SYSTEM" ? "myanza" : activity.actorUser?.username ,
    verifiedBadge: activity.actorUser?.verifiedBadge || false,
    slug: resolvedSlug,
    read: item?.read,
    company: activity?.company,
    snippet: activity?.type === "VERIFICATION_REVIEWED" ?  activity?.metadata?.reviewNote : activity?.metadata?.snippet,
    activityType: activity.type as FormattedNotification["activityType"],
    chatId: activity.metadata?.chatId,
    user_username: activity.metadata?.username,
    metadata: activity?.metadata,
    // Ensure union type safety
    invitationStatus:
      typeof activity?.invitationStatus === "string" &&
      ["PENDING", "ACCEPTED", "REJECTED"].includes(activity.invitationStatus)
        ? (activity.invitationStatus as "PENDING" | "ACCEPTED" | "REJECTED")
        : undefined,
        invitaionAcception: activity.type
  };
}

