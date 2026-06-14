
import { gql } from "@apollo/client";

// User Profile Query
export const PROFILE_QUERY = gql`
  query Profile {
    profile {
      ... on UserProfile {
        bio
        companies {
          displayName
          id
          logo
          name
          verifiedBadge
          status
        }
        coverImage
        createdAt
        email
        followers
        following
        id
        location
        name
        profileImage
        roles
        username
        verifiedBadge
        website
        identityVerificationStatus
      }

      ... on CompanyProfile {
        id
        name
        email
        displayName
        verifiedBadge
        logo
        coverImage
        type
        status
        description
        website
        location
        user {
          id
          name
          profileImage
          username
          verifiedBadge
        }
        followers
        following
      }
    }
  }
`;

// ✅ Mutations
export const TOGGLE_LIKE_POST = gql`
  mutation ToggleLikePost($postId: String!) {
    toggleLikePost(postId: $postId) {
      likeCount
      liked
      message
      success
    }
  }
`;

// ✅ Comment Queries
export const GET_POST_COMMENTS = gql`
 query Query($postId: ID!, $cursor: String, $limit: Int) {
  getPostComments(postId: $postId, cursor: $cursor, limit: $limit) {
    comments {
      content
      isDeleted
      media {
        order
        originalUrl
        preview
      }
     liked
      likesCount
      postId
      authorUser {
      id
        name
        profileImage
        username
        verifiedBadge
      }
      authorCompany {
        displayName
        id
        logo
        name
        verifiedBadge
      }
      createdAt
      id
      parentId
      repliesCount
    }
    hasMore
    nextCursor
  }
}
`;

// Like Comment Mutation
export const TOGGLE_LIKE_COMMENT = gql`
mutation Mutation($commentId: String!) {
  toggleCommentLike(commentId: $commentId) {
    likeCount
    liked
    message
    success
  }
}
`;
// Comment Like Subscription
export const COMMENT_LIKE_SUBSCRIPTION = gql`
subscription Subscription($commentId: String!) {
  commentLikeToggled(commentId: $commentId) {
    likeCount
    liked
  }
}
`;

// ✅ Comment Replies Queries
export const GET_COMMENT_REPLIES = gql`
query GetCommentReplies($commentId: ID!, $cursor: String, $limit: Int) {
  getCommentReplies(commentId: $commentId, cursor: $cursor, limit: $limit) {
    comments {
      id
      createdAt
      content
      repliesCount
      parentId
      media {
        originalUrl
        preview
        order
      }
      authorUser {
        id
        name
        profileImage
        username
        verifiedBadge
      }
      authorCompany {
        id
        displayName
        logo
        name
        verifiedBadge
      }
    }
  }
}`

// ✅ Add Comment Mutation
export const ADD_COMMENT = gql`
  mutation AddComment($postId: String!, $content: String!, $parentId: String, $files:[Upload!]) {
    addComment(postId: $postId, content: $content, parentId: $parentId, files: $files) {
      id
      postId
      content
      createdAt
      parentId
      authorUser {
        id
        name
        username
        profileImage
        verifiedBadge
      }
      authorCompany {
        id
        displayName
        logo
        name
        verifiedBadge
      }
      media {
      originalUrl
      preview
    }
    }
  }
`;

// ✅ Update Profile Mutation
export const UPDATE_PROFILE = gql`
mutation UpdateUserProfile($name: String, $bio: String,  $website: String, $profileImage: Upload, $profileCropX: Int, $profileCropY: Int, $profileCropWidth: Int, $profileCropHeight: Int) {
  updateUserProfile(name: $name, bio: $bio,  website: $website, profileImage: $profileImage, profileCropX: $profileCropX, profileCropY: $profileCropY, profileCropWidth: $profileCropWidth, profileCropHeight: $profileCropHeight) {
   bio
    id
    name
    profileImage
    username
    verifiedBadge
    location
    website
  }
}`

// Resend Email verification code Mutation 
export const RESEND_VERIFICATION_CODE = gql`
mutation Mutation {
  resendVerificationOtp {
    message
  }
}
`
// Upload Image for post Mutation
export const UPLOAD_MEDIA = gql`
mutation Mutation($file: Upload, $mediaGroupId: String) {
  uploadMedia(file: $file, mediaGroupId: $mediaGroupId) {
    id
    mediaGroupId
    order
    url
  }
}`

// Create Post Mutation 
export const CREATE_POST = gql`
mutation CreatePost($content: String!, $files: [Upload!]!, $visibility: String) {
  createPost(content: $content, files: $files, visibility: $visibility) {
    id
    content
    slug
    author {
      id
      username
      name
      profileImage
      verifiedBadge
    }
    images {
      id
      order
      orientation
      originalUrl
      largeUrl
      mediumUrl
      smallUrl
      thumbnailUrl
      status
    }
    postedFor {
      displayName
      logo
      name
      id
    }
    likesCount
    commentsCount
    repostsCount
    liked
    processed
    createdAt
    updatedAt
  }
}`

// Update Post Mutation
export const UPDATE_POST_MUTATION = gql`
mutation Mutation($postId: ID!, $content: String, $visibility: String, $files: [Upload!], $deleteImageIds: [ID!]) {
  updatePost(postId: $postId, content: $content, visibility: $visibility, files: $files, deleteImageIds: $deleteImageIds) {
    author {
      id
      name
      profileImage
      username
      verifiedBadge
    }
    commentsCount
    content
    createdAt
    id
    images {
      id
      mediumUrl
      largeUrl
      order
      smallUrl
      thumbnailUrl
      orientation
      preview
      status
      originalUrl
    }
    liked
    likesCount
    repostsCount
    slug
    updatedAt
    processed
  }
}`

// Delete post Mutation
export const DELETE_POST_MUTATION = gql`
  mutation DeletePost($postId: ID!) {
    deletePost(postId: $postId) {
      success
      postId
    }
  }
`;

// Search Users For Mention 
export const SEARCH_USER_FOR_MENTION = gql`
query Query($query: String!, $limit: Int) {
  searchUsersForMention(query: $query, limit: $limit) {
    id
    name
    profileImage
    username
    verifiedBadge
  }
}`

// Update Cover Image Mutation
export const UPDATE_COVER_IMAGE = gql`
  mutation UpdateCoverImage(
    $coverImage: Upload
    $coverCropX: Int
    $coverCropY: Int
    $coverCropWidth: Int
    $coverCropHeight: Int
  ) {
    updateCoverImage(
      coverImage: $coverImage
      coverCropX: $coverCropX
      coverCropY: $coverCropY
      coverCropWidth: $coverCropWidth
      coverCropHeight: $coverCropHeight
    ) {
      coverImage
    }
  }
`;

