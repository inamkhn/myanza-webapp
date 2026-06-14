import { GraphQLError } from "graphql";
import { prisma } from "../../prisma";
import {
  generateVerificationToken,
  verifyAccessToken,
  signAccessToken,
} from "../../utils/jwt";
import { Response } from "express";
import {
  kycEnrollSchema,
  verifyChallengeSchema,
} from "./verification.validation";
import { calculateEd25519Fingerprint, checkIdentityValidationUsingModel, generateDummyKycPhrase, generateRequestId, hashKycPhrase, validateWithModel, verifyEd25519Signature } from "./verification.helper";
import { UserService } from "../user/user.service";
import { VerificationRepository } from "./verification.repository";
import { pubsub, redisClient } from "../../common/pubsub";
import crypto from "crypto";
import {
  IDENTITY_VALIDITY_CHECKING_STATUS,
  USER_VERIFICATION_STATUS,
  USER_VERIFICATION_UPDATES,
} from "./verification.constants";
import { UploadService } from "../upload/upload.service";
import { ActorType, VerificationDocumentType } from "@prisma/client";
import {
  FaceAngle,
  UserVerificationRevocationReason,
  UserVerificationStatus,
  VerificationAttemptType,
  VerificationSessionRevokedReason,
} from "../../common/enums/entity-type.enum";
import { reverseGeocode } from "../../common/Geocoding/reverseGeocode";
import { UserRepository } from "../user/user.repository";
import { Notification } from "../../common/notification";
import { setCookie } from "../../common/cookie/cookie";
import { getRequestMeta } from "../../common/requestMeta/request.meta";
import { getDeviceInfo } from "../../common/parser";
import { clearCookies } from "../auth/auth.helper";


const uploadService = new UploadService();
const userService = new UserService();
const verificationRepository = new VerificationRepository();
const userRepository = new UserRepository();
const notification = new Notification();



