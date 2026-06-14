// types.ts

import { Interface } from "readline";
import { FaceAngle, FeedbackCategory, identityVerification, VeerificationDocumentType, VerificationAttemptType } from "./enum";

export interface PostData {
    id: string;
    user: {
      name: string;
      location: string;
      avatar: string;
    };
    content: string;
    postImage: string;
    likes: number;
    comments: number;
    shares: number;
    timeAgo: string;
  }

  export interface Author {
    id: string;
    name: string;
    profileImage: string | null;
    username: string;
    verifiedBadge: boolean;
    location?: string;
    bio?: string | null
  }

  /** Post media image (feed/post detail). Use this for Post.images and subscriptions. */
  export interface PostImage {
    id: string;
    largeUrl: string;
    mediumUrl: string;
    smallUrl: string;
    order: number;
    orientation?: "PORTRAIT" | "LANDSCAPE" | "SQUARE";
    originalUrl?: string;
    thumbnailUrl?: string;
    preview?: string | null;
    status?: string;
  }
  
  export interface Image {
    originalUrl: string;
    extension: string;
    largeUrl: string;
    mediumUrl: string;
    smallUrl: string;
    order: number;
    orientation: 'PORTRAIT' | 'LANDSCAPE' | 'SQUARE';
    thumbnailUrl: string;
  }
  export interface OriginalPostData {
    id: string;
    content: string;
    location?: string;
    slug: string;
    createdAt: string;
    author: Author;
    images: Image[];
    liked?: boolean;
    likesCount?: number;
    commentsCount?: number;
    processed?: boolean;
    repostsCount?: number;
    postedFor?: PostedFor | null;
    canFollow?: boolean;
  }
  
  export interface Post {
    id: string;
    originalPostUnavailable: boolean;
    originalPostUnavailableMessage: string | null;
    slug: string;
    content: string;
    location?: string;
    createdAt: string;
    liked: boolean;
    likesCount: number,
    repostsCount: number;
    commentsCount: number;
    images: PostImage[];
    author: Author;
    postedFor?: PostedFor | null;
    isFollowing?: boolean;
    shareCount?: number,
    canFollow?: boolean;
    originalPost?: OriginalPostData;
    processed?: boolean;
    visibility?: string;
  }
  
  export interface PostsData {
    personalizedFeed: {
      hasMore: boolean;
      nextCursor: string | null;
      posts: Post[];
    };
  }
  
    export interface PostsVars {
      limit?: number;
      cursor?: string | null;
    }

    export interface SearchPostsVars {
      query: string;
      cursor?: string | null;
      limit?: number;
    }
    export interface SearchPostsData {
      searchPosts: {
        hasMore: boolean;
        nextCursor: string | null;
        posts: Post[];
      };
    }
  
 

  export interface ProfileData {
    profile: UsersProfile | CompanyProfile;
  }


  export const isUserProfile = (
    profile: UserProfile | CompanyProfile | null
  ): profile is UserProfile => {
    return !!profile && "username" in profile;
  };

  export interface UsersProfile {
    __typename?: "UserProfile";
    bio: string | null;
    companies: {
      displayName: string;
      id: string;
      logo: string;
      name: string;
      verifiedBadge: boolean
    }[];
    coverImage: string | null;
    createdAt: string;
    email: string;
    followers: number;
    following: number;
    id: string;
    location: string | null;
    name: string;
    profileImage: string | null;
    roles: string[];
    username: string;
    verifiedBadge: boolean;
    website: string | null;
    identityVerificationStatus: identityVerification;
  }

  export interface CompanyProfile {
    __typename?: "CompanyProfile";
    id: string;
    name: string;
    email: string;
    displayName: string;
    verifiedBadge: boolean;
    logo: string | null;
    coverImage: string | null;
    type: string;
    status: string;
    description: string | null;
    website: string | null;
    location: string | null;
    user: {
      id: string;
      name: string;
      profileImage: string | null;
      username: string;
      verifiedBadge: boolean
    };
    followers: number;
    following: number;
    profileImage?: string 
    createdAt?: string
    username?: string
  }

  export interface AuthorCompany {
    id: string;
    displayName: string;
    logo: string | null;
    name: string;
    verifiedBadge: boolean;
  }
  // Comment Types