// Get Another User account 
export const GET_ANOTHER_USER_ACCOUNT = gql`
query Query($username: String!) {
    getUser(username: $username) {
      id
      username
      name
      bio
      location
      profileImage
      coverImage
      verifiedBadge
      website
      followers
      following
      createdAt
      isFollowing
    }
  }
  `

// Get Entity Query
  export const GET_ENTITY = gql`
  query Query($searchKey: ID!, $entityType: EntityType) {
    getEntity(searchKey: $searchKey, entityType: $entityType) {
      ... on PublicUser {
        __typename
        id
        username
        name
        bio
        location
        profileImage
        coverImage
        verifiedBadge
        website
        followers
        following
        isFollowing
        createdAt
        isBlockedByMe
      isBlockedByEntity
      }
      ... on PublicCompany {
        __typename
        id
        displayName
        bio
        location
        profileImage
        coverImage
        verifiedBadge
        website
        followers
        following
        isFollowing
        createdAt
        isBlockedByMe
      isBlockedByEntity
      }
    }
  }
`;

// Block Entity Count Query
export const BLOCK_ENTITY_COUNT_QUERY = gql`
query Query {
  blockedEntitiesCount
}`

// Blocked Entities Query
export const BLOCKED_ENTITIES_QUERY = gql`
query BlockedEntities($cursor: ID, $limit: Int) {
  blockedEntities(cursor: $cursor, limit: $limit) {
    count
    entities {
      ... on BlockedUser {
        id
        followers
        following
        profileImage
        name
        username
        verifiedBadge
        blockedAt
      }
      ... on BlockedCompany {
        id
        followers
        following
        logo
        displayName
        name
        verifiedBadge
        blockedAt
      }
    }
    nextCursor
    hasMore
  }
}`

  
  // Follow User Mutation
  export const FOLLOW_USER = gql`
 mutation Mutation($targetId: String, $targetType: EntityType) {
  toggleFollow(targetId: $targetId, targetType: $targetType) {
    isFollowing
  }
}`

// Toggle Follow User Subscription 
export const TOGGLE_FOLLOW_USER_SUBSCRIPTION = gql`
subscription Subscription($followingUserId: ID) {
  followUpdated(followingUserId: $followingUserId) {
    isFollowing
    followingCount
    followingUserId
    followerCount
  }
}`

// Post Like Subscription API
export const POST_LIKED_SUBSCRIPTION = gql`
  subscription PostLikeToggled($postId: String!) {
    postLikeToggled(postId: $postId) {
     liked
    likedBy
    likeCount
    }
  }
`;

// Post Likes list (who liked this post) - for Likes Detail Popup
export const GET_POST_LIKES = gql`
  query PostLikes($postId: ID!, $query: PostLikeQuery, $cursor: ID, $limit: Int) {
    postLikes(postId: $postId, query: $query, cursor: $cursor, limit: $limit) {
      hasMore
      likes {
        ... on PostLikeUser {
          name
          bio
          isFollowing
          id
          profileImage
          username
          verifiedBadge
          entityType
        }
        ... on PostLikeCompany {
          displayName
          entityType
          id
          isFollowing
          logo
          name
          verifiedBadge
          bio
        }
      }
    }
  }
`;

// Notification Count Subscription
export const NOTIFICATION_COUNT_SUBSCRIPTION = gql`
subscription Subscription($userId: String!) {
  newNotification(userId: $userId) {
    count
  }
}`

// Mark Notification as Read Mutation
export const MARK_NOTIFICATION_AS_READ_MUTATION = gql`
mutation Mutation {
  markNotificationsAsSeen {
    count
  }
}`

// Accept and Decline company invitaion Mutation
export const HANDLE_ACCEPT_DECLINE_INVITATION = gql`
mutation Mutation($companyId: ID!, $status: InviteStatus!) {
  handleInvitation(companyId: $companyId, status: $status) {
    company {
      id
      logo
      name
    }
    status
  }
}`


// Login User Profile Media
export const PROFILE_MEDIA_QUERY = gql`
query Query($entityId: String, $entityType: EntityType, $cursor: ID, $limit: Int) {
  profilePostMedia(entityId: $entityId, entityType: $entityType, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    items {
      images {
        id
        mediumUrl
        smallUrl
        order
        largeUrl
      }
    }
  }
}`

// Login User Profile Posts
export const PROFILE_POSTS_QUERY = gql`
query Query($entityId: String, $entityType: EntityType, $cursor: ID, $limit: Int) {
  profilePosts(entityId: $entityId, entityType: $entityType, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    posts {
      author {
        id
        name
        profileImage
        username
        verifiedBadge
      }
      commentsCount
      shareCount
      content
      createdAt
      id
      processed
      images {
        id
        order
        status
        preview
        orientation
        thumbnailUrl
        largeUrl
        mediumUrl
        smallUrl
        originalUrl
      }
      liked
      likesCount
      originalPost {
        id
        author {
          name
          profileImage
          username
          verifiedBadge
        }
        content
        location
        processed
        createdAt
        images {
          id
          order
          status
          preview
          orientation
          thumbnailUrl
          largeUrl
          mediumUrl
          originalUrl
          smallUrl
        }
        postedFor {
          id
          name
          displayName
          logo
          verifiedBadge
        }
        slug
      }
      postedFor {
        id
        name
        displayName
        logo
        verifiedBadge
      }
      repostsCount
      location
      slug
    }
  }
}`

// Login User Profile Replies Query
export const PROFILE_REPLIES_QUERY = gql`
query Query($entityId: String, $entityType: EntityType, $cursor: ID, $limit: Int) {
  profilePostReplies(entityId: $entityId, entityType: $entityType, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    replies {
      comment {
        authorCompany {
          id
          name
          displayName
          logo
          verifiedBadge
        }
        authorUser {
          name
          profileImage
          username
          verifiedBadge
        }
        content
        createdAt
        id
        liked
        likesCount
        media {
          id
          order
          originalUrl
          preview
        }
        parentId
        postId
        repliesCount
      }
      parentComment {
        authorCompany {
          id
          name
          displayName
          logo
          verifiedBadge
        }
        authorUser {
          name
          profileImage
          username
          verifiedBadge
        }
        content
        createdAt
        id
        liked
        likesCount
        media {
          order
          originalUrl
          preview
        }
        parentId
        postId
        repliesCount
      }
      post {
        author {
          name
          profileImage
          username
          verifiedBadge
        }
          slug
        commentsCount
        content
        location
        createdAt
        id
        images {
          originalUrl
          smallUrl
          mediumUrl
          largeUrl
        }
        liked
        likesCount
        shareCount
         postedFor {
          id
          name
          displayName
          logo
          verifiedBadge
        }
        originalPost {
          author {
            name
            profileImage
            username
            verifiedBadge
          }
          location
          content
          createdAt
          id
          images {
            mediumUrl
            largeUrl
            smallUrl
          }
          postedFor {
            id
            name
            displayName
            logo
            verifiedBadge
          }
          slug
        }
      }
    }
  }
}
`

