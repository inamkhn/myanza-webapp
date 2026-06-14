// types/chatTypes.ts

export interface ChatUser {
    id: string;
    name: string;
    profileImage: string | null;
    username: string;
    verifiedBadge: boolean;
    accountStatus: string;
    canReceiveMessages: boolean;
  }
  
  export interface ChatMember {
    user: ChatUser;
  }
  
  export interface ChatMessage {
    id: string;
    content: string;
    deleted: boolean;
    delivered: boolean;
    read: boolean;
    createdAt: string;
    attachments?: Attachment[];
  }
  
  export interface ChatItem {
    id: string;
    createdAt?: string;
    members: ChatMember[];
    messages: ChatMessage[];
    pendingFor: string
    requestedBy: string
    unreadCount: number
    status: string
    isBlockedByMe?: boolean
  }
  
  export interface GetChatsResponse {
    getChats: {
      data: ChatItem[];
      pending: number
      accepted: number
      blocked: number
    nextCursor?: string | null
    hasMore: boolean
    };
  }
  
  export interface GetChatsVariables {
    limit?: number;
    cursor?: string;
    filter?: string;
    query?: string;
  }
  
  // Message sender info
export interface MessageSender {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
}

export interface ChatMember {
  user: ChatUser
}

// Each chat message
export interface ChatMessage {
  id: string;
  content: string;
  deleted: boolean;
  delivered: boolean;
  read: boolean;
  createdAt: string;
  sender: MessageSender;
  type: MessageType;          // add type if not present
  attachments?: Attachment[]; // optional
  replyToMessage?: {
    id: string;
    content: string;
    sender: {
      id: string;
      name: string;
    };
  }; // optional reply message
}

// The query response structure
export interface GetMessagesResponse {
  getMessages: {
    data: ChatMessage[];
    hasMore: boolean;
    nextCursor: string | null;
    member: ChatMember
  };
}

// The query variables
export interface GetMessagesVariables {
  chatId: string;
  limit?: number;
  cursor?: string;
  filter?: string
}


export type MessageType = "TEXT" | "IMAGE" | "FILE"; // extend if needed

export interface Attachment {
  id: string;
  messageId?: string;
  type: MessageType;
  preview: string;
  order: number
}

export interface User {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
}

export interface Message {
  id: string;
  content: string;
  createdAt: string;
  sender: User;
  type: MessageType;
  attachments?: Attachment[];
  replyToMessage?: Message; // For reply messages
}

export interface SendMessageResponse {
  sendMessage: Message;
}

export interface MessageReceivedResponse {
  messageReceived: ChatMessage;
}

/** Payload from messageDelivered(chatId, userId) subscription */
export interface MessageDeliveredPayload {
  messageIds: string[];
  chatId: string;
  userId: string;
}

export interface MessageDeliveredResponse {
  messageDelivered: MessageDeliveredPayload;
}

export interface MessageDeliveredVars {
  chatId: string;
  userId: string;
}

/** Payload from messageRead(chatId, userId) subscription */
export interface MessageReadPayload {
  messageIds: string[];
  chatId: string;
  userId: string;
}

export interface MessageReadResponse {
  messageRead: MessageReadPayload;
}

export interface MessageReadVars {
  chatId: string;
  userId: string;
}

export interface ChatTypingPayload {
  chatId: string;
  typing: boolean;
  userId: string;
}

export interface ChatTypingResponse {
  chatTyping: ChatTypingPayload;
}

export interface ChatTypingVars {
  chatId: string;
  userId: string;
}

// ✅ TypeScript types for the subscription result
export interface ChatMessage {
  content: string;
  deleted: boolean;
  delivered: boolean;
  read: boolean;
  type: MessageType;
}

export interface ChatMemberUser {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
  verifiedBadge: boolean;
  accountStatus: string;
  canReceiveMessages: boolean;
  // isDeleted: boolean;
}

export interface ChatMember {
  user: ChatMemberUser;
}

export interface NewChatData {
  newChat: {
    id: string;
    messages: ChatMessage[];
    members: ChatMember[];
    pendingFor: string
      requestedBy: string
      unreadCount: number
      status: string
  };
}

export interface NewChatVars {
  userId: string;
}

// 📦 For unread chat count subscription
export interface UnreadChatCountData {
  chatUnreadCount: {
    chatId: string;
    unreadCount: number;
    __typename?: string;
  };
}

export interface UnreadChatCountVars {
  userId: string;
}

// ✅ For Mark As Read Chat Mutation
export interface MarkAsReadChatVars {
  chatId?: string;
}

export interface MarkAsReadChatData {
  markChatAsRead: {
    success: boolean;
    unreadCount: number;
  };
}

// Search User For Chat Type
export interface SearchUser {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
}

export interface SearchUserForChatResponse {
  searchUserForChat: {
    hasMore: boolean;
    nextCursor: string | null;
    users: SearchUser[];
  };
}

export interface SearchUserForChatVars {
  query?: string;
  limit?: number;
  cursor?: string;
}

// Accpete and reject the chat request type 
export type AcceptChatAction = "ACCEPTED" | "REJECTED" | "BLOCKED";

export interface AcceptChatRequestData {
  acceptChatRequest: {
    pendingFor: string | null;
  };
}

export interface AcceptChatRequestVars {
  chatId: string;
  action: AcceptChatAction;
}

// 🟣 Remove Chat Mutation Types
export interface RemoveChatData {
  deleteChat: {
    chatId: string;
    success: boolean;
  };
}

export interface RemoveChatVars {
  chatId: string;
}

// ✅ TypeScript types for blocking chat
export interface BlockChatData {
  blockChat: {
    chatId: string;
    success: boolean;
  };
}

export interface BlockChatVars {
  chatId: string;
}

// ✅ TypeScript types for Un_blocking chat
export interface UnBlockChatData {
  unblockChat: {
    chatId: string;
    success: boolean;
  };
}

export interface UnBlockChatVars {
  chatId: string;
}

// Total unread count chat types
export interface TotalChatsUnreadCountResponse {
  totalChatsUnreadCount: {
    count: number;
    userId: string;
  };
}

// ✅ TypeScript types for subscription
export interface TotalChatUnreadCountData {
  totalChatsUnreadCount: {
    count: number;
    userId: string;
  };
}

export interface TotalChatUnreadCountVars {
  userId?: string;
}