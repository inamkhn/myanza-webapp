// utils/notification.ts

import { ActorType } from "./enum";

export interface NotificationActor {
    id: string;
    profileImage?: string;
    username: string;
    name: string
    verifiedBadge?: boolean
  }
  
  export interface NotificationActivity {
    actorUser: NotificationActor;
    actorType: ActorType;
    createdAt: string;
    entityId: string;
    entityType: string;
    type: string;
    id: string;
    metadata: {
      postId: string
      snippet: string
      slug: string
      chatId?: string
      username?: string
      status?: string
      reviewNote: string
    }
    comment: {
      post: {
        slug: string
      }
    };
    post: {
      slug: string
    }
    company: {
      displayName: string
      id: string
      logo: string
      name: string
      verifiedBadge?: boolean
    }
    invitationStatus: string
    role: string
  }
  
  export interface NotificationItem {
    id: string;
    createdAt: string;
    recipientId: string;
    read: boolean;
    activity: NotificationActivity;
  }
  
  export interface GetNotificationsResponse {
    getNotifications: {
      hasMore: boolean;
      nextCursor: string | null;
      totalCount: number;
      items: NotificationItem[];
    };
  }

  export interface CompanyNotification {
    id: string;
    name: string;
    displayName: string;
    logo: string;
  }

  // Notification accept and decline mutation type
  export type InviteStatus = "ACCEPTED" | "REJECTED";

export interface HandleInvitationResponse {
  handleInvitation: {
    company: {
      id: string;
      logo: string | null;
      name: string;
    };
    status: InviteStatus;
  };
}

export interface HandleInvitationVariables {
  companyId: string;
  status: InviteStatus;
}

export interface DeleteNotificationsResponse {
  deleteNotifications: {
    success: boolean;
    notificationIds: string[];
  };
}

export interface DeleteNotificationsVariables {
  notificationIds: string[];
}

  