// Trending Post Query 
export const TRENDING_POSTS = gql`
query TrendingPosts($limit: Int) {
  trendingPosts(limit: $limit) {
    content
    slug
    createdAt
     author {
      username
      id
    }
  }
}`

// Single Post Query
export const SINGLE_POST_QUERY = gql`
query Post($slug: String!) {
  post(slug: $slug) {
    author {
      id
      name
      profileImage
      username
      verifiedBadge
    }
    commentsCount
    content
    location
    createdAt
    id
    canFollow
    images {
      id
      order
      status
      preview
      orientation
      largeUrl
      mediumUrl
      smallUrl
      originalUrl
    }
    liked
    likesCount
    shareCount
    repostsCount
    slug
    originalPostUnavailable
    originalPostUnavailableMessage
    originalPost {
      id
      content
      location
      slug
      author {
        name
        profileImage
        username
        verifiedBadge
      }
      images {
        id
        order
        status
        preview
        orientation
        largeUrl
        mediumUrl
        smallUrl
        originalUrl
      }
        processed
      createdAt
      updatedAt
    }
  }
}`

// Shared Post Query
export const SHARED_POST_QUERY = gql`
query SharePost($slug: String, $sig: String) {
  sharePost(slug: $slug, sig: $sig) {
    author {
      name
      profileImage
      username
      verifiedBadge
    }
    commentsCount
    content
    createdAt
    id
    images {
      order
      largeUrl
      mediumUrl
      smallUrl
      orientation
      originalUrl
    }
    liked
    likesCount
    originalPost {
      author {
        name
        profileImage
        username
        verifiedBadge
      }
      content
      createdAt
      images {
        largeUrl
        mediumUrl
        order
        orientation
        originalUrl
        smallUrl
      }
      postedFor {
        id
        name
        displayName
        logo
        verifiedBadge
      }
      slug
    }
    postedFor {
      id
      name
      displayName
      logo
      verifiedBadge
    }
    repostsCount
    slug
  }
}`

// Repost Single Post Mutation
export const REPOST_SINGLE_POST = gql`
mutation Mutation($postId: String, $content: String, $visibility: String, $files: [Upload]) {
  repost(postId: $postId, content: $content, visibility: $visibility, files: $files) {
    author {
      name
      username
      profileImage
      id
    }
    commentsCount
    content
    createdAt
    id
    images {
      id
      order
      orientation
      originalUrl
      largeUrl
      mediumUrl
      smallUrl
      thumbnailUrl
      preview
      status
    }
    liked
    likesCount
    repostsCount
    slug
    processed
  }
}`

// Login User Followers Query
export const MY_FOLLOWERS = gql`
query Query($verified: Boolean, $entityId: ID, $entityType: EntityType, $cursor: ID, $limit: Int) {
  entityFollowers(verified: $verified, entityId: $entityId, entityType: $entityType, cursor: $cursor, limit: $limit) {
    edge {
      company {
        id
        name
        logo
        verifiedBadge
        description
        isFollowing
        canFollow
      }
      user {
        id
        username
        name
        profileImage
        verifiedBadge
        bio
        isFollowing
        canFollow
      }
    }
    hasMore
    nextCursor
  }
}`

// Login User Topics Query
export const MY_TOPICS = gql`
query Query($cursor: ID, $limit: Int) {
  followedTopics(cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    topics {
      id
      topic
      score
      isFollowing
      followers
    }
  }
}`

// Login User Following Query
export const MY_FOLLOWING = gql`
query Query($entityId: ID, $entityType: EntityType, $cursor: ID, $limit: Int) {
  entityFollowings(entityId: $entityId, entityType: $entityType, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    edge {
      company {
        id
        name
        logo
        verifiedBadge
        isFollowing
        description
        canFollow
      }
      user {
        id
        username
        name
        profileImage
        verifiedBadge
        isFollowing
        bio
        canFollow
      }
    }
  }
}`


// Get Notification Query 
export const GET_NOTIFICATION_QUERY = gql`
query Query($limit: Int, $type: String, $cursor: String, $query: String) {
  getNotifications(limit: $limit, type: $type, cursor: $cursor, query: $query) {
    hasMore
    nextCursor
    totalCount
    items {
      id
      recipientId
      read
      createdAt
      activity {
        id
        type
        entityId
        entityType
        metadata
        createdAt
        actorType
        actorUser {
          id
          name
          username
          profileImage
          verifiedBadge
        }
      }
    }
  }
}`

// Notification Count Query 
export const GET_NOTIFICATION_COUNT = gql`
query Query {
  notificationsCount {
    count
  }
}`

//  Notification Read Mutation
export const READ_NOTIFICATION_MARKED = gql`
mutation Mutation($notificationId: String!) {
  markNotificationAsRead(notificationId: $notificationId)
}`

// Delete single notification (backend may expose deleteNotification(notificationId: String!))
export const DELETE_NOTIFICATION_MUTATION = gql`
mutation Mutation($notificationId: String!) {
  deleteNotification(notificationId: $notificationId)
}`

// Delete multiple notifications
export const DELETE_MULTIPLE_NOTIFICATIONS_MUTATION = gql`
mutation DeleteNotifications($notificationIds: [String!]!) {
  deleteNotifications(notificationIds: $notificationIds) {
    success
    notificationIds
  }
}`

// Logout Mutation
export const LOGOUT_USER = gql`
mutation Mutation {
  logout
}`

// Messages Apis
// Get Chats for sidebar query
export const GET_CHATS_QUERY = gql`
query Query($limit: Int, $cursor: ID, $filter: ChatFilter, $query: String) {
  getChats(limit: $limit, cursor: $cursor, filter: $filter, query: $query) {
    data {
      createdAt
      id
      members {
        user {
          id
          name
          profileImage
          username
          verifiedBadge
          accountStatus
          canReceiveMessages
        }
      }
      messages {
        content
        createdAt
        id
      }
        pendingFor
        requestedBy
        unreadCount
        status
        isBlockedByMe
    }
        pending
        accepted
        blocked
        nextCursor
        hasMore
  }
}`

