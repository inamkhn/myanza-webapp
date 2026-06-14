import gql from "graphql-tag";

export const companyTypeDefs = gql`

  scalar Upload
  enum Role {
    ADMIN
    EDITOR
    MEMBER
    OWNER
  }
  enum CompanyType {
    INDIVIDUAL
    PRIVATE
    PUBLIC
  }
  enum CompanyStatus {
    PENDING
    APPROVED
    REJECTED
    BLOCKED
    INPROGRESS
  }
  enum CompanyDocumentType {
    REGISTRATION_CERTIFICATE
    TAX_REGISTRATION_CERTIFICATE
    ADDRESS_PROOF_CERTIFICATE
    OTHER
  }
  enum CompanyDocumentStatus {
    PENDING
    APPROVED
    REJECTED
  }
  enum InviteStatus {
    ACCEPTED
    REJECTED
  }
  type PublicUser {
    id: ID!
    username: String!
    name: String!
    profileImage: String
    verified: Boolean
  }
  type Employee {
    id: ID!
    role: Role
    user: PublicUser
  }
  type Company {
    id: ID!
    name: String!
    email: String!
    displayName: String!
    handle: String
    logo: String
    verified: Boolean!
    status: CompanyStatus!
    type: CompanyType
    description: String
    website: String
    location: String
    employees: [Employee!]
    posts: [Post!]
  }

  type CreateCompanyResponse {
    id: ID!
    email: String!
    displayName: String!
    handle: String
    logo: String
    coverImage: String
    verified: Boolean!
    status: CompanyStatus!
    type: CompanyType
    description: String
    website: String
    location: String
  }
  type PublicCompany {
    id: ID!
    displayName: String!
    bio: String
    location: String
    profileImage: String
    coverImage: String
    verified: Boolean
    verifiedBadge: Boolean!
    website: String
    followers: Int!
    following: Int!
    isFollowing: Boolean
    createdAt: String!
    blocked: Boolean
    isBlockedByMe: Boolean
    isBlockedByEntity: Boolean
    entityUnavailable: Boolean
    entityUnavailableMessage: String
  }
  type EntityUnavailable {
    entityUnavailable: Boolean!
    entityUnavailableMessage: String!
  }

  type CompanyMedia {
    id: ID!
    registrationCertificate: String
    registrationCertificateStatus: CompanyDocumentStatus
    taxRegistration: String
    taxRegistrationStatus: CompanyDocumentStatus
    addressProof: String
    addressProofStatus: CompanyDocumentStatus
    otherDocuments: [String]
    otherDocumentsStatus: [CompanyDocumentStatus]
  }

  input CreateCompanyInput {
    email: String!
    companyName: String!
    type: CompanyType!
    logo: Upload
    logoCropX: Int
    logoCropY: Int
    logoCropWidth: Int
    logoCropHeight: Int
    coverImage: Upload
    coverCropX: Int
    coverCropY: Int 
    coverCropWidth: Int
    coverCropHeight: Int
    description: String
    website: String
    location: String
  } 
  input UpdateCompanyInput {
    companyName: String
    type: CompanyType
    logo: Upload
    logoCropX: Int
    logoCropY: Int
    logoCropWidth: Int
    logoCropHeight: Int
    coverImage: Upload
    coverCropX: Int
    coverCropY: Int
    coverCropWidth: Int
    coverCropHeight: Int
    description: String
    website: String
    location: String
  }
  type CompanyMember {
    id: ID!
    role: Role
    status: String
    joinedAt: String
    createdAt: String
    user: PublicUser!
  }
  type CompanyDocumentInfo {
    id: ID!
    type: CompanyDocumentType!
    url: String!
    status: CompanyDocumentStatus!
    rejectionReason: String
    fileType: String
    fileSize: Int
    createdAt: String
    updatedAt: String
  }
  type CompanyConnection {
    id: ID!
    name: String!
    email: String!
    displayName: String
    handle: String
    logo: String
    type: CompanyType
    description: String
    website: String
    location: String
    status: CompanyStatus
    companyDocuments: [CompanyDocumentInfo!]
    employees: [CompanyMember!]
  }
  input UploadDocumentInput {
    document: Upload
    name: CompanyDocumentType
  }
  input InviteMember {
    userId: ID!
    role: Role
  }
  type SearchMemberConnection {
    members: [PublicUser!]
    nextCursor: String
    hasMore: Boolean
  }

  type handleInvitationResponse {
    status: InviteStatus
    company: Company
  }

  type InviteMemberConnection {
    members: [CompanyMember!]
  }

  type SubmitCompanyResponse {
    success: Boolean!
    message: String!
  }
  extend type Query {
    getCompany(id: ID!): CompanyConnection! @auth(emailVerified: true)
    searchMembersToInvite(
      companyId: ID!
      query: String = ""
      cursor: ID
      limit: Int = 10
    ): SearchMemberConnection @auth(emailVerified: true)
  }
  extend type Mutation {
      createCompany(input: CreateCompanyInput!): CreateCompanyResponse!
        @auth(emailVerified: true)
      uploadDocuments(companyId: ID!, input: UploadDocumentInput!): CompanyMedia
        @auth(emailVerified: true)
    removeMedia(
      companyId: ID!
      url: String!
      type: CompanyDocumentType
    ): CompanyMedia @auth(emailVerified: true)

    inviteMembers(
      companyId: ID!
      InviteMembers: [InviteMember!]
    ): InviteMemberConnection @auth(emailVerified: true)

    handleInvitation(
      companyId: ID!
      status: InviteStatus!
    ): handleInvitationResponse! @auth(emailVerified: true)

    removeMember(companyId: ID!, memberId: ID!): Boolean!
      @auth(emailVerified: true)

    changeMemberRole(memberId: ID!, companyId: ID!, role: Role!): CompanyMember!

    submitForVerification(companyId: ID!): SubmitCompanyResponse
      @auth(emailVerified: true)
    updateCompany(companyId: ID!, input: UpdateCompanyInput!): CreateCompanyResponse!
      @auth(emailVerified: true)
  }

  extend type Subscription {
    company(userId: String!): Company!
  }
`;
