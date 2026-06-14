import { gql } from "graphql-tag";

export const approvalTypeDefs = gql`
  type ApprovalStats {
    pendingUsers: Int!
    pendingCompanies: Int!
    totalApproved: Int!
    totalRejected: Int!
  }

  enum VerificationStatusFilter {
    ALL
    PENDING
    INPROGRESS
    VERIFIED
    REJECTED
  }

  enum ReviewAction {
    APPROVE
    REJECT
  }

  enum VerificationAttemptType {
    NEW_VERIFICATION
    RECOVERY_VERIFICATION
    ADMIN_FORCED_VERIFICATION
  }
  type UserVerificationItem {
    id: ID!
    user: UserVerificationInfo!
    status: String!
    submitDate: String!
    updatedAt: String!
    deviceName: String
    attemptType: VerificationAttemptType
  }

  type UserVerificationInfo {
    id: ID!
    name: String!
    username: String!
    email: String!
    profileImage: String
  }

  type UserVerificationsConnection {
    verifications: [UserVerificationItem!]!
    nextCursor: String
    hasMore: Boolean!
    totalCount: Int!
  }

  type VerificationDocument {
    id: ID!
    type: String!
    documentUrl: String
    createdAt: String!
  }

  type FaceImageData {
    id: ID!
    angle: String!
    url: String!
    createdAt: String!
  }

  type VerificationDetailsUser {
    id: ID!
    name: String!
    email: String!
    username: String!
    profileImage: String
    location: String
  }

  type VerificationReviewer {
    id: ID!
    name: String!
    email: String!
    username: String!
    profileImage: String
  }

  type VerificationDetails {
    id: ID!
    requestId: String!
    user: VerificationDetailsUser!
    status: String!
    # NEW structured fields
    rejectionReason: String
    reviewNote: String
    reviewedBy: VerificationReviewer
    reviewedAt: String

    submitDate: String!
    updatedAt: String!
    documents: [VerificationDocument!]
    faceImages: [FaceImageData!]
  }

  type VerificationDetailsWithoutDocuments {
    id: ID!
    requestId: String!
    revoked: Boolean!
    revokedAt: String
    revokedReason: String
    revokedBy: VerificationReviewer
    user: VerificationDetailsUser!
    status: String!
    # NEW structured fields
    rejectionReason: String
    reviewNote: String
    reviewedBy: VerificationReviewer
    reviewedAt: String

    submitDate: String!
    updatedAt: String!
  }

  type ReviewVerificationResponse {
    success: Boolean!
    message: String!
    verification: verificationReturn!
  }
  type verificationReturn {
    id: ID!
    status: String!
  }
  type VerificationDashboardStats {
    pendingUsers: Int!
    pendingCompanies: Int!
    totalApproved: Int!
    totalRejected: Int!
  }

  type IdentityExistsResponse {
    exists: Boolean!
    message: String
  }

  type Query {
    approvalStats: ApprovalStats!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])

    identityExists(identifier: String!, userId: ID!): IdentityExistsResponse!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
    userVerifications(
      cursor: String
      limit: Int = 10
      filter: VerificationStatusFilter = ALL
      search: String
    ): UserVerificationsConnection! @auth(emailVerified: true)

    verificationDetails(verificationId: ID!): VerificationDetails!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])

    verificationDetailsByStatus(
      verificationId: ID!
      status: String!
    ): VerificationDetailsWithoutDocuments!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])

      verificationDashboardStats: VerificationDashboardStats!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  }

  type Mutation {
    adminReviewVerification(
      verificationId: ID!
      action: ReviewAction!
      rejectionReason: String
      reviewNote: String
      cardNumber: String
    ): ReviewVerificationResponse!
      @auth(emailVerified: true, roles: ["SUPER_ADMIN"])
  }
`;
