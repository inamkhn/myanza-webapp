import { gql } from "graphql-tag";

export const followTypeDefs = gql`

  enum Role {
    USER
    ADMIN
  }
  enum EntityType {
    USER
    COMPANY
  }
  type User {
    id: ID!
    username: String!
    name: String!
    email: String!
    profileImage: String
    verifiedBadge: Boolean!
    verified: Boolean!
  }
   type CompanyFollowEdge {
    id: ID!
    name: String!
    logo: String
    verified: Boolean
    verifiedBadge: Boolean!
    description: String
    isFollowing: Boolean
    canFollow: Boolean
  }
  type UserFollowEdge {
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verified: Boolean
    verifiedBadge: Boolean!
    bio: String
    isFollowing: Boolean
    canFollow: Boolean
  }
  type FollowEdge {
    user: UserFollowEdge
    company: CompanyFollowEdge
  }
  type Company {
    id: ID!
    name: String!
    email: String!
    logo: String
    followers: [Follow]
    following: [Follow]
  }

  type Follow {
    id: ID!
    followerUser: User
    followerCompany: Company
    followingUser: User
    followingCompany: Company
    createdAt: String!
  }

  type FollowConnection {
    edge: [FollowEdge!]
    nextCursor: String
    hasMore: Boolean!
  }

  type FollowSuggestion {
    id: ID!
    username: String!
    name: String!
    verified: Boolean!
    verifiedBadge: Boolean!
    profileImage: String
  }

  type FollowerView {
    id: ID!
    entityType: EntityType!
    isFollowing: Boolean!
    followingCount: Int!
  }

  type FollowingView {
    id: ID!
    entityType: EntityType!
    followerCount: Int!
  }

  union FollowUpdate = FollowerView | FollowingView

  type FollowToggleResponse {
    isFollowing: Boolean!
  }

  type Query {
    entityFollowers(
      verified: Boolean
      entityId: ID
      entityType: EntityType
      cursor: ID
      limit: Int = 10
    ): FollowConnection
    entityFollowings(
      entityId: ID
      entityType: EntityType
      cursor: ID
      limit: Int = 10
    ): FollowConnection
    followSuggestions(limit: Int = 5): [FollowSuggestion!]
  }

  type Mutation {
    toggleFollow(
      targetId: String
      targetType: EntityType
    ): FollowToggleResponse!
  }
  type Subscription {
    followUpdated(entityId: ID!): FollowUpdate!
  }
`;
