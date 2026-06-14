import gql from "graphql-tag";

export const notificationTypeDefs = gql`

 scalar JSON
  type ActivityActor {
    id: ID!
    name: String!
    username: String
    profileImage: String
    verifiedBadge: Boolean!
  }
  type ActivityPost {
    slug: String!
  }

  type ActivityComment {
    post: ActivityPost!
  }
  type ActivityCompany {
    id: ID!
    name: String
    displayName: String!
    logo: String
    verifiedBadge: Boolean!
  }

  enum ActorType {
    USER
    COMPANY
    GUEST
    SYSTEM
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
    actorCompany: ActivityCompany
  }

  type Notification {
    id: ID!
    recipientId: ID!
    read: Boolean!
    createdAt: String!
    activity: Activity
  }
  type NotificationEdge {
    items: [Notification!]
    nextCursor: String
    hasMore: Boolean
    totalCount: Int
  }
  type NotificationCount {
    count: Int
  }
  type NotificationTypes {
    id: ID!
    label: String!
    description: String!
    children: [NotificationTypes!]
    muted: Boolean!
    disabledByParent: Boolean!
  }
  type NotificationSetting {
    entityId: ID!
    entityType: String!
    enabled: Boolean!
  }
  type UpdateNotificationTypeResponse {
    success: Boolean!
    notificationTypeId: ID!
    enabled: Boolean
    node: NotificationTypes
  }
  type DeleteNotificationsResponse {
    success: Boolean!
    notificationIds: [ID!]
    deletedCount: Int!
  }
  extend type Query {
    notificationsCount: NotificationCount! @auth(emailVerified: true)
    getNotifications(
      query: String
      type: String
      cursor: String
      limit: Int = 5
    ): NotificationEdge! @auth(emailVerified: true)

    notificationSettings: [NotificationTypes!] @auth(emailVerified: true)
  }

  extend type Mutation {
    markNotificationAsRead(notificationId: String!): Boolean
      @auth(emailVerified: true)
    updateNotificationSetting(
      notificationTypeId: String!
    ): UpdateNotificationTypeResponse! @auth(emailVerified: true)

    markNotificationsAsSeen: NotificationCount
      @auth(emailVerified: true)

    deleteNotification(notificationId: String!): Boolean
      @auth(emailVerified: true)

    deleteNotifications(notificationIds: [String!]!): DeleteNotificationsResponse
      @auth(emailVerified: true)
  }

  extend type Subscription {
    newNotification(userId: String): NotificationCount
  }
`;
