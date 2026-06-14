import { GraphQLError } from "graphql";
import { ApprovalRepository } from "./approval.repository";
import { hashCNIC } from "../../verification/verification.helper";
import { UserRepository } from "../../user/user.repository";
import {
  ActorType,
  UserVerificationStatus,
  VerificationAttemptType,
} from "../../../common/enums/entity-type.enum";
import { Notification } from "../../../common/notification";
import { uploadService } from "../../upload/upload.service";
import { formatDate } from "../../../common/timezone/dateformat";
import { clearVerifiedIdentityCache } from "../../../common/redis/redisCache";
import { UsersElasticRepository } from "../../user/es.user";

const notification = new Notification();

export class ApprovalService {

  private approvalRepository = new ApprovalRepository();
  private userRepository = new UserRepository();
  private usersElasticRepository = new UsersElasticRepository();

  async getVerificationDashboardStats() {
    const verificationDashboardStats = await this.approvalRepository.getVerificationDashboardStats();
    return {
      pendingUsers: verificationDashboardStats.totalPending,
      pendingCompanies: 0,
      totalApproved: verificationDashboardStats.totalApproved,
      totalRejected: verificationDashboardStats.totalRejected,
    };
  }


  async checkIdentityExists(identifier: string, userId: string) {
    const { hmacLookup } = hashCNIC(identifier.trim());
        const cnicExists = await this.userRepository.cnicExists(hmacLookup, userId);
    if (cnicExists) {
      return {
        exists: true,
        message: "This ID Card is already registered with another account.",
      };
    }
    
    const verified = await this.userRepository.lastVerifiedVerificationRequest(userId);
    if (!verified || !verified.hmacLookup) {
      return {
        exists: false,
        message: null
      };
    }
    if (verified.hmacLookup === hmacLookup) {
      return {
        exists: false,
        message: null
      };
    }
    return {
      exists: true,
      message: "Identity mismatch detected: user is attempting verification with a different ID than previously verified.",
    };
  }
  async getApprovalStats() {
    return await this.approvalRepository.getApprovalStats();
  }

  async getUserVerifications(
    cursor: string | null,
    limit: number,
    filter: string,
    search?: string,
  ) {
    const result = await this.approvalRepository.getUserVerifications(
      cursor,
      limit,
      filter,
      search,
    );

    // Transform the data to match GraphQL schema
    const transformedVerifications = result.verifications.map(
      (verification: any) => ({
        id: verification.id,
        user: {
          id: verification.user.id,
          name: verification.user.name,
          username: verification.user.username,
          email: verification.user.email,
          profileImage: verification.user.profileImage,
        },
        status: verification.status,
        submitDate: verification.createdAt,
        updatedAt: verification.updatedAt,
        deviceName: verification.deviceName,
        attemptType: verification.attemptType as VerificationAttemptType,
      }),
    );

    return {
      verifications: transformedVerifications,
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      totalCount: result.totalCount,
    };
  }

  async getVerificationDetails(verificationId: string) {
    const result =
      await this.approvalRepository.getVerificationDetails(verificationId);
    // Transform the data to match GraphQL schema

    if (result.verification?.user?.location) {
      try {
        const jsonLocation = JSON.parse(result.verification.user.location);
        result.verification.user.location = `${jsonLocation.city}, ${jsonLocation.country}`;
      } catch (error) {
        result.verification.user.location = result.verification.user.location;
      }
    }
    return {
      id: result.verification.id,
      requestId: result.verification.requestId,
      user: {
        id: result.verification.user.id,
        name: result.verification.user.name,
        email: result.verification.user.email,
        username: result.verification.user.username,
        profileImage: result.verification.user.profileImage,
        location: result.verification.user.location,
      },
      status: result.verification.status,
      message: result.verification.message,

      // NEW structured fields
      rejectionReason: result.verification.rejectionReason,
      reviewNote: result.verification.reviewNote,
      reviewedBy: result.verification.reviewedBy
        ? {
            id: result.verification.reviewedBy.id,
            name: result.verification.reviewedBy.name,
            email: result.verification.reviewedBy.email,
            username: result.verification.reviewedBy.username,
            profileImage: result.verification.reviewedBy.profileImage,
          }
        : null,
      reviewedAt: result.verification.reviewedAt,

      submitDate: result.verification.createdAt,
      updatedAt: result.verification.updatedAt,
      documents: result.documents.map((doc: any) => ({
        id: doc.id,
        type: doc.type,
        documentUrl: doc.documentUrl,
        createdAt: doc.createdAt,
      })),
      faceImages: result.faceImages.map((face: any) => ({
        id: face.id,
        angle: face.angle,
        url: face.url,
        createdAt: face.createdAt,
      })),
    };
  }

