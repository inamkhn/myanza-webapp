import { gql } from "graphql-tag";

export const postTypeDefs = gql`
  scalar Upload

  enum PostMediaStatus {
    PROCESSING
    PROCESSED
    FAILED
  }
  enum PostLikeQuery {
    ALL
    USERS
    COMPANIES
  }
  type postMediaReturn {
    id: ID
    order: Int
    orientation: String
    originalUrl: String
    largeUrl: String
    mediumUrl: String
    smallUrl: String
    thumbnailUrl: String
    preview: String
    status: PostMediaStatus
  }

  type PostMediaProgress {
    postId: ID!
    index: Int!
    status: PostMediaStatus!
    media: postMediaReturn
  }

  type PostProcessed {
    postId: ID!
    processed: Boolean!
  }

  enum AccountStatus {
    ACTIVE
    DEACTIVATED
    DELETED
  }
  enum ViewerType {
    USER
    COMPANY
    GUEST
  }

  type PostLikes {
    likes: [PostLikeEntity!]!
    nextCursor: ID
    hasMore: Boolean!
  }
  type PostLikeUser {
    entityType: String!
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verifiedBadge: Boolean
    isFollowing: Boolean
    bio: String
  }
  type PostLikeCompany {
    entityType: String!
    id: ID!
    name: String!
    displayName: String!
    logo: String
    verifiedBadge: Boolean
    isFollowing: Boolean
    bio: String
  }
  union PostLikeEntity = PostLikeUser | PostLikeCompany
  type postCommentReturn {
    id: ID
    order: Int
    originalUrl: String
    preview: String
  }
  type PublicUser {
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verified: Boolean!
    verifiedBadge: Boolean!
    accountStatus: AccountStatus
  }

  type SearchUser {
    id: ID!
    username: String!
    name: String!
    bio: String
    profileImage: String
    verified: Boolean!
    verifiedBadge: Boolean!
    isFollowing: Boolean
  }

  type SearchTopic {
    id: ID!
    topic: String!
    isFollowing: Boolean!
  }
  type PostAuthor {
    id: ID!
    username: String!
  }
  type PostedFor {
    id: ID!
    name: String!
    displayName: String!
    logo: String
    verified: Boolean!
    verifiedBadge: Boolean!
    accountStatus: AccountStatus
  }

  union PublicEntity = PublicUser | PostedFor

  type Post {
    id: ID!
    content: String
    slug: String!
    author: PublicUser!
    deletedAt: String
    images: [postMediaReturn!]
    likesCount: Int!
    commentsCount: Int!
    repostsCount: Int!
    shareCount: Int!
    liked: Boolean!
    viewerCanEdit: Boolean!
    createdAt: String!
    updatedAt: String!
    originalPost: OriginalPost
    originalPostUnavailable: Boolean
    originalPostUnavailableMessage: String
    postedFor: PostedFor
    isFollowing: Boolean
    canFollow: Boolean
    processed: Boolean!
    location: String  
  }
  type PaginatedSavedPosts {
    posts: [Post!]
    nextCursor: ID
    hasMore: Boolean!
  }

  type SearchResultConnection {
    posts: PaginatedSavedPosts
    users: [SearchUser!]
    topics: [SearchTopic!]
  }
  type Collection {
    id: ID!
    name: String!
    description: String
    posts: Int
    createdAt: String!
  }
  type SavedPost {
    id: ID!
    content: String!
    slug: String!
    author: PublicUser!
    deletedAt: String
    images: [postMediaReturn!]
    createdAt: String!
  }

  type SavedPostPattern {
    id: ID!
    createdAt: String!
    post: SavedPost!
    collection: Collection
  }

  type paginatedSavedPostConnection {
    savedPosts: [SavedPostPattern!]
    nextCursor: ID
    hasMore: Boolean!
  }

  type AddPostToCollectionResponse {
    status: Boolean!
    collection: Collection
  }
  type RemovePostFromCollectionResponse {
    status: Boolean!
    collection: Collection
  }

  type SavePostResponse {
    success: Boolean!
    postId: ID!
  }

  type OriginalPost {
    id: ID!
    content: String!
    slug: String!
    author: PublicUser!
    images: [postMediaReturn!]
    createdAt: String!
    updatedAt: String!
    postedFor: PostedFor
    location: String
    processed: Boolean!
  }

  type TrendingPost {
    content: String!
    slug: String!
    createdAt: String!
    author: PostAuthor!
  }

  type PaginatedPosts {
    posts: [Post!]!
    nextCursor: ID
    hasMore: Boolean!
  }
  type LikeResponse {
    success: Boolean!
    message: String!
    liked: Boolean!
    likeCount: Int!
  }

  type CommentLikeResponse {
    success: Boolean!
    message: String!
    liked: Boolean!
    likeCount: Int!
  }

  type PostLikeUpdate {
    liked: Boolean!
    likedBy: String!
    likeCount: Int!
  }
  type CommentLikeUpdate {
    liked: Boolean!
    likeCount: Int!
  }

  type Comment {
    id: ID!
    content: String
    authorUser: PublicUser
    authorCompany: PostedFor
    postId: String!
    parentId: String
    repliesCount: Int!
    media: [postCommentReturn!]
    # replies: [Comment!]
    likesCount: Int
    liked: Boolean
    authorDeleted: Boolean
    isDeleted: Boolean!
    createdAt: String!
    updatedAt: String!
  }

  type CommentConnection {
    parentComment: Comment
    comments: [Comment!]!
    nextCursor: String
    hasMore: Boolean!
  }

  type MentionSuggestion {
    id: ID!
    username: String!
    name: String
    verifiedBadge: Boolean!
    profileImage: String
  }
  input PostImageMeta {
    order: Int
  }

  type PostMedia {
    images: [postMediaReturn!]!
  }

  type PaginatedPostMedia {
    items: [PostMedia!]!
    nextCursor: ID
    hasMore: Boolean!
  }

  type ReplyEntry {
    comment: Comment!
    post: Post!
    parentComment: Comment
  }

  type ReplyConnection {
    replies: [ReplyEntry!]!
    nextCursor: String
    hasMore: Boolean!
  }
  type PostDelete {
    success: Boolean
    postId: String
  }

  type PostRestore {
    success: Boolean
    postIds: [ID!]
  }
  type DeletePostsPermanently {
    success: Boolean
    postIds: [ID!]
  }
  type SearchSuggestions {
    results: [String!]!
    profiles: [PublicUser!]!
    page: Int!
    nextPage: Int
  }
  type SuccessResponse {
    success: Boolean!
    message: String
  }
  type DeleteCollectionResponse {
    success: Boolean!
    collectionId: ID!
    message: String
  }
  type HashTags {
    id: ID!
    name: String!
  }
  type PaginatedHashtags {
    hashTags: [HashTags!]!
    nextCursor: ID
    hasMore: Boolean!
  }
  type PaginatedCollection {
    collections: [Collection!]!
    nextCursor: ID
    hasMore: Boolean!
  }
  type notInterestedPostReturn {
    success: Boolean!
    postId: ID!
    message: String
  }
  input PostViewEventInput {
    postId: ID!
    readMs: Int!
  }
  input RecordPostViewsInput {
    events: [PostViewEventInput!]!
  }
  type CommentDeleted {
    comment: String!
    commentId: String!
  }
  type CollectionUpdated {
    collectionId: ID!
    posts: Int!
  }
  type ItemRemovedFromCollection {
    collectionId: ID!
    posts: Int!
  }
  extend type Query {
    postLikes(
      postId: ID!
      query: PostLikeQuery = ALL
      cursor: ID
      limit: Int = 10
    ): PostLikes!
    personalizedFeed(cursor: ID, limit: Int = 10): PaginatedPosts!
    searchPosts(query: String, cursor: ID, limit: Int = 10): PaginatedPosts!

    feed(cursor: ID, limit: Int = 10): PaginatedPosts!

    profilePosts(
      entityId: String
      entityType: EntityType
      cursor: ID
      limit: Int
    ): PaginatedPosts!

    profilePostReplies(
      entityId: String
      entityType: EntityType
      cursor: ID
      limit: Int
    ): ReplyConnection!

    profilePostMedia(
      entityId: String
      entityType: EntityType
      cursor: ID
      limit: Int
    ): PaginatedPostMedia!
    post(slug: String): Post!
    sharePost(slug: String, sig: String): Post!

    trendingPosts(limit: Int = 5): [TrendingPost!]
    getPostComments(
      postId: ID!
      cursor: String
      limit: Int = 5
    ): CommentConnection!

    getCommentReplies(
      commentId: ID!
      cursor: String
      limit: Int = 5
    ): CommentConnection!
    searchUsersForMention(query: String!, limit: Int = 5): [MentionSuggestion!]
    trashedPosts(cursor: ID, limit: Int = 10): PaginatedPosts
      @auth(emailVerified: true)

    # hashtags
    hashTags(
      prefix: String
      nextCursor: ID
      limit: Int = 10
    ): PaginatedHashtags!

    savedPosts(cursor: ID, limit: Int): paginatedSavedPostConnection!
      @auth(emailVerified: true)

    collections(cursor: ID, limit: Int = 10): PaginatedCollection!
      @auth(emailVerified: true)

    collectionItems(
      collectionId: ID!
      cursor: ID
      limit: Int = 10
    ): paginatedSavedPostConnection!
  }

  extend type Mutation {
    createPost(content: String!, visibility: String, files: [Upload!]): Post!
      @auth(emailVerified: true)
      # @verifiedUser
      # @verificationSession

    repost(
      postId: String
      content: String
      visibility: String
      files: [Upload]
    ): Post! @auth(emailVerified: true) 
    @verifiedUser @verificationSession

    toggleLikePost(postId: String!): LikeResponse! @auth(emailVerified: true)

    toggleCommentLike(commentId: String!): CommentLikeResponse!
      @auth(emailVerified: true)

    notInterestedPost(postId: ID!): notInterestedPostReturn
    addComment(
      postId: String!
      content: String!
      parentId: String
      files: [Upload!]
    ): Comment! @auth(emailVerified: true)
    @verifiedUser
    @verificationSession

    deleteComment(commentId: ID!): SuccessResponse! @auth(emailVerified: true)
    deletePost(postId: ID!): PostDelete @auth(emailVerified: true)
    restorePosts(postIds: [ID!]): PostRestore @auth(emailVerified: true)
    deletePostsPermanently(postIds: [ID!]): DeletePostsPermanently
      @auth(emailVerified: true)

    recordPostView(input: RecordPostViewsInput!): Boolean!

    updatePost(
      postId: ID!
      content: String
      visibility: String
      files: [Upload!]
      deleteImageIds: [ID!]
    ): Post! @auth(emailVerified: true)

    searchResults(
      query: String!
      cursor: ID
      limit: Int = 5
    ): SearchResultConnection

    searchSuggestions(
      prefix: String!
      page: Int = 1
      limit: Int = 10
    ): SearchSuggestions

    clearSearchHistory: SuccessResponse

    savePost(postId: ID!): SavePostResponse! @auth(emailVerified: true)

    createCollection(name: String!, description: String): Collection!
      @auth(emailVerified: true)

    addPostToCollection(
      savedPostId: ID!
      collectionId: ID!
    ): AddPostToCollectionResponse! @auth(emailVerified: true)

    removePostFromCollection(
      savedPostId: ID!
      collectionId: ID!
    ): RemovePostFromCollectionResponse! @auth(emailVerified: true)

    editCollection(
      collectionId: ID!
      name: String
      description: String
    ): Collection! @auth(emailVerified: true)

    removeSavedPost(savedPostId: ID!): SuccessResponse!
      @auth(emailVerified: true)

    deleteCollection(collectionId: ID!): DeleteCollectionResponse!
      @auth(emailVerified: true)

    sharePostLink(
      postId: ID!
      platform: String!
      recipients: [String!]
    ): String!
  }

  extend type Subscription {
    postMediaProcessed(postId: ID!): PostMediaProgress!
    postProcessed(postId: ID!): PostProcessed!
    postLikeToggled(postId: String!): PostLikeUpdate!
    postCommented(postId: String!): Comment!
    postCommentReplied(commentId: String!): Comment!
    commentLikeToggled(commentId: String!): CommentLikeUpdate!
    commentDeleted(commentId: String!): CommentDeleted!
    collectionAdded(entityId: String!, entityType: EntityType!): Collection!
    collectionUpdated(collectionId: ID!): CollectionUpdated!
    itemRemovedFromCollection(collectionId: ID!): ItemRemovedFromCollection!
  }
`;
