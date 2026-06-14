export interface CreateCollectionVariables {
  name: string;
  description?: string | null;
}

export interface CreateCollectionResponse {
  createCollection: {
    id: string;
    name: string;
    posts: string[]; // or change according to your backend type
  };
}
export interface CollectionItem {
  id: string;
  name: string;
  posts: string[]; // adjust if posts is not an array of string IDs
  description: string;
}

export interface GetCollectionsResponse {
  collections: {
    collections: CollectionItem[];
    hasMore: boolean;
    nextCursor: string | null;
  };
}

export interface GetCollectionsVariables {
  cursor?: string | null;
  limit?: number | null;
}

// Subscription: new collection created
export interface CollectionAddedPayload {
  id: string;
  name: string;
  description: string | null;
  posts: number;
  createdAt: string;
}

export interface CollectionAddedResponse {
  collectionAdded: CollectionAddedPayload;
}

export interface CollectionAddedVars {
  entityId: string;
  entityType: string;
}

// Subscription: collection post count updated
export interface CollectionUpdatedPayload {
  collectionId: string;
  posts: number;
}

export interface CollectionUpdatedResponse {
  collectionUpdated: CollectionUpdatedPayload;
}

export interface CollectionUpdatedVars {
  collectionId: string;
}

export interface SavedPostCollection {
  id: string;
  name: string;
  posts: string[];
}

export interface SavedPostAuthor {
  name: string;
  profileImage: string | null;
  username: string;
  verifiedBadge: boolean;
}

export interface SavedPostImage {
  smallUrl: string;
}

export interface SavedPostData {
  id: string;
  content: string;
  slug: string;
  images: SavedPostImage[];
  author: SavedPostAuthor;
}

export interface SavedPostItem {
  id: string;
  createdAt: string;
  post: SavedPostData;
  collection: SavedPostCollection | null;
}

export interface GetSavedPostsResponse {
  savedPosts: {
    hasMore: boolean;
    nextCursor: string | null;
    savedPosts: SavedPostItem[];
  };
}

export interface GetSavedPostsVariables {
  cursor?: string | null;
  limit?: number | null;
}

// --- Save Post Types ---
export interface SavePostResponse {
  savePost: {
    postId: string;
    success: boolean;
  };
}

export interface SavePostVariables {
  postId: string;
}
// -------------------------------------------------------------
// SAVE POST TO EXISTING COLLECTION
// -------------------------------------------------------------
export interface SaveToExistingCollectionResponse {
  addPostToCollection: {
    collection: {
      id: string;
      name: string;
      posts: string[]; // or SavedPostData[] depending on backend
      __typename?: string;
    };
    __typename?: string;
  };
}

export interface SaveToExistingCollectionVariables {
  savedPostId: string;
  collectionId: string;
}

// ===============================
// REMOVE COLLECTION MUTATION TYPES
// ===============================

export interface RemoveCollectionVariables {
  collectionId: string;
}

export interface RemoveCollectionResponse {
  deleteCollection: {
    collectionId: string;
    message: string;
    success: boolean;
  };
}
// ==============================
// EDIT COLLECTION TYPES
// ==============================

export interface EditCollectionResponse {
  editCollection: {
    id: string;
    name: string;
    posts: number;
    __typename?: string;
  };
}

export interface EditCollectionVariables {
  collectionId: string;
  name?: string;
  description?: string;
}

// -----------------------------
// REMOVE SAVED POST TYPES
// -----------------------------

export interface RemoveSavedPostResponse {
  removeSavedPost: {
    message: string;
    success: boolean;
  };
}

export interface RemoveSavedPostVariables {
  savedPostId: string;
}
// ================================
// REMOVE POST FROM COLLECTION
// ================================
export interface RemovePostFromCollectionResponse {
  removePostFromCollection: {
    status: boolean; // e.g. "success"
  };
}

export interface RemovePostFromCollectionVariables {
  savedPostId: string;
  collectionId: string;
}

// ================================
// GET COLLECTION ITEMS TYPES
// ================================
export interface GetCollectionItemsResponse {
  collectionItems: {
    hasMore: boolean;
    nextCursor: string | null;
    savedPosts: SavedPostItem[];
  };
}

export interface GetCollectionItemsVariables {
  collectionId: string;
  cursor?: string | null;
  limit?: number | null;
}
