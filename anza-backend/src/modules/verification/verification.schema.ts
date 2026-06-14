import { gql } from "graphql-tag";

export const verificationTypeDefs = gql`

  scalar Upload

  type verificationDocument {
    type: VerificationDocumentType
    temporaryUrl: String
  }
  type verificationDocumentsReturn {
    documents: [verificationDocument!]!
    username: String!
    requestId: String!
    attemptType: VerificationAttemptType
  }
  type KYCEnrollStatus {
    status: String!
    message: String!
  }
  type VerifySignatureResponse {
    verified: Boolean!
    message: String!
  }
  type userVerificationReturn {
    id: ID!
    verified: Boolean
  }
  enum VerificationDocumentType {
    CNIC_FRONT
    CNIC_BACK
    FACE_IMAGE
    PASSPORT_FRONT
    PASSPORT_BACK
    DRIVING_LICENSE_FRONT
    DRIVING_LICENSE_BACK
    VOTER_ID_FRONT
    VOTER_ID_BACK
    OTHER
  }
  enum FaceAngle {
    CENTER
    LEFT
    RIGHT
    UP
    DOWN  
  }

  enum VerificationAttemptType {
    NEW_VERIFICATION
    RECOVERY_VERIFICATION
    ADMIN_FORCED_VERIFICATION
  }
  input UploadVerificationDocumentInput {
    file: Upload
    name: VerificationDocumentType
    faceAngle: FaceAngle
    cropX: Int
    cropY: Int
    cropWidth: Int
    cropHeight: Int
    requestId: String
    attemptType: VerificationAttemptType
  }
  type UserVerificationStatus {
    status: VerificationStatus!
    secretIssued: Boolean
    message: String
    title: String
    attemptType: VerificationAttemptType
  }
  enum VerificationStatus {
    PENDING
    REJECTED
    FAILED
    VERIFIED
    INPROGRESS
    NOT_STARTED
  }
  type VerifyIdentityResponse {
    verified: Boolean!
    message: String
    deviceId: String
    ipAddress: String
    userAgent: String
  }
  type SubmitVerificationRequestResponse {
    success: Boolean!
    message: String!
    username: String!
  }
  type identityValidityCheckingStatusReturn {
    message: String!
  }
  type verifiedLocationReturn {
    success: Boolean!
    location: String!
  }
  extend type Query {
    kYCToken: String! @auth(emailVerified: true)
    getChellage: String! @auth(emailVerified: true)
    getVerificationStatus: UserVerificationStatus! @auth(emailVerified: true)
    startKYCVerification: Boolean! @auth(emailVerified: true)
    startKycRecoverySession: Boolean! @auth(emailVerified: true)
  }

  extend type Mutation {
    startVerification(token: String!): Boolean @auth(emailVerified: true)
    verificationEnroll(pubKeyFingerPrint: String!): KYCEnrollStatus!
      @auth(emailVerified: true)

    verifySignature(
      publicKeyPem: String!
      signatureBase64: String!
      challenge: String!
    ): VerifySignatureResponse! @auth(emailVerified: true)

    uploadVerificationDocument(
      input: UploadVerificationDocumentInput!
    ): verificationDocumentsReturn! @auth(emailVerified: true)
    
    verifiedLocation(latitude: Float!, longitude: Float!): verifiedLocationReturn! @auth(emailVerified: true)
    submitIdentityVerificationRequest(requestId: String!): SubmitVerificationRequestResponse! @auth(emailVerified: true)

  }
  type Subscription {
    userVerificationUpdates(userId: ID!): userVerificationReturn
    userVerificationStatus(userId: ID!): Boolean!
    identityValidityCheckingStatus(userId: ID!): identityValidityCheckingStatusReturn!
  }
`;
