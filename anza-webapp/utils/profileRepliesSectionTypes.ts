import { EntityType } from "./enum";

export interface AuthorUser {
    name: string;
    username: string;
    profileImage?: string | null;
    verifiedBadge: boolean;
  }
  
  export interface AuthorCompany {
    id: string;
    name: string;
    displayName: string;
    logo?: string | null;
    verifiedBadge: boolean;
  }
  
  export interface Media {
    id?: string;
    order: number;
    originalUrl: string;
    preview?: string | null;
  }
  
  export interface Image {
    originalUrl?: string;
    smallUrl?: string;
    mediumUrl?: string;
    largeUrl?: string;
  }

  export interface Comment {
    id: string;
    content: string;
    createdAt: string;
    liked: boolean;
    likesCount: number;
    repliesCount: number;
    parentId?: string | null;
    postId: string;
  
    authorUser?: AuthorUser | null;
    authorCompany?: AuthorCompany | null;
  
    media?: Media[];
  }

  export interface OriginalPost {
    id: string;
    content: string;
    location?: string;
    createdAt: string;
  
    author: AuthorUser;
  
    images?: Image[];
  
    postedFor?: {
      id: string;
      name: string;
      displayName: string;
      logo?: string | null;
      verifiedBadge: boolean;
    } | null;
  
    slug: string;
  }
  
  export interface Post {
    id: string;
    content: string;
    location?: string;
    slug: string;
    createdAt: string;
  
    author: AuthorUser;
  
    commentsCount: number;
    liked: boolean;
    likesCount: number;
  
    images?: Image[];
  
    postedFor?: {
      id: string;
      name: string;
      displayName: string;
      logo?: string | null;
      verifiedBadge: boolean;
    } | null;
  
    originalPost?: OriginalPost | null;
  }

  export interface ProfileReplyItem {
    comment: Comment;
    parentComment?: Comment | null;
    post: Post;
  }

  export interface ProfileRepliesResponse {
    profilePostReplies: {
      hasMore: boolean;
      nextCursor: string | null;
      replies: ProfileReplyItem[];
    };
  }

  export interface ProfileRepliesVariables {
    entityId?: string;
    entityType?: EntityType;
    cursor?: string | null;
    limit?: number;
  }
  