// Get Chat Messages Query
export const GET_CHAT_MESSAGE = gql`
query GetMessages($chatId: ID!, $limit: Int, $cursor: ID) {
  getMessages(chatId: $chatId, limit: $limit, cursor: $cursor) {
    data {
    attachments {
        order
        preview
      }
      content
      createdAt
      deleted
      delivered
      read
      type
      id
      sender {
        id
        name
        profileImage
        username
      }
      replyToMessage {
        id
        content
        sender {
          id
          name
        }
      }
    }
      member {
        user {
          id
          name
          profileImage
          username
          verifiedBadge
          accountStatus
        canReceiveMessages
        }
    }
    hasMore
    nextCursor
  }
}`

// Meessage Delivered Subscription 
export const MESSAGE_DELIVERED_SUBSCRIPTION = gql`
subscription Subscription($chatId: ID!, $userId: ID!) {
  messageDelivered(chatId: $chatId, userId: $userId) {
    messageIds
    chatId
    userId
  }
}`
// Message Read Subscription 
export const MESSAGE_READ_SUBSCRIPTION = gql`
subscription MessageRead($chatId: ID!, $userId: ID!) {
  messageRead(chatId: $chatId, userId: $userId) {
    messageIds
    chatId
    userId
  }
}`

// Chat typing subscription
export const CHAT_TYPING_SUBSCRIPTION = gql`
subscription ChatTyping($chatId: ID!, $userId: ID!) {
  chatTyping(chatId: $chatId, userId: $userId) {
    chatId
    typing
    userId
  }
}`;

// Message send Mutation 
export const SEND_MESSAGE = gql`
mutation Mutation($recieverId: ID!, $content: String!, $type: MessageType, $files: [Upload], $replyToMessageId: ID) {
  sendMessage(recieverId: $recieverId, content: $content, type: $type, files: $files, replyToMessageId: $replyToMessageId) {
   attachments {
      type
      order
      preview
    }
    content
    createdAt
    id
    sender {
      id
      name
      profileImage
      username
    }
    type
    replyToMessage {
      id
      content
      sender {
        id
        name
      }
    }
  }
}`

// Message Subscription 
export const MESSAGE_SUBSCRIPTION = gql`
subscription Subscription($chatId: ID!) {
  messageReceived(chatId: $chatId) {
    attachments {
      type
      preview
    }
    content
    createdAt
    deleted
    delivered
    read
    id
    sender {
      id
      name
      profileImage
      username
    }
    type
    replyToMessage {
      id
      content
      sender {
        id
        name
      }
    }
  }
}`

// Message delete Mutation
export const MESSAGE_DELETE_MUTATION = gql`
mutation Mutation($messageId: ID!, $forEveryone: Boolean) {
  deleteMessage(messageId: $messageId, forEveryone: $forEveryone)
}`

// New Chat Subscription 
export const NEW_CHAT_SUBSCRIPTION = gql`
subscription Subscription($userId: ID!) {
  newChat(userId: $userId) {
    id
    status
    messages {
      content
    }
    members {
      user {
        name
        profileImage
        username
        id
      }
    }
  }
}`

// Unread Chat count Subscription 
export const UNREAD_CHAT_COUNT_SUBSCRIPTION = gql`
subscription Subscription($userId: ID!) {
  chatUnreadCount(userId: $userId) {
    chatId
    unreadCount
  }
}`

// Mark As read Chat Mutation 
export const MARK_AS_READ_CHAT = gql`
mutation Mutation($chatId: ID!) {
  markChatAsRead(chatId: $chatId) {
    success
    unreadCount
  }
}`

// Search User For Chat Query 
export const SEARCH_USER_FOR_CHAT = gql`
query Query($query: String, $limit: Int, $cursor: ID) {
  searchUserForChat(query: $query, limit: $limit, cursor: $cursor) {
    hasMore
    nextCursor
    users {
      id
      name
      profileImage
      username
      verifiedBadge
    }
  }
}`

// ACCPTED OR REJECTED MESSAGE REQUEST MUTATION
export const ACCEPTED_OR_REJECTED_REQUEST = gql`
mutation Mutation($chatId: ID!, $action: AcceptChatRequest) {
  acceptChatRequest(chatId: $chatId, action: $action) {
    pendingFor
  }
}`

// Remove Chat Mutation 
export const REMOVE_CHAT = gql`
mutation Mutation($chatId: ID!) {
  deleteChat(chatId: $chatId) {
    chatId
    success
  }
}`

// Blocked Chat Mutation
export const BLOCKED_CHAT = gql`
mutation Mutation($chatId: ID!) {
  blockChat(chatId: $chatId) {
    chatId
    success
  }
}`

// UnBlocked Chat Mutation
export const UN_BLOCKED_CHAT = gql`
mutation Mutation($chatId: ID!) {
  unblockChat(chatId: $chatId) {
    chatId
    success
  }
}`

// Total Chats UnreadCount 
export const TOTAL_UNREAD_COUNT_CHAT = gql`
query TotalChatsUnreadCount {
  totalChatsUnreadCount {
    count
    userId
  }
}`

// Total chat Unread Subscription
export const TOTAL_CHAT_UNREAD_SUBSCRIPTION = gql`
subscription Subscription($userId: ID!) {
  totalChatsUnreadCount(userId: $userId) {
    count
    userId
  }
}`


// Setting Apis
// Password Change Mutation
export const CHANGE_PASSWORD = gql`
mutation Mutation($input: ChangePasswordInput) {
  changePassword(input: $input) {
    message
    success
  }
}`

// Thrashed Posts query
export const THRASHED_POST_QUERY = gql`
query Query($cursor: ID, $limit: Int) {
  trashedPosts(cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    posts {
      author {
        name
        profileImage
        username
      }
      content
      createdAt
      id
      deletedAt
      images {
        id
        thumbnailUrl
      }
    }
  }
}`

// Restored posts Mutation 
export const RESTORED_POSTS_MUTATION = gql`
mutation Mutation($postIds: [ID!]) {
  restorePosts(postIds: $postIds) {
    postIds
    success
  }
}`

// Delete Permanently Mutation
export const DELETE_PERMANENTLY_MUTATION =gql`
mutation Mutation($postIds: [ID!]) {
  deletePostsPermanently(postIds: $postIds) {
    postIds
    success
  }
}`