// Toggle Like Comment Response
  export interface ToggleLikeCommentResponse {
    toggleCommentLike: {
      likeCount: number;
      liked: boolean;
      message: string;
      success: boolean;
    };
  }
  
  export interface ToggleLikeCommentVars {
    commentId: string;
  }

  // Comment Like Subscription Response
  export interface CommentLikeSubscriptionResponse {
    commentLikeToggled: {
      likeCount: number;
      liked: boolean;
    };
  }
  
  export interface CommentLikeSubscriptionVars {
    commentId: string;
  }
  
  
  export interface Comment {
    id: string;
    postId: string;
    content: string;
    isDeleted: boolean;
    createdAt: string;
    parentId: string | null;
    repliesCount: number;
    likesCount: number
    replies: [];
    authorUser: Author;
    authorCompany?: AuthorCompany;
    media: CommentMedia[]
    liked?: boolean | null;
  }
  export interface AddCommentResponse {
    addComment: Comment;
  }
  export interface CommentMedia {
    order: number
    originalUrl: string
    preview: string
  }
  
  export interface GetPostCommentsData {
    getPostComments: {
      comments: Comment[];
      hasMore: boolean;
      nextCursor: string
    };
  }
  
  export interface GetPostCommentsVars {
    postId: string;
    cursor?: string | null;
    limit?: number;
  }

  // Single mention suggestion
export interface MentionSuggestion {
  __typename: "MentionSuggestion";
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
  verifiedBadge: boolean;
}


// GraphQL response type
export interface SearchUsersForMentionResponse {
  searchUsersForMention: MentionSuggestion[];
}

// Variables type for the query
export interface SearchUsersForMentionVars {
  query: string;
  limit: number;
}

// Another User Get Response Type
// export interface PublicUser {
//   __typename: "PublicUser";
//   id: string;
//   username: string;
//   name: string;
//   bio: string | null;
//   location: string | null;
//   profileImage: string | null;
//   coverImage: string | null;
//   verified: boolean;
//   website: string | null;
//   followers: number;
//   following: number;
//   createdAt: string;
//   isFollowing: boolean;
// }

// Variables type
export interface GetUserVars {
  username: string;
}

// Get Entity Response Type
export interface PublicUser {
  __typename: "PublicUser";
  id: string;
  username: string;
  name?: string;
  bio?: string;
  location?: string;
  profileImage?: string;
  coverImage?: string;
  verifiedBadge: boolean;
  website?: string;
  followers: number;
  following: number;
  isFollowing: boolean;
  createdAt: string;
  isBlockedByMe: boolean;
  isBlockedByEntity: boolean;
}

export interface PublicCompany {
  __typename: "PublicCompany";
  id: string;
  displayName: string;
  bio?: string;
  location?: string;
  profileImage?: string;
  coverImage?: string;
  verifiedBadge: boolean;
  website?: string;
  followers: number;
  following: number;
  isFollowing: boolean;
  createdAt: string;
  isBlockedByMe: boolean;
  isBlockedByEntity: boolean;
}

export type EntityUnion = PublicUser | PublicCompany;

export interface GetEntityResponse {
  getEntity: EntityUnion;
}

export interface GetEntityVars {
  searchKey: string;
  entityType?: "USER" | "COMPANY";
}

// Toggle Follow 
export type EntityType = "USER" | "COMPANY"; 

// Response Type
export interface FollowUserResponse {
  toggleFollow: {
    isFollowing: boolean;
    __typename?: string;
  };
}

// Variables Type
export interface FollowUserVars {
  targetId: string;
  targetType: EntityType;
}

// User Info for Profile
export interface UserProfile {
  email: string;
  id: string;
  name: string;
  location: string | null;
  profileImage: string;
  username: string;
  verifiedBadge: boolean;
  bio: string,
  coverImage: string,
  website: string,
  roles: string[],
  followers: number,
  following: number,
  createdAt: string
  };

  // Liked Subscription Types
  export interface PostLikedData {
    postLikeToggled: {
      liked: boolean;
      likedBy: string;
      likeCount: number;
    };
  }
  export interface ToggleLikePostResponse {
  toggleLikePost: {
    likeCount: number;
    liked: boolean;
    message?: string;
    success?: boolean;
  };
}

