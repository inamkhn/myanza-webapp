import { gql } from "graphql-tag";

export const userTypeDefs = gql`
  scalar Upload

  union PublicEntity = PublicUser | PublicCompany | EntityUnavailable

  extend type Query {
    getUsers: [User!]
    searchUsers(query: String!, cursor: ID, limit: Int = 10): SearchUserPaginated
    getEntity(searchKey: ID!, entityType: EntityType): PublicEntity
    blockedEntitiesCount: Int @auth(emailVerified: true)
    blockedEntities(cursor: ID, limit: Int = 10): BlockedEntities @auth(emailVerified: true)
  }

  enum BlockerType {
    USER
    COMPANY
  }
  enum EntityType {
    USER
    COMPANY
  }

  enum TargetType {
    USER
    COMPANY
  }
  enum CompanyStatus {
    PENDING
    APPROVED
    REJECTED
    BLOCKED
    INPROGRESS
  }
  type BlockedEntities {
      count: Int!
      entities: [BlockedEntity]!
      nextCursor: ID
      hasMore: Boolean!
  }
  type SearchUserPaginated {
    users: [SearchUser!]
    nextCursor: ID
    hasMore: Boolean!
  }
  type UserCompany {
    id: ID!
    name: String!
    displayName: String
    logo: String
    verified: Boolean!
    verifiedBadge: Boolean!
    status: CompanyStatus
  }
  type UserShortInfo {
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verifiedBadge: Boolean
    verified: Boolean!
  }

  enum IdentityVerificationStatus {
    NOT_APPLICABLE
    PENDING_IDENTITY_VERIFICATION
    IDENTITY_VERIFIED
  }
  enum ProfileVisibility {
    PUBLIC
    PRIVATE
  }
  type BlockedUser {
    id: ID!
    followers: Int!
    following: Int!
    profileImage: String
    name: String
    username: String!
    verifiedBadge: Boolean!
    blockedAt: String!
  }
  type BlockedCompany {
    id: ID!
    followers: Int!
    following: Int!
    logo: String
    displayName: String!
    name: String
    verifiedBadge: Boolean!
    blockedAt: String!
  }
  type EntityUnavailable {
    entityUnavailable: Boolean!
    entityUnavailableMessage: String!
  }
  type UserProfile {
    id: ID!
    username: String!
    name: String!
    email: String!
    bio: String
    followers: Int!
    following: Int!
    location: String
    website: String
    profileImage: String
    coverImage: String
    verifiedBadge: Boolean!
    verified: Boolean!
    roles: [Role!]!
    createdAt: String!
    companies: [UserCompany!]
    identityVerificationStatus: IdentityVerificationStatus!
    visibility: ProfileVisibility!
  }

  type CompanyProfile {
    id: ID!
    name: String!
    email: String!
    displayName: String!
    verified: Boolean!
    verifiedBadge: Boolean!
    logo: String
    coverImage: String
    type: String
    status: String
    description: String
    website: String
    location: String
    user: UserShortInfo
    followers: Int!
    following: Int!
  }
  type BlockEntityInfo {
    id: ID!
    blockerType: BlockerType!
    blockerId: String!
    targetType: TargetType!
    targetId: String!
    createdAt: String!
  }
  type UnblockEntityInfo {
    targetId: ID!
    targetType: TargetType
    blocked: Boolean
  }

  union Profile = UserProfile | CompanyProfile
  union BlockedEntity = BlockedUser | BlockedCompany

  type Mutation {
    updateUserProfile(
      name: String
      bio: String
      website: String
      profileImage: Upload
      profileCropX: Int
      profileCropY: Int
      profileCropWidth: Int
      profileCropHeight: Int
    ): User!

    updateCoverImage(
      coverImage: Upload
      coverCropX: Int
      coverCropY: Int
      coverCropWidth: Int
      coverCropHeight: Int
    ): User!

    switchProfile(companyId: String): Profile @auth(emailVerified: true)
    removeProfile: Boolean! @auth(emailVerified: true)
    removeCoverImage: Boolean! @auth(emailVerified: true)
    blockEntity(targetId: String, targetType: TargetType): BlockEntityInfo!
      @auth(emailVerified: true)
    unblockEntity(targetId: String, targetType: TargetType): UnblockEntityInfo!
      @auth(emailVerified: true)
    setProfileVisibility(visibility: ProfileVisibility): ProfileVisibility! @auth(emailVerified: true)
  }
`;