  async getVerificationDetailsByStatus(
    verificationId: string,
    status: string,
  ) {
    const validStatuses = [
      UserVerificationStatus.VERIFIED,
      UserVerificationStatus.REJECTED,
      "VERIFIED",
      "REJECTED",
    ];
    if (!validStatuses.includes(status)) {
      throw new GraphQLError(
        `Invalid status. Must be VERIFIED or REJECTED`,
        { extensions: { code: "BAD_USER_INPUT" } },
      );
    }

    const result =
      await this.approvalRepository.getVerificationDetailsByStatus(
        verificationId,
        status,
      );

    if (result.user?.location) {
      try {
        const jsonLocation = JSON.parse(result.user.location);
        result.user.location = `${jsonLocation.city}, ${jsonLocation.country}`;
      } catch (error) {
        result.user.location = result.user.location;
      }
    }

    return {
      id: result.id,
      requestId: result.requestId,
      revoked: result.revoked,
      revokedAt: result.revokedAt,
      revokedReason: result.revokedReason,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        username: result.user.username,
        profileImage: result.user.profileImage,
        location: result.user.location,
      },
      status: result.status,
      rejectionReason: result.rejectionReason,
      reviewNote: result.reviewNote,
      reviewedBy: result.reviewedBy
        ? {
            id: result.reviewedBy.id,
            name: result.reviewedBy.name,
            email: result.reviewedBy.email,
            username: result.reviewedBy.username,
            profileImage: result.reviewedBy.profileImage,
          }
        : null,
      reviewedAt: result.reviewedAt,
      revokedBy: result.revokedBy
        ? {
            id: result.revokedBy.id,
            name: result.revokedBy.name,
            email: result.revokedBy.email,
            username: result.revokedBy.username,
            profileImage: result.revokedBy.profileImage,
          }
        : null,
      submitDate: result.createdAt,
      updatedAt: result.updatedAt,
    };
  }

  async adminReviewVerification(
    reviewerId: string,
    verificationId: string,
    cardNumber: string,
    action: string,
    rejectionReason?: string,
    reviewNote?: string,
  ) {
    const userVerification =
      await this.approvalRepository.getUserVerification(verificationId);
    if (!userVerification) {
      throw new GraphQLError(
        "This user is not yet submitted for verification.",
        { extensions: { code: "UNPROCESSABLE_ENTITY" } },
      );
    }

    if (userVerification.status === UserVerificationStatus.VERIFIED) {
      const formattedDate = userVerification?.updatedAt
        ? formatDate(new Date(userVerification.updatedAt))
        : "unknown date";
      const reviewerName = userVerification?.reviewedBy?.username || "unknown";
      throw new GraphQLError("This request is aready reviewed by " + reviewerName + " at " + formattedDate + ".", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }

    if (userVerification.status === UserVerificationStatus.REJECTED) {
      const formattedDate = userVerification?.updatedAt
        ? formatDate(new Date(userVerification.updatedAt))
        : "unknown date";
      const reviewerName = userVerification?.reviewedBy?.username || "unknown";
      throw new GraphQLError("This request is already reviewed by " + reviewerName + " at " + formattedDate + ".", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    
    // Validate the action
    if (!["APPROVE", "REJECT"].includes(action)) {
      throw new GraphQLError("Invalid action. Must be APPROVE or REJECT", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }

    if (action === "REJECT" && !rejectionReason && !reviewNote) {
      throw new GraphQLError(
        "Rejection reason or review note is required when rejecting",
        { extensions: { code: "BAD_USER_INPUT" } },
      );
    }

    if (action === "APPROVE" && !cardNumber) {
      throw new GraphQLError("Card number is required when approving", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    try {
      let reviewResult = null;
      let isSuccess = false;
      let userId = userVerification.userId;

      if (action === "APPROVE" && cardNumber) {
        const { salt, hash, hmacLookup } = hashCNIC(cardNumber);
        const { exists, message } = await this.checkIdentityExists(cardNumber, userVerification.userId);
        if (exists && message) {
          throw new GraphQLError(message, { extensions: { code: "UNPROCESSABLE_ENTITY" } });
        }
        const updatedVerification =
          await this.approvalRepository.approveVerification(
            verificationId,
            salt,
            hash,
            hmacLookup,
            reviewerId,
          );

          await this.userRepository.markUserAsVerified(userVerification.userId);
          await this.usersElasticRepository.updateUserInES({ id: userVerification.userId, verifiedBadge: true });
        await notification.notifyIdentityVerificationResult(
          null,
          ActorType.SYSTEM,
          userVerification.id,
          UserVerificationStatus.VERIFIED,
        );

        // clear the verified identity cache
        await clearVerifiedIdentityCache(userVerification.userId);
        
        reviewResult = {
          success: true,
          message: "Identity verification reviewed successfully",
          verification: {
            id: updatedVerification.id,
            status: updatedVerification.status,
          },
        };
        isSuccess = true;
      }
      if (action === "REJECT") {
        const updatedVerification =
          await this.approvalRepository.rejectVerification(
            verificationId,
            rejectionReason || "",
            reviewNote || "",
            reviewerId,
          );
        await notification.notifyIdentityVerificationResult(
          null,
          ActorType.SYSTEM,
          userVerification.id,
          UserVerificationStatus.REJECTED,
          rejectionReason,
          reviewNote || "",
        );
        reviewResult = {
          success: true,
          message: "Identity verification reviewed successfully",
          verification: {
            id: updatedVerification.id,
            status: updatedVerification.status,
          },
        };
        isSuccess = true;
      }
      if (isSuccess && userId) {
        const userVerificationData =
          await this.userRepository.getUserVerificationData(userId);
        userVerificationData.map(async (verification: any) => {
          if (
            verification.type === "CNIC_FRONT" ||
            verification.type === "CNIC_BACK"
          ) {
            const url = verification.documentUrl;
            await uploadService.deleteFile(url);
          } else {
            for (const faceImage of verification.faceImages) {
              const url = faceImage.url;
              await uploadService.deleteFile(url);
            }
          }
        });
        await this.userRepository.deleteUserVerificationData(userId);
      }
      if (reviewResult) return reviewResult;
    } catch (error: any) {
      return {
        success: false,
        message: error.message || "Failed to review verification",
        verification: null,
      };
    }
  }
}
