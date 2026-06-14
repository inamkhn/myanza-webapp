import gql from "graphql-tag";

export const chatTypeDefs = gql`
  scalar DateTime
  scalar Upload

  enum MessageType {
    TEXT
    IMAGE
    VIDEO
    FILE
    AUDIO
  }

  enum ChatFilter {
    PENDING
    ACCEPTED
    BLOCKED
  }

  enum AccountStatus {
    ACTIVE
    DEACTIVATED
    DELETED
  }

  enum AttachmentType {
    IMAGE
    VIDEO
    FILE
    AUDIO
  }
  type ChatUser {
    id: ID!
    name: String
    profileImage: String
    username: String!
    verifiedBadge: Boolean
    accountStatus: AccountStatus
    canReceiveMessages: Boolean!
  }

  type ChatConnection {
    users: [ChatUser!]!
    nextCursor: ID
    hasMore: Boolean!
  }
  type ChatUnreadCount {
    unreadCount: Int!
    chatId: String!
  }

  type Chat {
    id: ID!
    createdAt: String
    requestedBy: String
    status: ChatFilter
    pendingFor: String
    members: [Member!]
    messages: [Message!]
    unreadCount: Int!

  }

  

  type ChatWithBlockInfo {
    id: ID!
    createdAt: String
    requestedBy: String
    status: ChatFilter
    pendingFor: String
    members: [Member!]
    messages: [Message!]
    unreadCount: Int!
    isBlockedByMe: Boolean!
  }

  type Audio {
    order: Int
    webmPath: String
    m4aPath: String
    waveform: String
    duration: Float
  }
  type Member {
    user: ChatUser
  }

  type Message {
    id: ID!
    content: String
    type: MessageType
    createdAt: String
    sender: ChatUser!
    delivered: Boolean
    read: Boolean
    deleted: Boolean
    replyToMessage: Message
    attachments: [Attachment!]
    audio: Audio
  }

  type Attachment {
    order: Int
    original: String
    preview: String
    thumbnail: String
    type: AttachmentType!
  }

  type PaginatedChats {
    data: [ChatWithBlockInfo!]!
    accepted: Int
    pending: Int
    blocked: Int
    nextCursor: ID
    hasMore: Boolean!
  }
  type PaginatedMessages {
    data: [Message!]!
    member: Member
    nextCursor: ID
    hasMore: Boolean!
  }
  type MessageRead {
    success: Boolean
    unreadCount: Int
  }
  type DeleteBlockChat {
    success: Boolean
    chatId: String
  }
  type TotalChatUnreadCount {
    userId: String!
    count: Int
  }
  enum AcceptChatRequest {
    ACCEPTED
    REJECTED
  }

  type MessageDelivered {
    messageIds: [ID!]!
    chatId: ID!
    userId: ID!
  }

  type MessageReadUpdate {
    messageIds: [ID!]!
    chatId: ID!
    userId: ID!
  }
  type ChatTyping {
    chatId: ID!
    typing: Boolean!
    userId: ID!
  }
  type ChatBlocked {
    chatId: ID!
    userId: ID!
  }
  type ChatUnblocked {
    chatId: ID!
    userId: ID!
  }
  type Query {
    getMessages(chatId: ID!, limit: Int = 10, cursor: ID): PaginatedMessages!
      @auth(emailVerified: true)
    getChats(query: String, filter: ChatFilter, cursor: ID, limit: Int = 10): PaginatedChats!
      @auth(emailVerified: true)
    getChat(chatId: ID!): Chat @auth(emailVerified: true)
    searchUserForChat(query: String, limit: Int = 5, cursor: ID): ChatConnection
    totalChatsUnreadCount: TotalChatUnreadCount @auth(emailVerified: true)
  }

  type Mutation {
    sendMessage(
      recieverId: ID!
      content: String!
      replyToMessageId: ID
      type: MessageType
      files: [Upload]
    ): Message @auth(emailVerified: true)
    deleteMessage(messageId: ID!, forEveryone: Boolean = false): Boolean
      @auth(emailVerified: true)
    markChatAsRead(chatId: ID!): MessageRead @auth(emailVerified: true)
    acceptChatRequest(chatId: ID!, action: AcceptChatRequest): Chat
      @auth(emailVerified: true)
    deleteChat(chatId: ID!): DeleteBlockChat @auth(emailVerified: true)
    blockChat(chatId: ID!): DeleteBlockChat @auth(emailVerified: true)
    unblockChat(chatId: ID!): DeleteBlockChat @auth(emailVerified: true)
  }

  type Subscription {
    messageReceived(chatId: ID!): Message
    messageDeleted(chatId: ID!): Message!
    newChat(userId: ID!): Chat!
    chatUnreadCount(userId: ID!): ChatUnreadCount
    totalChatsUnreadCount(userId: ID!): TotalChatUnreadCount
    messageDelivered(chatId: ID!, userId: ID!): MessageDelivered!
    messageRead(chatId: ID!, userId: ID!): MessageReadUpdate!
    chatTyping(chatId: ID!, userId: ID!): ChatTyping!
    onChatBlocked(chatId: ID!, userId: ID!): ChatBlocked!
    onChatUnblocked(chatId: ID!, userId: ID!): ChatUnblocked!
  }
`;