// Follow Suggestion Query 
export const FOLLOW_SUGGESTIONS_QUERY = gql`
query FollowSuggestions($limit: Int) {
  followSuggestions(limit: $limit) {
    verifiedBadge
    name
    profileImage
    username
    id
  }
}`

// Posts Viewed Mutation
export const POSTS_VIEWED_MUTATION = gql`
mutation Mutation($input: RecordPostViewsInput!) {
  recordPostView(input: $input)
}`

// Get Report Data Query 
export const GET_REPORT_DATA_QUERY = gql`
query Query($entityType: ReportEntityType!) {
  getReportCategory(entityType: $entityType) {
    id
    name
    description
    subcategories {
      id
      name
      description
    }
  }
}`

// Report submition Mutation
export const REPORT_POST_MUTATION = gql`
mutation Mutation($postId: ID!, $reasonId: ID!) {
  reportPost(postId: $postId, reasonId: $reasonId) {
    message
  }
}`

// Report user Mutation
export const REPORT_USER_MUTATION = gql`
mutation Mutation($entityId: ID!, $entityType: EntityReport!, $reasonId: ID!) {
  reportEntity(entityId: $entityId, entityType: $entityType, reasonId: $reasonId) {
    message
  }
}`

// Post Comment Subscription
export const POST_COMMENT_SUBSCRIPTION = gql`
subscription Subscription($postId: String!) {
  postCommented(postId: $postId) {
    authorUser {
      id
      name
      profileImage
      username
      verifiedBadge
    }
      authorCompany {
      id
      name
      displayName
      logo
      verifiedBadge
    }
    content
    createdAt
    id
    media {
      preview
      originalUrl
      id
    }
    parentId
    postId
    repliesCount
  }
}`

// Post comment Replied Subscriptio
export const POST_COMMENT_REPLIED_SUBSCRIPTION = gql`
subscription PostCommentReplied($commentId: String!) {
  postCommentReplied(commentId: $commentId) {
   authorUser {
      name
      profileImage
      username
      verifiedBadge
    }
    authorCompany {
      displayName
      id
      logo
      name
      verifiedBadge
    }
    content
    createdAt
    id
    media {
      preview
      originalUrl
      id
    }
    parentId
    postId
    repliesCount
  }
}`

// Seach Suggestion Mutation 
export const SEARCH_SUGGESTION_MUTATION = gql`
mutation Mutation($prefix: String!, $page: Int, $limit: Int) {
  searchSuggestions(prefix: $prefix, page: $page, limit: $limit) {
    nextPage
    page
    results
     profiles {
      name
      username
      profileImage
      verifiedBadge
      bio
    }
  }
}`

// Search Result for Suggestion 
export const SEARCH_RESULT_MUTATION = gql`
mutation Mutation($query: String!, $cursor: ID, $limit: Int) {
  searchResults(query: $query, cursor: $cursor, limit: $limit) {
    topics {
      id
      topic
      isFollowing
    }
    posts {
      hasMore
      nextCursor
      posts {
        author {
          name
          profileImage
          username
          verifiedBadge
        }
        commentsCount
        content
        createdAt
        id
        images {
          order
          id
          originalUrl
          smallUrl
          largeUrl
          mediumUrl
        }
        liked
        likesCount
        shareCount
        originalPost {
          author {
            name
            profileImage
            username
            verifiedBadge
          }
          location
          content
          createdAt
          id
          images {
            id
            order
            originalUrl
            largeUrl
            mediumUrl
            smallUrl
          }
          postedFor {
            id
            name
            displayName
            logo
            verifiedBadge
          }
          slug
        }
        postedFor {
          id
          name
          displayName
          logo
          verifiedBadge
        }
        repostsCount
        shareCount
        slug
        viewerCanEdit
        processed
        location
      }
    }
    users {
      username
      name
      profileImage
      verifiedBadge
      isFollowing
      bio
      id
    }
  }
}`

// Search Suggestion clear Mutation
export const SEARCH_SUGGESTION_CLEAR_MUTATION = gql`
mutation Mutation {
  clearSearchHistory {
    success
  }
}`

// Search Hash Tags Query
export const SEARCH_HASH_TAGS_QUERY = gql`
query Query($prefix: String, $nextCursor: ID, $limit: Int) {
  hashTags(prefix: $prefix, nextCursor: $nextCursor, limit: $limit) {
    hasMore
    hashTags {
      name
    }
    nextCursor
  }
}`

// KYC Verification Query
export const KYC_VERIFICATION_QUERY = gql`
query Query {
  kYCToken
}`

// KYC Token Start Verification Mutation
export const KYC_TOKEN_START_VERIFICATION_MUTATION = gql`
mutation Mutation($token: String!) {
  startVerification(token: $token)
}`

// User verification status Subscription 
export const USER_VERIFICATION_STATUS = gql`
subscription Subscription($userId: ID!) {
  userVerificationStatus(userId: $userId)
}`

// Trending Topics Query
export const TRANDENG_TOPICS_QUERY  = gql`
query Query($limit: Int) {
  trendingTopics(limit: $limit) {
    followers
    score
    topic
  }
}`

// Trending follow mutation
export const TRENDING_TOPIC_FOLLOW = gql`
mutation Mutation($topic: String) {
  toggleTopicFollow(topic: $topic) {
    following
    message
    topic
  }
}`

// Company Redistrations Apis
// Create Company input mutation step 1
export const CREATE_COMPANY_INPUT = gql`
mutation Mutation($input: CreateCompanyInput!) {
  createCompany(input: $input) {
    description
    displayName
    email
    employees {
      id
      role
      user {
        id
        name
        profileImage
        username
        verifiedBadge
      }
    }
    handle
    id
    location
    logo
    name
    website
  }
}`

// Create company documents mutation step 2 
export const CREATE_COMPANY_DOCUMENT_UPLOADE = gql`
mutation Mutation($companyId: ID!, $input: UploadDocumentInput!) {
  uploadDocuments(companyId: $companyId, input: $input) {
    addressProof
    id
    registrationCertificate
    taxRegistration
    otherDocuments
  }
}`

// Query for search member for invitation in company registration step 3
export const CREATE_COMPANY_SEARCH_MEMBER_QUERY = gql`
query Query($companyId: ID!, $query: String, $cursor: ID, $limit: Int) {
  searchMembersToInvite(companyId: $companyId, query: $query, cursor: $cursor, limit: $limit) {
    hasMore
    members {
      id
      name
      profileImage
      username
      verifiedBadge
    }
    nextCursor
  }
}`