export interface ToggleLikePostVars {
  postId: string;
}

  // Profile Media Types
  export interface MediaImage {
    id: string;
    order: number;
    largeUrl: string;
    mediumUrl: string;
    smallUrl: string;
  };

  interface MediaItem  {
    images: MediaImage[];
  };

  export interface ProfileMediaVars {
    entityId?: string;
    entityType?: string;
    limit?: number;
    cursor?: string | null;
  }

  export interface ProfileMediaData {
    profilePostMedia: {
      hasMore: boolean;
      nextCursor: string | null;
      items: MediaItem[];
    };
  }

  // Profile Login User Post Types

  export interface MyPostsData {
    myPosts: {
      hasMore: boolean;
      posts: Post[];
    };
  }

  export interface PostedFor {
    displayName: string;
    logo: string | null;
    name: string;
    id: string;
  }
  
  export interface Post {
    id: string;
    originalPostUnavailable: boolean;
    originalPostUnavailableMessage: string | null;
    slug: string;
    content: string;
    location?: string;
    createdAt: string;
    liked: boolean;
    likesCount: number;
    repostsCount: number;
    commentsCount: number;
    images: PostImage[];
    author: Author;
    postedFor?: PostedFor | null;
    isFollowing?: boolean;
    shareCount?: number;
    canFollow?: boolean;
    /** When false or undefined, post is still processing (visible only to owner until true). */
    processed?: boolean;
    visibility?: string;
  }

  // Post media processing subscription (one image finished)
  export interface PostMediaProcessedMedia {
    id: string;
    order: number;
    orientation?: string;
    originalUrl?: string | null;
    largeUrl?: string | null;
    mediumUrl?: string | null;
    smallUrl?: string | null;
    thumbnailUrl?: string | null;
    status?: string | null;
  }
  export interface PostMediaProcessedData {
    postMediaProcessed: {
      postId: string;
      index: number;
      status: string;
      media: PostMediaProcessedMedia;
    };
  }
  export interface PostMediaProcessedVars {
    postId: string;
  }

  // Post fully processed subscription (all media done)
  export interface PostProcessedData {
    postProcessed: {
      postId: string;
      processed: boolean;
    };
  }
  export interface PostProcessedVars {
    postId: string;
  }
  
  export interface MyPostsVars {
    limit?: number;
    cursor?: string;
  }

  // Vars for another user
export interface UserPostsVars extends MyPostsVars {
  userId: string;
}

// Data responses
export interface MyPostsData {
  myPosts: {
    hasMore: boolean;
    posts: Post[];
  };
}

export interface UserPostsData {
  userPosts: {
    hasMore: boolean;
    nextCursor?: string;
    posts: Post[];
  };
}

// Profile Posts Query Types (new unified API)
// API Response Types (raw structure from GraphQL)
export interface ProfilePostAuthor {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
  verifiedBadge: boolean;
}

export interface ProfilePostImage {
  id?: string;
  order?: number;
  status?: string;
  preview?: string | null;
  orientation?: string;
  thumbnailUrl?: string | null;
  largeUrl?: string;
  mediumUrl?: string;
  smallUrl?: string;
  originalUrl?: string;
}

export interface ProfilePostPostedFor {
  id: string;
  name: string;
  displayName: string;
  logo?: string | null;
  verifiedBadge: boolean;
}

export interface ProfileOriginalPost {
  id: string;
  author: ProfilePostAuthor;
  content: string;
  location?: string;
  createdAt: string;
  images?: ProfilePostImage[];
  postedFor?: ProfilePostPostedFor | null;
  processed?: boolean;
  slug: string;
}

export interface ProfilePostItem {
  id: string;
  slug: string;
  content: string;
  location?: string;
  createdAt: string;
  author: ProfilePostAuthor;
  commentsCount: number;
  shareCount: number;
  liked: boolean;
  likesCount: number;
  repostsCount: number;
  images?: ProfilePostImage[];
  processed?: boolean;
  originalPost?: ProfileOriginalPost | null;
  postedFor?: ProfilePostPostedFor | null;
}

