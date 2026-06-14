import gql from "graphql-tag";

export const pushSubscriptionTypeDefs = gql`
  type EntityPushSubscription {
    id: ID!
    status: Boolean!
    createdAt: String!
  }
  type Query {
    getEntityPushSubscription: EntityPushSubscription  @auth(emailVerified: true)
  }

  type Mutation {
    subscribePushNotification(subscription: JSON!): Boolean! @auth(emailVerified: true)
    unsubscribePushNotification: Boolean! @auth(emailVerified: true)
    deleteEntityPushSubscription(id: ID!): Boolean!
  }

  type Subscription {
    entityPushSubscription(entityId: ID!, entityType: String!): EntityPushSubscription
  }
`;