// Mutation for member invitation adding button step 3
export const INVITE_MEMBER = gql`
mutation Mutation($companyId: ID!, $inviteMembers: [InviteMember!]) {
  inviteMembers(companyId: $companyId, InviteMembers: $inviteMembers) {
    members {
      id
      role
      status
      user {
        profileImage
        username
        verifiedBadge
      }
    }
  }
}`

// Company registration submit Mutation step 3
export const SUBMIT_COMPANY_FOR_APPROVAL = gql`
mutation Mutation($companyId: ID!) {
  submitCompanyForApproval(companyId: $companyId) {
    message
    success
  }
}`

// Verify Yourself Mutation
export const VERIFY_YOURSELF_MUTATION = gql`
mutation Mutation {
  verifyYourself
}`

// Switching Account to Company Profile 
export const SWITCHING_ACCOUNT_MUTATION = gql`
mutation Mutation($companyId: String) {
  switchProfile(companyId: $companyId) {
    ... on UserProfile {
      id
      username
      name
      email
      bio
      followers
      following
      location
      website
      profileImage
      coverImage
      verifiedBadge
      roles
      createdAt
      companies {
        displayName
        id
        logo
        name
        verifiedBadge
      }
    }
    ... on CompanyProfile {
      id
      name
      email
      displayName
      verifiedBadge
      logo
      coverImage
      type
      status
      description
      website
      location
      user {
        name
        profileImage
        username
        id
        verifiedBadge
      }
      followers
      following
    }
  }
}`

// Get Company data 
export const GET_COMPANY_DETAIL = gql`
query Query($getCompanyId: ID!) {
  getCompany(id: $getCompanyId) {
    companyMedia {
      addressProof
      id
      registrationCertificate
      taxRegistration
    }
    description
    displayName
    email
    employees {
      id
      role
      status
      user {
        name
        profileImage
        username
        id
        verifiedBadge
      }
    }
    id
    location
    logo
    name
    type
    website
    status
  }
}`

// Company Registration subscription 
export const COMPANY_REGISTRATION_SUBSCRIPTION = gql`
subscription Subscription($userId: String!) {
  company(userId: $userId) {
    displayName
    name
    logo
    verifiedBadge
    id
    status
  }
}`

// Compnay media remove Mutation 
export const COMPANY_REGISTRATION_REMOVE_MEDIA = gql`
mutation Mutation($companyId: ID!, $url: String!, $type: CompanyDocumentType) {
  removeMedia(companyId: $companyId, url: $url, type: $type) {
    addressProof
    id
    otherDocuments
    registrationCertificate
    taxRegistration
  }
}`

// Block User or Company Mutation
export const BLOCK_USER_OR_COMPANY_MUTATION = gql`
mutation Mutation($targetId: String, $targetType: TargetType) {
  blockEntity(targetId: $targetId, targetType: $targetType) {
    id
    blockerType
    blockerId
    targetType
    targetId
    createdAt
  }
}`

// Unblock User or Company Mutation
export const UNBLOCK_USER_OR_COMPANY_MUTATION = gql`
mutation Mutation($targetId: String, $targetType: TargetType) {
  unblockEntity(targetId: $targetId, targetType: $targetType) {
    targetId
    targetType
    blocked
  }
}`

// USER Profile Visibility Mutation
export const USER_PROFILE_VISIBILITY_MUTATION = gql`
mutation Mutation($visibility: ProfileVisibility) {
  setProfileVisibility(visibility: $visibility)
}`

// Saved Posts
// Create Collection Mutation
export const CREATE_COLLECTION_MUTATION = gql`
mutation Mutation($name: String!, $description: String) {
  createCollection(name: $name, description: $description) {
    id
    name
    posts
  }
}`

// Get  Collections Query
export const GET_COLLECTIONS_QUERY = gql`
query Query($cursor: ID, $limit: Int) {
  collections(cursor: $cursor, limit: $limit) {
    collections {
      name
      id
      posts
      description
    }
    hasMore
    nextCursor
  }
}`

// Get Posts Query
export const POSTS_QUERY = gql`
  query Query($cursor: ID, $limit: Int) {
    personalizedFeed(cursor: $cursor, limit: $limit) {
      hasMore
      nextCursor
      posts {
      originalPostUnavailable
      processed
      originalPostUnavailableMessage
        author {
          id
          username
          name
          profileImage
          verifiedBadge
        }
          isFollowing
        commentsCount
        content
        location
        createdAt
        id
        canFollow
        images {
          id
          order
          orientation
          originalUrl
          largeUrl
          mediumUrl
          smallUrl
          thumbnailUrl
          preview
          status
        }
        postedFor {
        displayName
        logo
        name
        id
      }
        liked
        likesCount
        shareCount
        repostsCount
        slug
        updatedAt
        originalPost {
          author {
            name
            profileImage
            username
            verifiedBadge
          }
          content
          location
          processed
          createdAt
          id
          images {
            largeUrl
            mediumUrl
            order
            orientation
            smallUrl
            preview
            status
          }
          slug
        }
      }
    }
  }
`;

// Get Saved Posts Query
export const GET_SAVED_POSTS_QUERY = gql`
query SavedPosts($cursor: ID, $limit: Int) {
  savedPosts(cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    savedPosts {
      collection {
        id
        name
        posts
      }
      createdAt
      id
      post {
        author {
          name
          profileImage
          username
          verifiedBadge
        }
        content
        id
        images {
          smallUrl
        }
        slug
      }
    }
  }
}`
// Get Collection items Query
export const GET_COLLECTION_ITEMS_QUERY = gql`
query Query($collectionId: ID!, $cursor: ID, $limit: Int) {
  collectionItems(collectionId: $collectionId, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    savedPosts {
      collection {
        id
        name
        posts
      }
      createdAt
      id
      post {
        author {
          name
          profileImage
          username
          verifiedBadge
        }
        content
        id
        images {
          smallUrl
        }
        slug
      }
    }
  }
}`
// Save Post Mutation to collection
export const SAVE_POST_MUTATION = gql`
mutation Mutation($postId: ID!) {
  savePost(postId: $postId) {
    success
  }
}`
// Save Post Mutation to existing collection
export const SAVE_POST_TO_EXISTING_COLLECTION_MUTATION = gql`
mutation Mutation($savedPostId: ID!, $collectionId: ID!) {
  addPostToCollection(savedPostId: $savedPostId, collectionId: $collectionId) {
    collection {
      id
      name
      posts
    }
  }
}`
// Remove Collection Mutation
export const REMOVE_COLLECTION_MUTATION = gql`
mutation Mutation($collectionId: ID!) {
  deleteCollection(collectionId: $collectionId) {
    collectionId
    message
    success
  }
}`
// Edit Collection Mutation
export const EDIT_COLLECTION_MUTATION = gql`
mutation Mutation($collectionId: ID!, $name: String, $description: String) {
  editCollection(collectionId: $collectionId, name: $name, description: $description) {
    name
    posts
    id
  }
}`

