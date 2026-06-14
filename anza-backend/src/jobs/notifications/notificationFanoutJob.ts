import { EntityType, MentionEntityType, NotificationChannel } from "@prisma/client";
import { ActorType, PushSubscriptionEntityType, RecipientType } from "../../common/enums/entity-type.enum";
import { pubsub } from "../../common/pubsub";
import { ActivityRepository } from "../../modules/activity/activity.repository";
import { CompanyRepository } from "../../modules/company/company.repository";
import { FollowRepository } from "../../modules/follow/follow.repository";
import { NEW_NOTIFICATION } from "../../modules/notification/notification.constants";
import { NotificationRepository } from "../../modules/notification/notification.repository";
import { PostRepository } from "../../modules/post/post.repository";
import { UserRepository } from "../../modules/user/user.repository";
import { ChatRepository } from "../../modules/chat/chat.repository";
import { formatPushNotification, sendPushNotification } from "../../modules/push-subscription/push.subscription.helper";
import otpEmitter from "../../events/otpEvents";
import { NotificationPreferenceService } from "../../modules/notification/NotificationPreferenceService";

export class NotificationFanoutJob {
  constructor(
    private activityRepo: ActivityRepository,
    private notificationRepo: NotificationRepository,
    private postRepo: PostRepository,
    private followRepo: FollowRepository,
    private userRepo: UserRepository,
    private companyRepo: CompanyRepository,
    private chatRepo: ChatRepository,
    private notificationPreferenceService: NotificationPreferenceService
  ) { }
  async handle({
    type,
    actorId,
    actorType,
    entityId,
    entityType,
    metadata
  }: {
    type: string;
    actorId: string;
    actorType: any;
    entityId: string;
    entityType: any;
    metadata: Record<string, any>;
  }) {
    const pushNotificationObject: any = {}
    let notificationLabel = "product_updates";

 
    const activity = await this.activityRepo.createActivity({
      type,
      actorId,
      actorType,
      entityId,
      entityType,
      metadata
    });
    let channel: NotificationChannel = NotificationChannel.APP;
    let recipientIds: Map<string, RecipientType> = new Map();

    if (type === "ENTITY_FOLLOWED") {
      recipientIds.set(entityId, entityType as RecipientType);

      pushNotificationObject.target = metadata?.displayName
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'ENTITY_FOLLOWED'
      pushNotificationObject.title = `${metadata?.displayName} started following you`
      pushNotificationObject.message = `Click to follow back`
      
      notificationLabel = "new_followers";
    }

    if (type === "POST_CREATED" && entityType === "POST") {
      const followers = await this.followRepo.getFollowers(actorId);
      followers.forEach((f) => {
        if (f.followerUserId) {
          recipientIds.set(f.followerUserId, RecipientType.USER);
        } else if (f.followerCompanyId) {
          recipientIds.set(f.followerCompanyId, RecipientType.COMPANY);
        }
      });
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'POST_CREATED'
      pushNotificationObject.title = `${metadata?.displayName} published a new post`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "new_content";
    }

    if (type === "POST_MENTIONED" && entityType === "POST") {
      const mentions = await this.postRepo.findMentionsByPostId(entityId);
      mentions.forEach((m) => {
        if (m.mentionedToId) {
          recipientIds.set(m.mentionedToId, RecipientType.USER);
        }
      });
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'POST_MENTIONED'
        pushNotificationObject.title = `${metadata?.displayName} mentioned you in a post`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "mentions";
    }
    if (type === "LIKE" && entityType === "POST") {
      const post = await this.postRepo.findPostById(entityId);
      if (post && post.postedForId) {
        recipientIds.set(post.postedForId, RecipientType.COMPANY);
      } else if (post && post.authorId) {
        recipientIds.set(post.authorId, RecipientType.USER);
      }
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'POST_LIKE'
      pushNotificationObject.title = `${metadata?.displayName} applauded your post`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "likes";
    }

    if (type === "COMMENT" && entityType === "POST") {
      const post = await this.postRepo.findPostById(entityId);
      if (post && post.postedForId) {
        recipientIds.set(post.postedForId, RecipientType.COMPANY);
      } else if (post && post.authorId) {
        recipientIds.set(post.authorId, RecipientType.USER);
      }
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'POST_COMMENTED'
      pushNotificationObject.context = {
        commentId: metadata.commentId,
      }
      pushNotificationObject.title = `${metadata?.displayName} commented on your post`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "comments";
    }
    if (type === "COMMENT_REPLY" && entityType === "COMMENT") {
      const comment = await this.postRepo.findCommentById(entityId);
      if (comment && comment.authorUserId) {
        recipientIds.set(comment.authorUserId, RecipientType.USER);
      } else if (comment && comment.authorCompanyId) {
        recipientIds.set(comment.authorCompanyId, RecipientType.COMPANY);
      }
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'COMMENT_REPLY'
      pushNotificationObject.context = {
        commentId: metadata.commentId,
      }
      pushNotificationObject.title = `${metadata?.displayName} replied to your comment`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "comments";
    }
    if (type === "COMMENT_MENTIONED" && entityType === "COMMENT") {
      const commentMentions = await this.postRepo.findCommentMentioned(entityId);

      if (commentMentions && commentMentions.length > 0) {
        for (const mention of commentMentions) {
          if (mention.mentionedToType === MentionEntityType.USER) {
            recipientIds.set(mention.mentionedToId, RecipientType.USER);
          } else if (mention.mentionedToType === MentionEntityType.COMPANY) {
            recipientIds.set(mention.mentionedToId, RecipientType.COMPANY);
          }
        }
      }
      pushNotificationObject.target = metadata?.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'COMMENT_MENTIONED'
      pushNotificationObject.context = {
        commentId: metadata.commentId,
      }
      pushNotificationObject.title = `${metadata?.displayName} mentioned you in a comment`
      pushNotificationObject.message = `${metadata?.snippet}`

    }
    if (type === "CHAT_MESSAGE_CREATED" && entityType === "CHAT") {
      const chat = await this.chatRepo.findChatById(actorId, entityId);
      if (chat) {
        recipientIds.set(chat.members[0].userId, RecipientType.USER);
      }
      pushNotificationObject.target = metadata?.chatId
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'CHAT_MESSAGE_CREATED'
      pushNotificationObject.title = `${metadata?.displayName} sent you a message`
      pushNotificationObject.message = `${metadata?.snippet}`

      notificationLabel = "direct_messages";
    }

    if (type === "SYSTEM_ANNOUNCEMENT") {
      recipientIds.set(actorId, actorType as RecipientType);
    }
 
    if (type === "VERIFICATION_SUBMITTED" && entityType === "USER_VERIFICATION") {
      const notificationRecipients = await this.userRepo.findUserByQuery({
        query: {
          where: {
            RBACRoles: {
              some: {
                role: {
                  name: {
                    in: ["SUPER_ADMIN"]
                  }
                }
              }
            }
          },
          select: {
            id: true,
            username: true,
            email: true,
          }
        }
      })
      const user = await this.userRepo.findUserById(actorId);
      channel = NotificationChannel.DASHBOARD;
      for (const recipient of notificationRecipients) {
        recipientIds.set(recipient.id, RecipientType.USER);
      }
      try {
        // send email
        otpEmitter.emit("identity_verification_submitted", {
          to: notificationRecipients[0].email,
          username: user?.username ?? '',
          email: user?.email ?? '',
          link: `/verification/review/${entityId}`,
          channel: "email"
        });
      } catch (error) {
        console.error("Error sending identity verification submitted email:", error);
      }
      pushNotificationObject.target = metadata?.displayName
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'VERIFICATION_SUBMITTED'
      pushNotificationObject.title = `${metadata?.displayName} submitted Identity Verification Request`
      pushNotificationObject.message = `${metadata?.snippet}`
      notificationLabel = "account";
    }
    if (type === "VERIFICATION_REVIEWED" && entityType === "USER_VERIFICATION") {
      const user = await this.userRepo.userVerification(entityId);
      if (user) {
        recipientIds.set(user?.userId, RecipientType.USER);
      }
       pushNotificationObject.title = 'Your Identity Verification Request has been reviewed'
       pushNotificationObject.message = metadata?.reviewNote
      notificationLabel = "account";
    }

    if (type === "POST_REPOSTED" && entityType === "POST") {
      const parentPost = await this.postRepo.findPostById(metadata.originalPostId);
      if (parentPost) {
        recipientIds.set(parentPost.postedForId ?? parentPost.authorId, parentPost.postedForId ? RecipientType.COMPANY : RecipientType.USER);
      }
      console.log('parent post', recipientIds);
      notificationLabel = "new_content";
      pushNotificationObject.target = metadata.slug
      pushNotificationObject.targetType = entityType
      pushNotificationObject.type = 'POST_REPOSTED'
      pushNotificationObject.title = `${metadata.displayName} reposted your post`
      pushNotificationObject.message = `${metadata.snippet}`
    }

    if (type === "COMMENT_REMOVED" && entityType === "POST") {
      const post = await this.postRepo.findPostBySlug(metadata.slug);
      const preview = post?.content ? post.content.substring(0, 40) + "..." : "your post";
      if(post){
        recipientIds.set(metadata.receiverId, metadata.receiverType as RecipientType);
        pushNotificationObject.target = post.slug
        pushNotificationObject.targetType = "POST"  
        pushNotificationObject.type = 'COMMENT_REMOVED'
        pushNotificationObject.title = `Comment Removed`
        pushNotificationObject.message = `Your comment on "${preview}" has been removed by ${metadata.removedBy}`
        notificationLabel = "comments";
        pushNotificationObject.context = {      
          commentId: metadata.commentId,
          parentCommentId: metadata.parentCommentId,
        }
      }
    }
    //  console.log('pushNotificationObject', pushNotificationObject)
    let profileImage = null;

    if (actorType === ActorType.USER) {
      const user = await this.userRepo.findUserById(actorId);
      profileImage = user?.profileImage ?? null;
    } else if (actorType === ActorType.COMPANY) {
      const company = await this.companyRepo.findCompanyById(actorId);
      profileImage = company?.logo ?? null;
    }

    const extras = { 
      target: pushNotificationObject.target, 
      targetType: pushNotificationObject.targetType,
      type: pushNotificationObject.type,
      context: pushNotificationObject.context,
      profileImage: profileImage,
    };

    console.log('recipientIds', recipientIds)

    for (const recipientId of recipientIds) {
      if (recipientId[0] === actorId) continue;

      const settings = await this.notificationRepo.getUserSettings(
        recipientId[0],
        recipientId[1]
      );
      const settingsMap = new Map(
        settings.map(s => [s.notificationType.key, s.enabled])
      );

      const shouldDeliver = await this.notificationPreferenceService.shouldDeliverNotification(
        notificationLabel,
        settingsMap
      );
      console.log('before notifications')
      await this.notificationRepo.createNotification({
        activityId: activity.id,
        recipientId: recipientId[0],
        recipientType: recipientId[1],
        channel: channel as any,
        suppressed: !shouldDeliver || false
      });
      const notificationCount = await this.notificationRepo.notificationCount(
        recipientId[0],
        channel as any
      );
       if(shouldDeliver){
        await pubsub.publish(`${NEW_NOTIFICATION}_${recipientId[0]}`, {
          newNotification: {
            count: notificationCount.count,
          },
        });
        await sendPushNotification(
          recipientId[0],
          recipientId[1] === RecipientType.USER
            ? PushSubscriptionEntityType.USER
            : PushSubscriptionEntityType.COMPANY,
          pushNotificationObject.title,
          pushNotificationObject.message,
          extras);
       }
    }
  }
}
