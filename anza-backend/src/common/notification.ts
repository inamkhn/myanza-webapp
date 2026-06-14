import { NotificationChannel, UserVerificationStatus } from "./enums/entity-type.enum";
import { notificationFanoutQueue } from "../jobs/worker";
import { ifEntityAlreadyNotifiedForChatMessage, isUserActiveInChat, markEntityAlreadyNotifiedForChatMessage } from "../modules/chat/chat.helper";
import { NEW_NOTIFICATION } from "../modules/notification/notification.constants";
import { NotificationRepository } from "../modules/notification/notification.repository";
import { pubsub } from "./pubsub";

export class Notification {
  mentionCommentNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMMENT_MENTIONED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });

  }
  private notificationRepository = new NotificationRepository();

  async createPostNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "POST_CREATED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }

  async mentionPostNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "POST_MENTIONED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }
  async likePostNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "LIKE",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }

  async commentPostNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMMENT",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }
  async commentReplyNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMMENT_REPLY",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }

  async entityFollowedNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "ENTITY_FOLLOWED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }

  async companyInviteNotification(
    actorId: string,
    companyId: string,
    userIdToInvite: string,
    role: string,
    status: string
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMPANY_INVITE",
      actorId,
      entityId: companyId,
      entityType: "COMPANY",
      invitedUserId: userIdToInvite,
      role: role,
      status: status,
    });
  }

  async companyInviteAction(
    actorId: string,
    companyId: string,
    status: string,
    role?: string
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMPANY_INVITE_ACTION",
      actorId,
      entityId: companyId,
      entityType: "COMPANY",
      status: status,
      role: role,
    });
  }

  async chatMessageActionNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    const ifEntityAlreadyNotified = await ifEntityAlreadyNotifiedForChatMessage(metadata?.receiverId, entityId);
    let isReceiverActiveInChat = false;
    try {
      isReceiverActiveInChat = await isUserActiveInChat(metadata.receiverId, entityId);
    } catch (error) {
    }
    if (!isReceiverActiveInChat && !ifEntityAlreadyNotified) {
      await markEntityAlreadyNotifiedForChatMessage(metadata?.receiverId, entityId);
      notificationFanoutQueue.add("notification-fanout-queue", {
        type: "CHAT_MESSAGE_CREATED",
        actorId,
        actorType,
        entityId,
        entityType,
        metadata,
      });
    }
  }

  async postRepostNotification(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
      notificationFanoutQueue.add("notification-fanout-queue", {
        type: "POST_REPOSTED",
        actorId,
        actorType,
        entityId,
        entityType,
        metadata,
      });
  }

  async companyMemberRoleChangeNotification(
    actorId: string,
    companyId: string,
    memberId: string,
    role?: string
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMPANY_EMPLOYEE_ROLE_CHANGED",
      actorId,
      entityId: companyId,
      entityType: "COMPANY",
      memberId: memberId,
      role: role,
    });
  }
  async broadcastNotificationCount(recipientId: string) {
    const notificationCount =
      await this.notificationRepository.notificationCount(recipientId, NotificationChannel.APP);
    await pubsub.publish(`${NEW_NOTIFICATION}_${recipientId}`, {
      newNotification: {
        count: notificationCount.count,
      },
    });
  }


  async notifyIdentityVerificationResult(
    actorId: string | null = null, 
    actorType: any,
    entityId: string,
    status: UserVerificationStatus,
    rejectionReason?: string,
    reviewNote?: string
  ) {
    const metadata: Record<string, any> = {
      status: status,
    };

    if (reviewNote) {
      metadata.reviewNote = reviewNote.slice(0, 150) + '...';
    }
    if (rejectionReason) {
      metadata.rejectionReason = rejectionReason;
    }
    if(status === UserVerificationStatus.VERIFIED) {
      metadata.reviewNote = `Your identity has been successfully verified. You can now proceed to get your identity verification token.`;
    }

    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "VERIFICATION_REVIEWED",
      actorId,
      actorType,
      entityId,
      entityType: "USER_VERIFICATION",
      metadata
    });
  }
  async notifyIdentityVerificationSubmitted(
    actorId: string,
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "VERIFICATION_SUBMITTED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }

  async notifyIdentityWhenCommentRemoved(
    actorId: string | null = null, 
    actorType: any,
    entityId: string,
    entityType: any,
    metadata: Record<string, any>
  ) {
    notificationFanoutQueue.add("notification-fanout-queue", {
      type: "COMMENT_REMOVED",
      actorId,
      actorType,
      entityId,
      entityType,
      metadata,
    });
  }
}
