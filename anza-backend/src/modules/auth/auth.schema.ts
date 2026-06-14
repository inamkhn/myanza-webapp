import { gql } from "graphql-tag";

export const authTypeDefs = gql`
  directive @auth(
    roles: [String]
    permissions: [String]
    emailVerified: Boolean = false
  ) on FIELD_DEFINITION

  enum Role {
    USER
    ADMIN
  }
  type UserCompany {
    id: ID!
    name: String!
    displayName: String
    logo: String
    verified: Boolean!
    verifiedBadge: Boolean!
    role: String
  }

  enum IdentityVerificationStatus {
    NOT_APPLICABLE
    PENDING_IDENTITY_VERIFICATION
    IDENTITY_VERIFIED
  }
  type User {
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
    verifiedBadge: Boolean
    verified: Boolean
    roles: [Role!]!
    createdAt: String!
    companies: [UserCompany!]
  }
   type AuthUser {
    id: ID!
    username: String! 
    identityVerificationStatus: IdentityVerificationStatus!
   }
  type PublicUser {
    id: ID!
    username: String!
    name: String!
    bio: String
    location: String
    profileImage: String
    coverImage: String
    verifiedBadge: Boolean
    verified: Boolean
    website: String
    followers: Int!
    following: Int!
    isFollowing: Boolean
    createdAt: String!
    isBlockedByMe: Boolean
    isBlockedByEntity: Boolean
    entityUnavailable: Boolean
    entityUnavailableMessage: String
  }

  type AuthPayload {
    user: AuthUser!
    requiresApproval: Boolean
    approvalToken: String
    message: String
    trustedDeviceName: String
    approvalRequestedAt: String
    approvalExpiresAt: String
  }
  type VerifyEmailResponse {
    message: String!
  }
  type ResendOtpResponse {
    message: String!
  }
  input RegisterInput {
    name: String!
    username: String!
    email: String!
    password: String!
  }

  input LoginInput {
    email: String!
    password: String!
  }
  input ChangePasswordInput {
    oldPassword: String
    newPassword: String
  }

  type ChangePasswordResponse {
    success: Boolean!
    message: String!
  }
  type changeEmailResponse {
    success: Boolean!
    message: String!
    newEmail: String!
  }
  type ForgotPasswordResponse {
    message: String!
  }
  type VerifyPasswordResetOtpResponse {
    success: Boolean!
    message: String!
    resetToken: String!
  }
  type ResetPasswordResponse {
    success: Boolean!
    message: String!
  }
  type DeactivateAccountResponse {
    success: Boolean!
    message: String!
  }
  type ConfirmAccountDeactivationResponse {
    success: Boolean!
    message: String!
  }
  type TrustNewDeviceDetails {
    deviceName: String!
    country: String!
    city: String!
    latitude: Float!
    longitude: Float!
    loginTime: String!
  }
  enum LoginApprovalStatus {
    APPROVED
    DENIED
  }
  type LoginApprovalEvent {
    approvalToken: String!
    status: LoginApprovalStatus!
  }
  extend type Query {
    profile: Profile! @auth(emailVerified: true) 
    # @verificationSession
    trustNewDeviceDetails(token: String!): TrustNewDeviceDetails! @auth(emailVerified: true)
  }

  extend type Subscription {
    loginApproval(approvalToken: String!): LoginApprovalEvent!
  }

  extend type Mutation {
    register(input: RegisterInput): AuthPayload!
    login(input: LoginInput): AuthPayload!
    finalizeLogin(approvalToken: String!): AuthPayload!
    loginDashboard(input: LoginInput): AuthPayload!
    refreshToken: AuthPayload!
    verifyEmail(token: String!): VerifyEmailResponse @auth
    resendVerificationOtp: ResendOtpResponse! @auth
    logout: Boolean! @auth

    changePassword(input: ChangePasswordInput): ChangePasswordResponse!
      @auth(emailVerified: true)

    changeEmail(email: String!, password: String!): changeEmailResponse!
      @auth(emailVerified: true)

    resendEmailChangeOtp(email: String!): ResendOtpResponse
    verifyEmailChange(otp: String!): changeEmailResponse!

    verifyYourself: Boolean! @auth(emailVerified: true)

    forgotPassword(email: String!): ForgotPasswordResponse!

    verifyPasswordResetOtp(email: String!, otp: String!): VerifyPasswordResetOtpResponse!
    resetPassword(token: String!, newPassword: String!): ResetPasswordResponse!

    deactivateAccount(password: String!, deleteAccount: Boolean = false): DeactivateAccountResponse! @auth(emailVerified: true)
    confirmAccountDeactivation(token: String!): ConfirmAccountDeactivationResponse! @auth(emailVerified: true)

    reviewNewDevice(token: String!, trust: Boolean!): Boolean! @auth(emailVerified: true)
  }
`;