// Remove Saved Post Mutation
export const REMOVE_SAVED_POST_MUTATION = gql`
mutation Mutation($savedPostId: ID!) {
  removeSavedPost(savedPostId: $savedPostId) {
    message
    success
  }
}`
// Remove Post from Collection Mutation
export const REMOVE_POST_FROM_COLLECTION_MUTATION = gql`
mutation Mutation($savedPostId: ID!, $collectionId: ID!) {
  removePostFromCollection(savedPostId: $savedPostId, collectionId: $collectionId) {
    status
  }
}`

// Collection Added Subscription (new collection created)
export const COLLECTION_ADDED_SUBSCRIPTION = gql`
subscription CollectionAdded($entityId: String!, $entityType: EntityType!) {
  collectionAdded(entityId: $entityId, entityType: $entityType) {
    id
    name
    description
    posts
    createdAt
  }
}`

// Collection Updated Subscription (post count changed)
export const COLLECTION_UPDATED_SUBSCRIPTION = gql`
subscription CollectionUpdated($collectionId: ID!) {
  collectionUpdated(collectionId: $collectionId) {
    collectionId
    posts
  }
}`

// Post media processing: one image finished processing
export const POST_MEDIA_PROCESSED_SUBSCRIPTION = gql`
subscription PostMediaProcessed($postId: ID!) {
  postMediaProcessed(postId: $postId) {
    postId
    index
    status
    media {
      id
      order
      orientation
      originalUrl
      largeUrl
      mediumUrl
      smallUrl
      thumbnailUrl
      status
    }
  }
}`

// Post fully processed: all media done, post becomes public
export const POST_PROCESSED_SUBSCRIPTION = gql`
subscription PostProcessed($postId: ID!) {
  postProcessed(postId: $postId) {
    postId
    processed
  }
}`

// Change Email Mutation
export const CHANGE_EMAIL_MUTATION = gql`
mutation ChangeEmail($email: String!, $password: String!) {
  changeEmail(email: $email, password: $password) {
    success
    message
    newEmail
  }
}`
// Verify new email Mutation
export const VERIFY_EMAIL_MUTATION = gql`
mutation Mutation($otp: String!) {
  verifyEmailChange(otp: $otp) {
    success
    message
    newEmail
  }
}`

// Resend new email code Mutation
export const RESEND_NEW_EMAIL_CODE_MUTATION = gql`
mutation ResendEmailChangeOtp($email: String!) {
  resendEmailChangeOtp(email: $email) {
    message
  }
}`

// Get Notification Settings Query
export const GET_NOTIFICATION_SETTINGS_QUERY = gql`
query NotificationSettings {
  notificationSettings {
    id
    label
    description
    children {
      id
      label
      description
      children {
        id
        label
        description
        muted
        disabledByParent
        children {
          id
          label
          description
          muted
          disabledByParent
        }
      }
      muted
      disabledByParent
    }
    muted
    disabledByParent
  }
}`

// Update Notification Settings Mutation
export const UPDATE_NOTIFICATION_SETTINGS_MUTATION = gql`
mutation Mutation($notificationTypeId: String!) {
  updateNotificationSetting(notificationTypeId: $notificationTypeId) {
    success
    notificationTypeId
    enabled
    node {
      id
      label
      description
      children {
        id
        label
        description
        muted
        disabledByParent
        children {
          id
          label
          description
          muted
          disabledByParent
          children {
            id
            label
            description
            muted
            disabledByParent
          }
        }
      }
      muted
      disabledByParent
    }
  }
}`

// Not Interested in Post Mutation
export const NOT_INTERESTED_IN_POST_MUTATION = gql`
mutation Mutation($postId: ID!) {
  notInterestedPost(postId: $postId) {
    postId
    success
  }
}`

// Share post link Mutation
export const SHARE_POST_LINK_MUTATION = gql`
mutation Mutation($postId: ID!, $platform: String!) {
  sharePostLink(postId: $postId, platform: $platform)
}`

// Delete Comment Mutation
export const DELETE_COMMENT_MUTATION = gql`
mutation Mutation($commentId: ID!) {
  deleteComment(commentId: $commentId) {
    success
  }
}`

// Upload Verification Documents Mutation
export const UPLOAD_VERIFICATION_DOCUMENTS_MUTATION = gql`
mutation UploadVerificationDocument($input: UploadVerificationDocumentInput!) {
  uploadVerificationDocument(input: $input) {
    documents {
      temporaryUrl
      type
    }
      requestId
      attemptType
  }
}`

// Search Posts Query
export const SEARCH_POSTS_QUERY = gql`
query Query($query: String, $cursor: ID, $limit: Int) {
  searchPosts(query: $query, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    posts {
      location
      author {
        name
        profileImage
        username
        location
        verifiedBadge
        verified
        }
        commentsCount
        processed
      content
      createdAt
      images {
        order
        orientation
        originalUrl
        largeUrl
        mediumUrl
        smallUrl
        thumbnailUrl
      }
      liked
      likesCount
      postedFor {
        displayName
        logo
        name
        verified
      }
      repostsCount
      shareCount
      slug
      id
      originalPost {
      location
        author {
          name
          profileImage
          username
          verified
          verifiedBadge
        }
        content
        images {
          id
          largeUrl
          mediumUrl
          order
          orientation
          originalUrl
          smallUrl
          status
          thumbnailUrl
        }
        createdAt
      }  
    }
  }
}`
// Search Topics Query
export const SEARCH_TOPICS_QUERY = gql`
query Query($query: String, $cursor: ID, $limit: Int) {
  searchTopic(query: $query, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    topics {
      isFollowing
      topic
      id
    }
  }
}`

// Search Users Query
export const SEARCH_USERS_QUERY = gql`
query Query($query: String!, $cursor: ID, $limit: Int) {
  searchUsers(query: $query, cursor: $cursor, limit: $limit) {
    hasMore
    nextCursor
    users {
      id
      bio
      isFollowing
      name
      profileImage
      username
      verifiedBadge
    }
  }
}`

// Follow Topic Mutation
export const FOLLOW_TOPIC_MUTATION = gql`
mutation Mutation($topic: String) {
  toggleTopicFollow(topic: $topic) {
    following
    message
    topic
  }
}`