export class VerificationService {
  async submitIdentityVerificationRequest(userId: string, username: string, requestId: string, req: any, res: any) {

    const verificationRequestId = requestId

    if (!verificationRequestId) {
      throw new GraphQLError("Request ID is required", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const { userAgent, ip, kycSession, deviceId, sessionId } = getRequestMeta(req);
    const storedToken = await redisClient.get(`kyc:session:${kycSession}`);
    const userVerification = await userRepository.getUserVerificationRequestId(userId, requestId);
    if (userVerification) {
      throw new GraphQLError("You have already submitted an identity verification request with this request ID.", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    if (!storedToken) {
      throw new GraphQLError("Identity verification session expired. Please start again.", {
        extensions: { code: "VERIFICATION_SESSION_EXPIRED" },
      });
    }

    const session = JSON.parse(storedToken);

    if (
      session.userId !== userId
    ) {
      throw new GraphQLError("Identity verification session expired. Please start again.", {
        extensions: { code: "VERIFICATION_SESSION_EXPIRED" },
      });
    }

    try {
      const allDocs = await verificationRepository.getAllVerificationDocuments(
        userId
      );

      const requiredCnicTypes = [
        VerificationDocumentType.CNIC_FRONT,
        VerificationDocumentType.CNIC_BACK,
      ];

      const requiredFaceAngles = [
        FaceAngle.CENTER,
        FaceAngle.LEFT,
        FaceAngle.RIGHT,
      ];

      const hasAllCnicDocs = requiredCnicTypes.every((type) =>
        allDocs.some((d) => d.type === type && d.documentUrl)
      );

      const faceDoc = allDocs.find(
        (d) => d.type === VerificationDocumentType.FACE_IMAGE
      );

      const hasAllFaceAngles =
        faceDoc &&
        requiredFaceAngles.every((angle) =>
          faceDoc.faceImages.some((img) => img.angle === angle)
        );

      if (hasAllCnicDocs && hasAllFaceAngles) {
        const userVerification = await userService.updateUserVerificationStatus(userId, {
          status: UserVerificationStatus.PENDING,
          requestId: verificationRequestId,
        });
        await userService.revokeUserVerification(userId, verificationRequestId, UserVerificationRevocationReason.SUSPECTED_COMPROMISE);
        await verificationRepository.revokeVerificationSession(userId, deviceId, sessionId, session.type === "RECOVERY" ? VerificationSessionRevokedReason.SECURITY_RESET : VerificationSessionRevokedReason.NEW_DEVICE);

        const { device } = getDeviceInfo(userAgent);
        const attemptType = session.type === "RECOVERY" ? VerificationAttemptType.RECOVERY_VERIFICATION : VerificationAttemptType.NEW_VERIFICATION;
        await verificationRepository.createVerificationAuditLog({
          verificationId: userVerification.id,
          ipAddress: ip,
          userAgent: userAgent,
          deviceId: deviceId,
          deviceName: device || "Unknown Device",
          attemptType: attemptType,
        });
        await notification.notifyIdentityVerificationSubmitted(
          userId,
          ActorType.USER,
          userVerification.id,
          "USER_VERIFICATION",
          {
            displayName: username,
            snippet: `${username} has submitted their identity verification request.`,
          }
        );
      } else {
        throw new GraphQLError("Please upload all required documents before submitting your identity verification request.", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      await redisClient.del(`kyc:session:${kycSession}`);
      // clear the cookie
      await clearCookies(res, "app", "kyc_session");
      return {
        success: true,
        message: "Identity verification request submitted successfully",
        username: username,
      };
    } catch (error: any) {
      console.error(`Error uploading file ${name}:`, error);
    }
  }
  async startKYCVerification(userId: string, res: any, type: "VERIFICATION" | "RECOVERY") {

    if (type === "VERIFICATION") {
      const userVerification = await userService.getUserVerificationStatus(userId);

      if (userVerification && userVerification.status === UserVerificationStatus.PENDING) {
        throw new GraphQLError("You already have an active identity verification request. Please wait for the review to complete.", {
          extensions: { code: "VERIFICATION_IN_REVIEW" },
        });
      }
      if (userVerification && userVerification.status === UserVerificationStatus.VERIFIED) {
        throw new GraphQLError("You are already verified. Please request forgot token to reset your token.", {
          extensions: { code: "VERIFICATION_ALREADY_VERIFIED" },
        });
      }
    }
    const SESSION_TTL_SECONDS = 600; // 10 minutes

    // ✅ Create session
    const sessionId = crypto.randomBytes(32).toString("hex");

    const session = {
      userId,
      type: type === "VERIFICATION" ? "VERIFICATION" : "RECOVERY",
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
      status: "ACTIVE",
    };

    await redisClient.set(
      `kyc:session:${sessionId}`,
      JSON.stringify(session),
      "EX",
      SESSION_TTL_SECONDS
    );

    // pointer → prevents parallel sessions
    await redisClient.set(
      `user:${userId}:kycSession`,
      sessionId,
      "EX",
      SESSION_TTL_SECONDS
    );

    // ✅ Attach session to request via COOKIE
    res.cookie("kyc_session", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,  // ✅ Works across all myanza.com subdomains
      maxAge: SESSION_TTL_SECONDS * 1000,
      path: "/",
    });

    return true;
  }
  async verifiedLocation(id: any, latitude: any, longitude: any, kycSession: string) {

    const storedToken = await redisClient.get(`kyc:session:${kycSession}`);
    if (!storedToken) {
      throw new GraphQLError("Verification session expired. Please start again.", {
        extensions: { code: "VERIFICATION_SESSION_EXPIRED" },
      });
    }

    const session = JSON.parse(storedToken);
    console.log('session', session, id)

    if (
      session.userId !== id
    ) {
      throw new GraphQLError("Verification session expired. Please start again.", {
        extensions: { code: "SESSION_EXPIRED" },
      });
    }

    const location = await reverseGeocode(latitude, longitude);
    if (!location?.city || !location?.country || !location?.fullAddress) {
      throw new GraphQLError("Invalid location", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    try {
      const stringifiedLocation = JSON.stringify(location);
      await userRepository.update(id, {
        location: stringifiedLocation,
      });
      return {
        success: true,
        location: `${location.city}, ${location.country}`,
      };
    } catch (error) {
      console.error('Error stringifying location:', error);
      return {
        success: false,
      };
    }
  }
  async revokeVerificationSession(userId: string, deviceId: string, sessionId: string) {
    return await verificationRepository.revokeVerificationSession(userId, deviceId, sessionId);
  }
  async submitForVerification(id: string) {
    const verificationStatus = await userService.getUserVerificationStatus(id);
    if (verificationStatus && verificationStatus.status === UserVerificationStatus.VERIFIED) {
      return null
    }
    const allDocs = await verificationRepository.getAllVerificationDocuments(
      id
    );
    const requiredDocuments = [
      VerificationDocumentType.CNIC_FRONT,
      VerificationDocumentType.CNIC_BACK,
    ];
    const allDocumentsUploaded = requiredDocuments.every((doc) =>
      allDocs.some((d) => d.type === doc)
    );
    const location = await userRepository.findById(id);
    if (!location?.location) {
      throw new GraphQLError("Please verify your location before submitting for verification.", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    if (!allDocumentsUploaded) {
      throw new GraphQLError(
        "Please upload all required documents before submitting for verification.",
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    const dummyPhrase = generateDummyKycPhrase();
    await userService.updateUserVerificationStatus(id, {
      status: UserVerificationStatus.VERIFIED,
      phrase: hashKycPhrase(dummyPhrase),
    });
    return dummyPhrase;
  }
  async getVerificationStatus(userId: string) {
    const superAdminRole = await prisma.userRole.findFirst({
      where: {
        userId,
        role: { name: "SUPER_ADMIN" },
      },
      select: { id: true },
    });
    if (superAdminRole) {
      return {
        status: UserVerificationStatus.VERIFIED,
        secretIssued: true,
        title: "Your account is fully set up",
        message:
          "Your identity verification is complete. Your account is fully set up and ready to use.",
        attemptType: null,
      };
    }

    const verificationStatus =
      await verificationRepository.getUserVerificationStatus(userId);

    let status = UserVerificationStatus.NOT_STARTED;
    let secretIssued = false;
    let message = ""
    let title = ""
    let attemptType: VerificationAttemptType | null = null;

    if (!verificationStatus) {
      // No verification record: fall back to the user.verified boolean.
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { verified: true },
      });
      if (user?.verified === true) {
        status = UserVerificationStatus.VERIFIED;
        secretIssued = true;
        title = "Your account is fully set up";
        message =
          "Your identity verification is complete. Your account is fully set up and ready to use.";
        attemptType = null;
      } else {
        status = UserVerificationStatus.NOT_STARTED;
        secretIssued = false;
        title = "Identity verification required";
        message =
          "To continue, please complete the identity verification process. This helps ensure a secure and trusted experience.";
        attemptType = null;
      }
    } else {
      switch (verificationStatus.status) {
        case UserVerificationStatus.PENDING:
          status = UserVerificationStatus.PENDING;
          secretIssued = false;
          title = "Identity verification is under review";
          message =
            "Thank you for submitting your identity verification.\nOur team is currently reviewing your information. We’ll notify you as soon as the review is complete.";
          attemptType = verificationStatus.auditLogs[0]?.attemptType as VerificationAttemptType | null;
          break;

        case UserVerificationStatus.REJECTED:
          status = UserVerificationStatus.REJECTED;
          secretIssued = false;
          title = "Identity verification has been rejected";
          message =
            `We were unable to verify your identity for the following reason:\n${verificationStatus.reviewNote}\nPlease review your documents and try again.`
          attemptType = verificationStatus.auditLogs[0]?.attemptType as VerificationAttemptType | null;
          break;

        case UserVerificationStatus.INPROGRESS:
          status = UserVerificationStatus.INPROGRESS;
          secretIssued = false;
          title = "Identity verification is underway";
          message =
            "Your identity verification is underway. Please complete the remaining steps to continue.";
          attemptType = verificationStatus.auditLogs[0]?.attemptType as VerificationAttemptType | null;
          break;

        case UserVerificationStatus.VERIFIED:
          status = UserVerificationStatus.VERIFIED;
          secretIssued = verificationStatus.secretIssued;
          title = "Your account is fully set up";

          message = secretIssued
            ? "Your identity verification is complete. Your account is fully set up and ready to use."
            : "Your identity verification has been approved. You're completing the final steps to get everything ready.";
          attemptType = verificationStatus.auditLogs[0]?.attemptType as VerificationAttemptType | null;
          break;

        default:
          status = UserVerificationStatus.NOT_STARTED;
          secretIssued = false;
          title = "Verification required";
          message =
            "To continue, please complete the identity verification process. This helps ensure a secure and trusted experience.";
          attemptType = null;
      }
    }
    return {
      status,
      secretIssued,
      title,
      message,
      attemptType,
    };
  }
  async uploadVerificationDocument(
    id: string,
    req: any,
    res: Response,
    input: {
      file: any;
      name: VerificationDocumentType;
      faceAngle: FaceAngle;
      username: string;
      cropX: number;
      cropY: number;
      cropWidth: number;
      cropHeight: number;
      token: string;
      recovery?: string;
      requestId?: string;
    }
  ) {
    const { file, name, cropX, cropY, cropWidth, cropHeight, requestId } = input;

    if (!file) {
      throw new GraphQLError("File is required", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const { kycSession } = getRequestMeta(req);
    const storedToken = await redisClient.get(`kyc:session:${kycSession}`);

    if (!storedToken) {
      throw new GraphQLError("Verification session expired. Please request a new session.", {
        extensions: { code: "VERIFICATION_SESSION_EXPIRED" },
      });
    }

    const session = JSON.parse(storedToken);

    if (
      session.userId !== id
    ) {
      throw new GraphQLError("Verification session expired. Please request a new session. ", {
        extensions: { code: "VERIFICATION_SESSION_EXPIRED" },
      });
    }

    const userVerification = await userService.getUserVerificationStatus(id);

    if (userVerification && userVerification.status === UserVerificationStatus.PENDING) {
      throw new GraphQLError("You already have an active verification request. Please wait for the review to complete.", {
        extensions: { code: "VERIFICATION_IN_REVIEW" },
      });
    }
    const hasActiveVerificationData = userVerification &&
      !userVerification.revoked && userVerification.status === UserVerificationStatus.VERIFIED;

    if (hasActiveVerificationData) {
      if (session.type !== "RECOVERY") {
        throw new GraphQLError(
          "You are already verified. Please request forgot token to reset your token.",
          {
            extensions: {
              code: "VERIFICATION_ALREADY_VERIFIED"
            }
          }
        );
      }

      // Revoke existing verification data and UserVerification
      // const userVerificationData = await userRepository.getUserVerificationData(id);

      // Delete files
      // for (const verification of userVerificationData) {
      //   if (
      //     verification.type === VerificationDocumentType.CNIC_FRONT ||
      //     verification.type === VerificationDocumentType.CNIC_BACK
      //   ) {
      //     if (verification.documentUrl) {
      //       await uploadService.deleteFile(verification.documentUrl);
      //     }
      //   } else {
      //     for (const faceImage of verification.faceImages) {
      //       if (faceImage.url) {
      //         await uploadService.deleteFile(faceImage.url);
      //       }
      //     }
      //   }
      // }
    }
    try {
      const existingDoc =
        await verificationRepository.getExistingVerificationData(id, name);
      let oldFileUrl: string | undefined;


      if (!existingDoc) {
        oldFileUrl = undefined;
      } else if (
        existingDoc.type === VerificationDocumentType.CNIC_FRONT ||
        existingDoc.type === VerificationDocumentType.CNIC_BACK
      ) {
        oldFileUrl = existingDoc.documentUrl || undefined;
      } else if (existingDoc.type === VerificationDocumentType.FACE_IMAGE) {
        const faceImage = existingDoc.faceImages.find(
          (f) => f.angle === input.faceAngle
        );
        oldFileUrl = faceImage?.url;
      }

      const fileObj = typeof file.then === "function" ? await file : file;

      const allowedMimeTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/octet-stream",
      ];
      const allowedExtensions = [".jpg", ".jpeg", ".png"];

      // Validate MIME type
      if (
        !fileObj.mimetype ||
        !allowedMimeTypes.includes(fileObj.mimetype.toLowerCase())
      ) {
        throw new GraphQLError(
          `Invalid file type. Only PNG, JPG, and JPEG images are allowed. Received: ${fileObj.mimetype || "unknown"
          }`,
          {
            extensions: { code: "BAD_USER_INPUT" },
          }
        );
      }

      const filename = fileObj.filename || "";
      const extension = filename
        .substring(filename.lastIndexOf("."))
        .toLowerCase();
      if (!allowedExtensions.includes(extension)) {
        throw new GraphQLError(
          `Invalid file extension. Only .png, .jpg, and .jpeg are allowed. Received: ${extension}`,
          {
            extensions: { code: "BAD_USER_INPUT" },
          }
        );
      }

      if (name === VerificationDocumentType.CNIC_FRONT || name === VerificationDocumentType.CNIC_BACK) {

        await pubsub.publish(IDENTITY_VALIDITY_CHECKING_STATUS, {
          identityValidityCheckingStatus: { userId: id, message: "We’re verifying your ID. This may take a few moments." },
        });

        let croppedBuffer = await checkIdentityValidationUsingModel(fileObj, input);
        const modelResult = await validateWithModel(
          croppedBuffer,
          'german-id.jpg'
        );
        console.log('modelResult', modelResult)
        if (!modelResult.valid) {
          throw new GraphQLError("We couldn’t verify your ID. Please make sure the image is clear, well-lit, and fully visible.", {
            extensions: { code: "INVALID_DOCUMENT" },
          });
        }
      }
      const folderName =
        name === VerificationDocumentType.CNIC_FRONT ||
          name === VerificationDocumentType.CNIC_BACK
          ? `cnic/${input.username}`
          : `face-images/${input.username}`;
      const filePromise =
        typeof file.then === "function" ? file : Promise.resolve(file);
      const imageUrl = await uploadService.handleUpload(
        filePromise,
        folderName,
        {
          type: "image",
          crop: {
            x: cropX,
            y: cropY,
            width: cropWidth,
            height: cropHeight,
          },
        }
      );
      await verificationRepository.createVerificationData(id, {
        documentUrl: imageUrl,
        type: name,
        faceAngle: input.faceAngle,
      });
      if (oldFileUrl) {
        await uploadService.deleteFile(oldFileUrl);
      }

      const token = crypto.randomBytes(32).toString("hex");
      await redisClient.set(
        `verification:temp:${token}`,
        JSON.stringify({
          fileUrl: imageUrl,
          userId: id,
          documentType: name,
        }),
        "EX",
        300
      );

      const verificationRequestId = requestId || generateRequestId("UV")
      const temporaryUrl = `/verification/document/${token}`;

      const allDocuments =
        await verificationRepository.getAllVerificationDocuments(id);
      // Find the newly uploaded document and add temporaryUrl
      const formattedDocuments = allDocuments.map((doc) => ({
        type: doc.type,
        temporaryUrl: doc.documentUrl === imageUrl ? temporaryUrl : null,
      }));
      return {
        documents: formattedDocuments,
        username: input.username,
        requestId: verificationRequestId,
        attemptType: session.type === "RECOVERY" ? VerificationAttemptType.RECOVERY_VERIFICATION : VerificationAttemptType.NEW_VERIFICATION,
      };
    } catch (error: any) {
      console.error(`Error uploading file ${name}:`, error);

      if (error.extensions) {
        throw error;
      }

      throw new GraphQLError(
        `Failed to upload ${name}: ${error.message || "Unknown error"}`,
        {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        }
      );
    }
  }
  async verifySignature(
    userId: string,
    publicKeyPem: string,
    signatureBase64: string,
    challenge: string,
    req: any,
    res: Response
  ) {
    const deviceId = req.cookies?.['_host-did'];
    const sessionId = req.cookies?.['_host_id'];
    const ipAddress = req.headers['x-forwarded-for'] as string || req.headers['x-real-ip'] as string || '127.0.0.1';
    const userAgent = req.headers['user-agent'] as string || null;
    const verificationSession = await verificationRepository.getVerificationSession(userId, deviceId, sessionId);
    if (verificationSession) {
      throw new GraphQLError("Verification session already exists for this device.", {
        extensions: { code: "VERIFICATION_SESSION_ALREADY_EXISTS" },
      });
    }
    const validatedData = verifyChallengeSchema.safeParse({
      publicKeyPem,
      signatureBase64,
      challenge,
    });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    const existingChallenge = await redisClient.get(`challenge:${userId}`);
    if (!existingChallenge || existingChallenge !== challenge) {
      console.log("Challenge mismatch, userId: ", userId, "expectedChallenge: ", existingChallenge, "receivedChallenge: ", challenge)
      throw new GraphQLError("We couldn’t verify your identity. Please try again.", {
        extensions: { code: "IDENTITY_VERIFICATION_FAILED" },
      });
    }

    // Check if user exists (has enrolled fingerprint) - same as reference
    const storedFingerprint = await userService.getUserFingerPrint(userId);
    if (!storedFingerprint?.pubKeyFingerprint) {
      console.log('fingerprint not found')
      throw new GraphQLError("We couldn’t verify your identity. Please try again.", {
        extensions: { code: "IDENTITY_VERIFICATION_FAILED" },
      });
    }

    try {
      const receivedFingerprint = calculateEd25519Fingerprint(publicKeyPem);

      if (storedFingerprint.pubKeyFingerprint !== receivedFingerprint) {
        console.log('receivedFingerprint', receivedFingerprint)
        console.log('storedFingerprint', storedFingerprint.pubKeyFingerprint)
        throw new GraphQLError(
          "We couldn’t verify your identity. Please try again.",
          {
            extensions: { code: "IDENTITY_VERIFICATION_FAILED" },
          }
        );
      }

    } catch (error) {
      if (error instanceof GraphQLError) {
        throw error;
      }
      console.error("Error verifying fingerprint:", error);
      throw new GraphQLError("We couldn’t verify your identity. Please try again.", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }

    const isSignatureValid = verifyEd25519Signature(
      publicKeyPem,
      signatureBase64,
      challenge
    );
    if (!isSignatureValid) {
      console.log('signature is invalid')
      throw new GraphQLError("We couldn’t verify your identity. Please try again.", {
        extensions: { code: "IDENTITY_VERIFICATION_FAILED" },
      });
    }
    try {
      const userSessionId = crypto.randomBytes(32).toString("hex");
      await verificationRepository.createVerificationSession(
        userId,
        deviceId,
        ipAddress,
        userAgent,
        userSessionId
      );
      const COOKIE_NAME = "_host_id"
      await setCookie(res, COOKIE_NAME, userSessionId, { maxAge: 15 * 60 * 1000 * 60 * 24 }); // 15 days
      return {
        verified: true,
        message: "Verification successful. Your identity has been confirmed."
      };
    } catch (error: any) {
      console.error("SESSION_CREATION_FAILED", error);
      throw new GraphQLError(
        "We’re having trouble starting your secure session. Please try again.",
        {
          extensions: { code: "SESSION_INITIALIZATION_FAILED" },
        }
      );
    }
  }

  async getChellange(userId: string) {
    return await verificationRepository.getChellange(userId);
  }
  async startVerification(id: any, token: any, res: Response) {
    try {
      const payload: any = await verifyAccessToken(token);
      if (payload?.userId !== id) {
        return new GraphQLError("Invalid token passed", {
          extensions: { code: "INVALID_TOKEN" },
        });
      }
      if (payload?.purpose !== "kyc") {
        return new GraphQLError("Invalid token passed", {
          extensions: { code: "INVALID_TOKEN" },
        });
      }
      const mobileJwt = signAccessToken({ userId: id }, 60 * 10);
      res.cookie("accessToken", mobileJwt, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 10 * 60 * 1000, // 10 min
      });
      await pubsub.publish(USER_VERIFICATION_STATUS, {
        userVerificationStatus: { userId: id },
      });
      // console.log("start verification called  for user", id);
      return true;
    } catch (error) {
      return new GraphQLError("Invalid or expired token passed", {
        extensions: { code: "INVALID_TOKEN" },
      });
    }
  }
  getKYCToken(userId: string) {
    return generateVerificationToken(userId);
  }
  async verificationEnroll(id: string, pubKeyFingerPrint: string) {
    const validatedData = kycEnrollSchema.safeParse({
      pubKeyFingerPrint,
    });
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }
    const verification = await userService.ifUserVerificationVerified(id);
    if (!verification) {
      throw new GraphQLError("You have not started the verification process.", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }

    if (verification.secretIssued) {
      throw new GraphQLError(
        "Your access has already been set up. Please use your secret key to verify your identity.",
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }

    switch (verification.status) {
      case UserVerificationStatus.INPROGRESS:
        throw new GraphQLError(
          "Please complete your verification process first.",
          { extensions: { code: "BAD_USER_INPUT" } }
        );

      case UserVerificationStatus.PENDING:
        throw new GraphQLError(
          "Your request is under review. You’ll receive an update soon.",
          { extensions: { code: "BAD_USER_INPUT" } }
        );

      case UserVerificationStatus.VERIFIED:
        await userService.verificationEnroll(verification.id, {
          pubKeyFingerPrint,
        });
        await pubsub.publish(USER_VERIFICATION_UPDATES, {
          userVerificationUpdates: { data: { id, verified: true }, userId: id },
        });
        return {
          status: "success",
          message: "User verification successful",
        };

      default:
        throw new GraphQLError(
          "Verification is not in a valid state.",
          { extensions: { code: "BAD_USER_INPUT" } }
        );
    }
  }
}
