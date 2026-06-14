export interface SearchSuggestedProfiles {
    name: string;
    username: string;
    profileImage: string;
    verifiedBadge: boolean
    bio: string
}
export interface SearchSuggestionResult {
    nextPage: number | null;
    page: number;
    results: string[];
    profiles: SearchSuggestedProfiles[]
  }
  
  export interface SearchSuggestionVars {
    prefix: string;
    page?: number;
    limit?: number;
  }
  
  export interface SearchSuggestionResponse {
    searchSuggestions: SearchSuggestionResult;
  }

  // Variables
export interface SearchResultVars {
  query: string;
  cursor?: string | null;
  limit?: number;
}

/* =======================
   Common Reusable Types
======================= */

export interface Image {
  id: string;
  order: number;
  originalUrl: string;
  smallUrl?: string;
  mediumUrl?: string;
  largeUrl?: string;
}

export interface Author {
  name: string;
  username: string;
  profileImage: string | null;
  verifiedBadge: boolean;
}

export interface PostedFor {
  id: string;
  name: string;
  displayName: string;
  logo: string | null;
  verifiedBadge: boolean;
}

/* =======================
   Post Types
======================= */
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
    images: Image[];
    author: Author;
    postedFor?: PostedFor | null;
    isFollowing?: boolean;
    shareCount?: number,
    canFollow?: boolean;
    originalPost?: OriginalPostData;
    processed?: boolean;
    viewerCanEdit: boolean;
  }
  
  export interface PaginatedPosts {
  hasMore: boolean;
  nextCursor?: string | null;

  posts: Post[];
}

/* =======================
   Other Result Types
======================= */

export interface Topic {
  id: string;
  topic: string;
  isFollowing: boolean;
}

export interface SearchUser {
  id?: string;
  username: string;
  name: string;
  profileImage: string | null;
  verifiedBadge: boolean;
  isFollowing: boolean;
  bio: string;
}

/* =======================
   Main Response Type
======================= */

export interface SearchResultResponse {
  searchResults: {
    topics: Topic[];
    posts: PaginatedPosts;
    users: SearchUser[];
  };
}

  export interface ClearSearchSuggestion {
    clearSearchHistory: {
        success: boolean
    }
  }


  // src/utils/hashtagTypes.ts

export interface HashTag {
  name: string;
}

export interface HashTagResponse {
  hashTags: {
    hasMore: boolean;
    nextCursor: string | null;
    hashTags: HashTag[];
  };
}

export interface HashTagVars {
  prefix?: string;
  nextCursor?: string | null;
  limit?: number;
}


export interface SearchTopicsVars {
  query: string;
  cursor?: string | null;
  limit?: number;
}
export interface SearchTopicsData {
  searchTopic: {
    hasMore: boolean;
    nextCursor: string | null;
    topics: Topic[];
  };
}

export interface SearchUsersVars {
  query: string;
  cursor?: string | null;
  limit?: number;
}
export interface SearchUsersData {
  searchUsers: {
    hasMore: boolean;
    nextCursor: string | null;
    users: SearchUser[];
  };
}

// Toggle Topic Follow Mutation
export interface ToggleTopicFollowVars {
  topic: string;
}
export interface ToggleTopicFollowResponse {
  toggleTopicFollow: {
    following: boolean;
    message: string;
    topic: string;
  };
}