export interface ProfilePostsResponse {
  profilePosts: {
    hasMore: boolean;
    nextCursor: string | null;
    posts: ProfilePostItem[];
  };
}

export interface ProfilePostsVariables {
  entityId?: string;
  entityType?: string;
  cursor?: string | null;
  limit?: number;
}

  // Subscription payload
export interface FollowUpdated {
  isFollowing: boolean;
  followingCount: number;
  followingUserId: string;
  followerCount: number;
}

// Subscription response type
export interface FollowUpdatedResponse {
  followUpdated: FollowUpdated;
}

// Subscription variables
export interface FollowUpdatedVars {
  followingUserId: string;
}


// Trending post Types
export interface TrendingPost {
  trendingPosts: {
    content: string
    slug: string
    createdAt: string
    author : {
      username: string
      id: string
    }
  }[]
}

export interface TrendingPostVars {
  limit: number;
}

export interface SinglePostType {
  post: Post | null;
  originalPostUnavailable: boolean;
  originalPostUnavailableMessage: string | null;
  originalPost: OriginalPostData | null
}

export interface SharedPostType {
  sharePost: Post | null;
}
export interface SharedPostVars {
  slug: string;
  sig?: string;
}

// Repost Post Types

export interface RepostInput {
  postId: string;
  content?: string;
  visibility?: string;
  files?: File[];
}

export interface RepostResponse {
  repost: {
    author: {
      name: string;
      username: string;
      profileImage?: string | null;
      id: string;
    };
    commentsCount: number;
    content: string;
    createdAt: string;
    id: string;
    images: {
      id?: string;
      largeUrl?: string | null;
      mediumUrl?: string | null;
      smallUrl?: string | null;
      order: number;
      orientation: string;
      originalUrl?: string | null;
      thumbnailUrl?: string | null;
      preview?: string | null;
      status?: string;
    }[];
    liked: boolean;
    likesCount: number;
    repostsCount: number;
    slug: string;
    processed?: boolean | null;
  };
}

// --- Types for MY_FOLLOWERS query ---

export interface MyFollowersVars {
  verified?: boolean;
  entityId?: string;
  entityType?: EntityType;
  cursor?: string;
  limit?: number;
}

export interface MyFollowingVars {
  entityId?: string;
  entityType?: EntityType;
  limit?: number;
  cursor?: string;
}

export interface MyFollowersEdge {
  company?: {
    id: string;
    name: string;
    logo: string | null;
    verifiedBadge: boolean;
    isFollowing: boolean;
    description: string | null;
    canFollow: boolean;
  };
  user?: {
    id: string;
    username: string;
    name: string;
    profileImage: string | null;
    verifiedBadge: boolean;
    isFollowing: boolean;
    bio: string | null;
    canFollow: boolean;
  };
}

export interface MyFollowersResponse {
  entityFollowers: {
    hasMore: boolean;
    nextCursor: string | null;
    edge: MyFollowersEdge[];
  };
}

export interface MyFollowingEdge {
  user?: {
    id: string;
    username: string;
    name: string;
    profileImage: string | null;
    verifiedBadge: boolean;
    isFollowing: boolean;
    bio: string | null;
    canFollow: boolean;
  };
  company?: {
    id: string;
    name: string;
    logo: string | null;
    verifiedBadge: boolean;
    isFollowing: boolean;
    description: string | null;
    canFollow: boolean;
  };
}

// Following response
export interface MyFollowingResponse {
  entityFollowings: {
    hasMore: boolean;
    nextCursor: string | null;
    edge: MyFollowingEdge[];
  };
}

// Post Likes (who liked a post) - for Likes Detail Popup
export interface PostLikeUser {
  __typename?: "PostLikeUser";
  id: string;
  name: string;
  username: string;
  profileImage: string | null;
  verifiedBadge: boolean;
  isFollowing: boolean;
  entityType: string;
  location: string | null;
  bio?: string | null;
}

