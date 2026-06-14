import { GraphQLError } from "graphql";
import { pubsub } from "../../common/pubsub";
import {
  IDENTITY_VALIDITY_CHECKING_STATUS,
  USER_VERIFICATION_STATUS,
  USER_VERIFICATION_UPDATES,
} from "./verification.constants";
import { VerificationService } from "./verification.service";
import { withFilter } from "graphql-subscriptions";
const verificationService = new VerificationService();

export const verificationResolvers = {
  Query: {
    kYCToken: (_: any, __: any, { user }: any) => {
      return verificationService.getKYCToken(user.id);
    },
    getChellage: async (_: any, __: any, { user }: any) => {
      return await verificationService.getChellange(user.id);
    },
    getVerificationStatus: async (_: any, __: any, { user }: any) => {
      return await verificationService.getVerificationStatus(user.id);
    },
    startKYCVerification: async (_: any, __: any, { user, res }: any) => {
      return await verificationService.startKYCVerification(user.id, res, "VERIFICATION");
    },
    startKycRecoverySession: async (_: any, __: any, { user, res }: any) => {
      return await verificationService.startKYCVerification(user.id, res, "RECOVERY");
    },
  },
  Mutation: {
    submitIdentityVerificationRequest: async (_: any, { requestId }: any, { user, req, res }: any) => {
      return await verificationService.submitIdentityVerificationRequest(user.id, user.username, requestId, req, res);
    },
    verifiedLocation: async (_: any, { latitude, longitude }: any, { user, req }: any) => {
      const kycSession = req.cookies?.['kyc_session'];
      const location = await verificationService.verifiedLocation(user.id, latitude, longitude, kycSession);
      return location;
    },
    startVerification: async (_: any, { token }: any, { user, res }: any) => {
      return await verificationService.startVerification(user.id, token, res);
    },
    verificationEnroll: async (
      _: any,
      { pubKeyFingerPrint }: any,
      { user }: any
    ) => {
      return await verificationService.verificationEnroll(
        user.id,
        pubKeyFingerPrint
      );
    },
    verifySignature: async (
      _: any,
      { publicKeyPem, signatureBase64, challenge }: any,
      { user, req, res }: any
    ) => {
      return await verificationService.verifySignature(
        user.id,
        publicKeyPem,
        signatureBase64,
        challenge,
        req,
        res
      );
    },
    uploadVerificationDocument: async (
      _: any,
      { input }: any,
      { user, req, res }: any
    ) => {
      try {
        if (!input?.file) {
          throw new GraphQLError("file is required", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
        if (!input?.name) {
          throw new GraphQLError("name is required", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        let file = input.file;
        if (file && typeof file.then !== "function") {
          file = Promise.resolve(file);
        }

        const isFaceImage = input.name === "FACE_IMAGE";
        if (isFaceImage && !input.faceAngle) {
          throw new GraphQLError("faceAngle is required for FACE_IMAGE", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
        if (
          isFaceImage &&
          input.faceAngle &&
          !["CENTER", "LEFT", "RIGHT", "UP", "DOWN"].includes(input.faceAngle)
        ) {
          throw new GraphQLError(
            "faceAngle must be one of CENTER, LEFT, RIGHT, UP, DOWN",
            { extensions: { code: "BAD_USER_INPUT" } }
          );
        }

        // Crop validation: either provide all 4 or none.
        const cropProvided = [
          input.cropX,
          input.cropY,
          input.cropWidth,
          input.cropHeight,
        ].some((v) => v !== undefined && v !== null);

        if (cropProvided) {
          const missing = ["cropX", "cropY", "cropWidth", "cropHeight"].filter(
            (k) => input[k] === undefined || input[k] === null
          );
          if (missing.length) {
            throw new GraphQLError(
              `Missing crop fields: ${missing.join(", ")}`,
              { extensions: { code: "BAD_USER_INPUT" } }
            );
          }
          const cropX = Number(input.cropX);
          const cropY = Number(input.cropY);
          const cropWidth = Number(input.cropWidth);
          const cropHeight = Number(input.cropHeight);

          const invalid =
            !Number.isFinite(cropX) ||
            !Number.isFinite(cropY) ||
            !Number.isFinite(cropWidth) ||
            !Number.isFinite(cropHeight) ||
            cropX < 0 ||
            cropY < 0 ||
            cropWidth <= 0 ||
            cropHeight <= 0;

          if (invalid) {
            throw new GraphQLError(
              "Invalid crop values. cropX/cropY must be >= 0 and cropWidth/cropHeight must be > 0.",
              { extensions: { code: "BAD_USER_INPUT" } }
            );
          }
        }

        return await verificationService.uploadVerificationDocument(user.id, req, res, {
          ...input,
          file,
          username: user.username,
          cropX: input.cropX,
          cropY: input.cropY,
          cropWidth: input.cropWidth,
          cropHeight: input.cropHeight,
        });
      } catch (err: any) {
        if (err?.extensions) throw err;
        console.error("uploadVerificationDocument failed:", err);
        throw new GraphQLError("Failed to upload verification document", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
  },
  Subscription: {
    userVerificationUpdates: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(USER_VERIFICATION_UPDATES),
        (payload, args) => {
          return payload.userVerificationUpdates.userId === args.userId;
        }
      ),
      resolve: (payload: any) => payload.userVerificationUpdates.data,
    },
    userVerificationStatus: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(USER_VERIFICATION_STATUS),
        (payload, args) => {
          return payload.userVerificationStatus.userId === args.userId;
        }
      ),
      resolve: (payload: any) => true,
    },
    identityValidityCheckingStatus: {
      subscribe: withFilter(
        () => pubsub.asyncIterator(IDENTITY_VALIDITY_CHECKING_STATUS),
        (payload, args) => {
          return payload.identityValidityCheckingStatus.userId === args.userId;
        }
      ),
      resolve: (payload: any) => {
        return payload.identityValidityCheckingStatus;
      },
    },
  },
};