// Submit Verification Documents Mutation
export const SUBMIT_VERIFICATION_MUTATION = gql`
mutation SubmitForVerification {
  submitForVerification {
    phrase
    profileImage
    username
    verifiedBadge
  }
}`

// Verify phrase 
export const VERIFY_IDENTITY_PHRASE = gql`
mutation VerifyIdentity($phrase: String!) {
  verifyIdentity(phrase: $phrase) {
    verified
    message
    deviceId
    ipAddress
    userAgent
  }
}`

// verify verification subscription
export const VERIFY_VERIFICATION_SUBSCRIPTION = gql`
subscription Subscription($userId: ID!) {
  identityValidityCheckingStatus(userId: $userId) {
    message
  }
}`

// Submit Feedback Mutation
export const SUBMIT_FEEDBACK_MUTATION = gql`
mutation Mutation($feedback: String!, $files: [Upload!], $category: String!) {
  addFeedback(feedback: $feedback, files: $files, category: $category) {
    message
    success
  }
}`

// Forgot Password Mutation
export const FORGOT_PASSWORD_MUTATION = gql`
mutation Mutation($email: String!) {
  forgotPassword(email: $email) {
    message
  }
}`

// Verify Email Mutation
export const VERIFY_EMAIL_MUTATION_FOR_FIND_ACCOUNT = gql`
mutation Mutation($email: String!, $otp: String!) {
  verifyPasswordResetOtp(email: $email, otp: $otp) {
    success
    message
    resetToken
  }
}`

// Reset Password Response Mutation
export const RESET_PASSWORD_RESPONSE_MUTATION = gql`
mutation Mutation($token: String!, $newPassword: String!) {
  resetPassword(token: $token, newPassword: $newPassword) {
    success
    message
  }
}`

// Deactivate Account Mutation
export const DEACTIVATE_ACCOUNT_MUTATION = gql`
mutation Mutation($password: String!, $deleteAccount: Boolean) {
  deactivateAccount(password: $password, deleteAccount: $deleteAccount) {
    message
    success
  }
}`

// Confirm Account deactivation Mutation
export const CONFIRM_ACCOUNT_DEACTIVATION_MUTATION = gql`
mutation ConfirmAccountDeactivation($token: String!) {
  confirmAccountDeactivation(token: $token) {
    success
    message
  }
}`

// Subscribe to Push Notifications Mutation
export const SUBSCRIBE_TO_PUSH_NOTIFICATIONS_MUTATION = gql`
mutation Mutation($subscription: JSON!) {
  subscribePushNotification(subscription: $subscription)
}`

// Get Entity Push Subscription Query
export const GET_ENTITY_PUSH_SUBSCRIPTION_QUERY = gql`
query GetEntityPushSubscription {
  getEntityPushSubscription {
    id
    status
    createdAt
  }
}`

// Unsubscribe from Push Notifications Mutation
export const UNSUBSCRIBE_FROM_PUSH_NOTIFICATIONS_MUTATION = gql`
mutation Mutation {
  unsubscribePushNotification
}`

export const LOGIN_APPROVAL_SUBSCRIPTION = gql`
subscription LoginApproval($approvalToken: String!) {
  loginApproval(approvalToken: $approvalToken) {
    approvalToken
    status
  }
}`;

export const FINALIZE_LOGIN_MUTATION = gql`
mutation FinalizeLogin($approvalToken: String!) {
  finalizeLogin(approvalToken: $approvalToken) {
    requiresApproval
    message
    user {
      id
      username
      identityVerificationStatus
    }
  }
}`;

export const TRUST_NEW_DEVICE_DETAILS_QUERY = gql`
query TrustNewDeviceDetails($token: String!) {
  trustNewDeviceDetails(token: $token) {
    deviceName
    country
    city
    latitude
    longitude
    loginTime
  }
}`;

export const REVIEW_NEW_DEVICE_MUTATION = gql`
mutation ReviewNewDevice($token: String!, $trust: Boolean!) {
  reviewNewDevice(token: $token, trust: $trust)
}`;

// Update Location Mutation
export const UPDATE_LOCATION_MUTATION = gql`
mutation VerifiedLocation($latitude: Float!, $longitude: Float!) {
  verifiedLocation(latitude: $latitude, longitude: $longitude) {
  location
    success
  }
}`

// Start Verification Query
export const START_VERIFICATION_TOKEN_QUERY = gql`
query Query {
  startKYCVerification
}`

// Verification Status Query
export const VERIFICATION_STATUS_QUERY_PROFILE = gql`
query GetVerificationStatus {
  getVerificationStatus {
    status
    attemptType
  }
}`

// Verification Status Query for Success Page
export const VERIFICATION_STATUS_QUERY_SUCCESS = gql`
query GetVerificationStatus {
  getVerificationStatus {
    status
    secretIssued
    message
    title
    attemptType
  }
}`

// Verify Fingerprint Mutation
export const VERIFY_FINGERPRINT_MUTATION = gql`
mutation Mutation($pubKeyFingerPrint: String!) {
  verificationEnroll(pubKeyFingerPrint: $pubKeyFingerPrint) {
    status
    message
  }
}`

// Generate ForceKYC Token Mutation
export const START_KYC_RECOVERY_SESSION_QUERY = gql`
query Query {
  startKycRecoverySession
}`

// Get Challenge Query
export const GET_CHALLENGE_QUERY = gql`
query Query {
  getChellage
}`

// Verify phase signature Mutation
export const VERIFY_PHASE_SIGNATURE_MUTATION = gql`
mutation Mutation($publicKeyPem: String!, $signatureBase64: String!, $challenge: String!) {
  verifySignature(publicKeyPem: $publicKeyPem, signatureBase64: $signatureBase64, challenge: $challenge) {
    verified
    message
  }
}`

// Remove profile image Mutation
export const REMOVE_PROFILE_IMAGE_MUTATION = gql`
mutation Mutation {
  removeProfile
}`

// Update Cover Image Mutation
export const UPDATE_COVER_IMAGE_MUTATION = gql`
mutation Mutation {
  removeCoverImage
}`

// Submit Identity Verification Request Mutation
export const SUBMIT_IDENTITY_VERIFICATION_REQUEST_MUTATION = gql`
mutation SubmitIdentityVerificationRequest($requestId: String!) {
  submitIdentityVerificationRequest(requestId: $requestId) {
    success
    message
    username
  }
}`

// Comment Delete Subscription
export const COMMENT_DELETE_SUBSCRIPTION = gql`
subscription Subscription($commentId: String!) {
  commentDeleted(commentId: $commentId) {
    comment
    commentId
  }
}`