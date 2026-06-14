export const Role = ["ADMIN", "EDITOR", "MEMBER"]

export enum EntityType {
    USER = "USER",
    COMPANY = "COMPANY",
  }

  export enum UserVerificationStatus {
    PENDING = "PENDING",
    REJECTED = "REJECTED",
    VERIFIED = "VERIFIED",
    INPROGRESS = "INPROGRESS",
    NOT_STARTED = "NOT_STARTED",
  }

  export enum VeerificationDocumentType {
    CNIC_FRONT = "CNIC_FRONT",
    CNIC_BACK = "CNIC_BACK",
    FACE_IMAGE = "FACE_IMAGE",
    PASSPORT_FRONT = "PASSPORT_FRONT",
    PASSPORT_BACK = "PASSPORT_BACK",
    DRIVING_LICENSE_FRONT = "DRIVING_LICENSE_FRONT",
    DRIVING_LICENSE_BACK = "DRIVING_LICENSE_BACK",
    VOTER_ID_FRONT = "VOTER_ID_FRONT",
    VOTER_ID_BACK = "VOTER_ID_BACK",
    OTHER = "OTHER",
  }

  export enum  FaceAngle {
    CENTER = "CENTER",
    UP = "UP",
    RIGHT = "RIGHT",
    DOWN = "DOWN",
    LEFT = "LEFT",
  }

  export enum ReportEntityType {
    USER = "USER",
    COMPANY = "COMPANY",
    POST = "POST",
    COMMENT = "COMMENT",
  }

  export enum identityVerification {
    NOT_APPLICABLE = "NOT_APPLICABLE",
    PENDING_IDENTITY_VERIFICATION = "PENDING_IDENTITY_VERIFICATION",
    IDENTITY_VERIFIED = "IDENTITY_VERIFIED",
  }

  export enum FeedbackCategory {
    SUGGESTION = "SUGGESTION",
    BUG = "BUG",
    PERFORMANCE = "PERFORMANCE",
  }

  export enum ActorType {
    USER = "USER",
    COMPANY = "COMPANY",
    GUEST = "GUEST",
    SYSTEM = "SYSTEM",
  }

  export enum VerificationAttemptType {
    NEW_VERIFICATION = "NEW_VERIFICATION",
    RECOVERY_VERIFICATION = "RECOVERY_VERIFICATION",
    ADMIN_FORCED_VERIFICATION = "ADMIN_FORCED_VERIFICATION",
  }

  export enum AccountStatus {
    ACTIVE = 'ACTIVE',              
    DEACTIVATED = 'DEACTIVATED',
    DELETED = 'DELETED'
  }