export interface PostLikeCompany {
  __typename?: "PostLikeCompany";
  id: string;
  name: string;
  displayName?: string | null;
  logo: string | null;
  verifiedBadge: boolean;
  isFollowing: boolean;
  entityType: string;
  location: string | null;
  bio?: string | null;
}

export type PostLikeItem = PostLikeUser | PostLikeCompany;

export function isPostLikeUser(
  item: PostLikeItem,
): item is PostLikeUser {
  return "username" in item;
}

export interface GetPostLikesResponse {
  postLikes: {
    hasMore: boolean;
    likes: PostLikeItem[];
  };
}

export interface GetPostLikesVars {
  postId: string;
  query?: Record<string, unknown> | null;
  cursor?: string | null;
  limit?: number;
}

// Topics Types
export interface Topic {
  id: string;
  topic: string;
  score: number;
  isFollowing: boolean;
  followers: number;
}

export interface MyTopicsResponse {
  followedTopics: {
    hasMore: boolean;
    nextCursor: string | null;
    topics: Topic[];
  };
}

export interface MyTopicsVars {
  cursor?: string;
  limit?: number;
}

// --- Replies Types ---

export interface MyRepliesData {
  myReplies: {
    hasMore: boolean;
    nextCursor?: string;
    replies: Reply[];
  };
}

export interface UserRepliesData {
  userReplies: {
    hasMore: boolean;
    nextCursor?: string;
    replies: Reply[];
  };
}

export interface CommentType {
  authorUser: Author;
  authorCompany?: AuthorCompany;
  content: string;
  isDeleted: boolean;
  createdAt: string;
  id: string;
  repliesCount: number;
  likesCount: number
  postId: string;
  media: CommentMedia[]
  liked?: boolean | null;
}

export interface Reply {
  post: Post;
  comment: CommentType;
  parentComment?: CommentType | null;
}

export interface ReplyPost {
  id: string;
  slug: string;
  content: string;
  createdAt: string;
  liked: boolean;
  likesCount: number;
  repostsCount: number;
  commentsCount: number;
  images: Image[];
  author: Author;
  originalPost?: OriginalPostData;
}


// subscription variables
export interface NotificationCountVars {
  userId?: string;
}

// subscription response
export interface NotificationCountResponse {
  newNotification: {
    count: number;
  };
}
export interface NotificationCountQuery {
  notificationsCount: {
    count: number
  }
}

// Delete post Mutation Types
export interface DeletePostResponse  {
  deletePost: {
    success: boolean;
    postId: string;
  };
};

export interface DeletePostVars  {
  postId: string;
};

// Follow Suggestions Query types
export interface GetFollowSuggestion {
  followSuggestions: {
    name: string;
    profileImage: string;
    username: string;
    id: string;
    verifiedBadge: boolean;
  }[]
}

export interface GetFollowSuggestionsVar {
  limit: number
}

// ----------------------
// 🔹 Post Comment Subscription Types
// ----------------------
export interface PostCommentedAuthor {
  id: string;
  name: string;
  profileImage?: string | null;
  username: string;
  verifiedBadge: boolean;
}

export interface PostCommentedMedia {
  id: string;
  preview?: string | null;
  originalUrl?: string | null;
}

export interface PostCommentedData {
  postCommented: {
    authorUser: PostCommentedAuthor;
    authorCompany?: AuthorCompany;
    content: string;
    createdAt: string;
    id: string;
    media: PostCommentedMedia[];
    parentId?: string | null;
    postId: string;
    repliesCount: number;
  };
}

// ----------------------
// 🔹 Post Comment Replied Subscription Types
// ----------------------
export interface PostCommentRepliedData {
  postCommentReplied: {
    author: PostCommentedAuthor;
    content: string;
    createdAt: string;
    id: string;
    media: PostCommentedMedia[];
    parentId?: string | null;
    postId: string;
    repliesCount: number;
  };
}


// Block User or Company Mutation Types
// Block entity mutation types
export type TargetType = "USER" | "COMPANY";

export interface BlockEntityResponse {
  blockEntity: {
    id: string;
    blockerType: string;
    blockerId: string;
    targetType: TargetType;
    targetId: string;
    createdAt: string;
  };
}

