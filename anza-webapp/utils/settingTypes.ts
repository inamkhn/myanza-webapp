// --- types for change password mutation ---
export interface ChangePasswordInput {
    oldPassword: string;
    newPassword: string;
  }
  
  export interface ChangePasswordResponse {
    changePassword: {
      message: string;
      success: boolean;
    };
  }
  
  export interface ChangePasswordVariables {
    input: ChangePasswordInput;
  }
  
  // types/trashedPosts.ts
export interface Author {
  name: string;
  profileImage: string;
  username: string;
  location?: string
}

export interface Post {
  id: string;
  content: string;
  createdAt: string;
  deletedAt: string;
  author: Author;
  images: {
    id: string;
    thumbnailUrl: string
  }[]
}

export interface TrashedPostsResponse {
  trashedPosts: {
    hasMore: boolean;
    nextCursor: string | null;
    posts: Post[];
  };
}

// ✅ Variables type (the inputs you pass into the mutation)
export interface RestorePostsVars {
  postIds: string[];
};

// ✅ Response type (the shape of data returned from the server)
export interface RestorePostsData  {
  restorePosts: {
    postIds: string[];
    success: boolean;
  };
};

// Delete permanently Types 
export interface DeletePostData {
  deletePostsPermanently: {
    postIds: string[];
    success: boolean;
  }
}

// Change Email Types
export interface ChangeEmailResponse {
  changeEmail: {
    success: boolean;
    message: string;
    newEmail: string | null;
  };
}

export interface ChangeEmailVariables {
  email: string;
  password: string;
}
// Verify new email Types
export interface VerifyEmailResponse {
  verifyEmailChange: {
    success: boolean;
    message: string;
    newEmail: string | null;
  };
}

export interface VerifyEmailVars {
  otp: string;
}

// Notification Settings Types (nested structure from API)
export interface NotificationSetting {
  id: string;
  label: string;
  description: string;
  muted: boolean;
  disabledByParent: boolean;
  children?: NotificationSetting[];
  __typename?: string;
}

// GraphQL Response
export interface GetNotificationSettingsResponse {
  notificationSettings: NotificationSetting[];
}

// Update Notification Settings Input
export interface UpdateNotificationSettingsInput {
  notificationTypeId: string;
}

// Update Notification Settings Response (matches updateNotificationSetting mutation)
export interface UpdateNotificationSettingNode {
  id: string;
  label: string;
  description: string;
  muted: boolean;
  disabledByParent: boolean;
  children?: UpdateNotificationSettingNode[];
}

export interface UpdateNotificationSettingsResponse {
  updateNotificationSetting: {
    success: boolean;
    notificationTypeId: string;
    enabled: boolean;
    node: UpdateNotificationSettingNode;
  };
}

// Deactivate Account Types
export interface DeactivateAccountResponse {
  deactivateAccount: {
    success: boolean;
    message: string;
  };
}

export interface DeactivateAccountVariables {
  password?: string;
  deleteAccount?: boolean;
  token?: string;
}

export interface ConfirmAccountDeactivationResponse {
  confirmAccountDeactivation: {
    success: boolean;
    message: string;
  };
}

export interface ConfirmAccountDeactivationVariables {
  token: string;
}

// Update Profile Types
export interface UpdateProfileResponse {
  updateUserProfile: {
    success: boolean;
    message: string;
  };
}

export interface UpdateProfileVariables {
  username?: string;
  location: string;
  website: string;
}

// Subscribe to Push Notifications Types
export interface SubscribeToPushNotificationsResponse {
  getEntityPushSubscription: {
    status: boolean;
  };
}


// Blocked Entities Query Types (BLOCKED_ENTITIES_QUERY)
export interface BlockedUser {
  id: string;
  followers: number;
  following: number;
  profileImage: string | null;
  name: string;
  username: string;
  verifiedBadge: boolean;
  blockedAt: string;
  __typename?: "BlockedUser";
}

export interface BlockedCompany {
  id: string;
  followers: number;
  following: number;
  logo: string | null;
  displayName: string;
  name: string;
  verifiedBadge: boolean;
  /** API may return BlockedAt (capital B) */
  blockedAt?: string;
  BlockedAt?: string;
  __typename?: "BlockedCompany";
}

export type BlockedEntity = BlockedUser | BlockedCompany;

export interface BlockedEntitiesData {
  blockedEntities: {
    count: number;
    entities: BlockedEntity[];
    nextCursor: string | null;
    hasMore: boolean;
  };
}

export interface BlockedEntitiesVariables {
  cursor?: string | null;
  limit?: number | null;
}

// Legacy alias for compatibility
export type BlockedEntitiesResponse = BlockedEntitiesData;
