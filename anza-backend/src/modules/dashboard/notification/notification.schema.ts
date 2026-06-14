import { gql } from "graphql-tag";

export const notificationTypeDefs = gql`
 scalar JSON

  enum ActorType {
    USER
    COMPANY
    GUEST
    SYSTEM
  }

  type NotificationCount {
    count: Int
  }

  type Notification {
    id: ID!
    recipientId: ID!
    read: Boolean!
    createdAt: String!
    activity: Activity
  }
  type NotificationPreview {
    id: ID!
    createdAt: String!
    activity: ActivityPreview
  }
  type ActivityPreview {
    id: ID!
    type: String!
    entityType: String!
    createdAt: String!
    actorUser: ActivityActor
  }
  type Activity {
    id: ID!
    type: String!
    entityId: ID!
    entityType: String!
    metadata: JSON
    createdAt: String!
    actorType: ActorType
    actorUser: ActivityActor
  }

  type ActivityActor {
    id: ID!
    name: String!
    username: String
    profileImage: String
    verifiedBadge: Boolean!
  }

  type NotificationPreviewEdge {
    items: [NotificationPreview!]
  }

  type NotificationEdge {
    items: [Notification!]
    nextCursor: String
    hasMore: Boolean
  }
  extend type Query {
    notificationsCount: NotificationCount! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    getNotifications(
      query: String
      type: String
      cursor: String
      limit: Int = 5
    ): NotificationEdge! @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    notificationsPreview:  NotificationPreviewEdge @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  }

  extend type Mutation {
    markNotificationsAsSeen: NotificationCount!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    markNotificationAsRead(notificationId: String!): Boolean
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  } 
`;