export interface BlockEntityVars {
  targetId: string;
  targetType: TargetType;
}

// Unblock entity mutation types
export interface UnblockEntityResponse {
  unblockEntity: {
    targetId: string;
    targetType: TargetType;
    blocked: boolean;
  };
}

export interface UnblockEntityVars {
  targetId: string;
  targetType: TargetType;
}


// Share post link Mutation Types
export interface SharePostLinkResponse {
  sharePostLink: string;
}

export interface SharePostLinkVariables {
  postId: string;
  platform: string; 
}


// Delete Comment Mutation Types
export interface DeleteCommentResponse {
  deleteComment: {
    success: boolean;
  };
}

export interface DeleteCommentVariables {
  commentId: string;
}

// Upload Verification Documents Mutation Types
// Single uploaded document
export interface VerificationDocument {
  temporaryUrl: string;
    type: string;
  }
  
  // Mutation response
  export interface UploadVerificationDocumentResponse {
    uploadVerificationDocument: {
      documents: VerificationDocument[];
      requestId: string;
      attemptType: VerificationAttemptType;
    };
  }

// Record Post Views Types
export interface PostViewEvent {
  postId: string;
  readMs: number; // Time in milliseconds spent viewing the post
}

export interface RecordPostViewsInput {
  events: PostViewEvent[]; // Array of post view events
}

export interface RecordPostViewsResponse {
  recordPostView: boolean;
}

export interface RecordPostViewsVars {
  input: RecordPostViewsInput;
}
  
  // Mutation input
  export interface UploadVerificationDocumentInput {
    cropHeight?: number | null;
    cropWidth?: number | null;
    cropX?: number | null;
    cropY?: number | null;
    file?: File | null; // IMPORTANT: File type for upload
    name?: VeerificationDocumentType | null;
    faceAngle?: FaceAngle | null;
    token?: string | null;
    requestId?: string | null;
    recovery?: string | null;
  }

  export interface UploadVerificationDocumentVariables {
    input: UploadVerificationDocumentInput;
  }

  // Submit Verification Documents Mutation Types
  export interface SubmitVerificationResponse {
    submitForVerification: {
      phrase: string;
      profileImage: string;
      username: string;
      verifiedBadge: boolean;
    };
  }

  // Verify Identity Phrase Mutation Types
  export interface VerifyIdentityResponse {
    verifyIdentity: {
      verified: boolean;
      message: string;
      deviceId?: string | null;
      ipAddress?: string | null;
      userAgent?: string | null;
    };
  }

  export interface VerifyIdentityVars {
    phrase: string;
  }

  // Verify signature (phrase → keypair → sign challenge) mutation types
  export interface VerifySignatureResponse {
    verifySignature: {
      verified: boolean;
      message: string;
    };
  }

  export interface VerifySignatureVars {
    publicKeyPem: string;
    signatureBase64: string;
    challenge: string;
  }

  // Submit Feedback Mutation Types

// Mutation variables
export interface SubmitFeedbackVariables {
  category: FeedbackCategory;
  feedback: string;
  files?: File[];
}

// Mutation response
export interface SubmitFeedbackResponse {
  addFeedback: {
    success: boolean;
    message: string;
  };
}

// Report entity Mutation Types
export interface ReportEntityResponse {
  reportEntity: {
    message: string;
  };
}
export interface ReportEntityVars {
  entityId: string;
  entityType: TargetType;
  reasonId: string;
}

// Verification Status Query Types
export interface VerificationStatusData {
  getVerificationStatus: {
    status: string;
    secretIssued?: boolean;
    message?: string;
    title?: string;
    attemptType?: VerificationAttemptType;
  };
}

// Verify Fingerprint Mutation Types
export interface VerifyFingerprintResponse {
  verifyFingerprint: {
    verified: boolean;
    message: string;
    status: boolean;
  };
}
export interface VerifyFingerprintVars {
  pubKeyFingerPrint: string;
}

 export interface CommentDeletedData {
  commentDeleted: {
    comment: string;
    commentId: string;
  };
}

export interface CommentDeletedVars {
  commentId: string;
}

