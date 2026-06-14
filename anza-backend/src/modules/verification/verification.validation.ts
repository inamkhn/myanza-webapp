import { z } from "zod";

export const kycEnrollSchema = z.object({

  pubKeyFingerPrint: z
    .string()
    .regex(/^[A-Fa-f0-9]{64}$/, "Invalid public key fingerprint"),
});

export const challengeVerificationSchema = z.object({
  pubKeyFingerPrint: z
    .string()
    .regex(/^[A-Fa-f0-9]{64}$/, "Invalid public key fingerprint"),
});

export const verifyChallengeSchema = z.object({
  publicKeyPem: z
    .string()
    .min(40, "publicKey is too short")
    .regex(
      /-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----/,
      "Invalid PEM key format"
    ),

  signatureBase64: z
    .string()
    .regex(/^[A-Za-z0-9+/=]+$/, "Invalid base64 signature"),

  challenge: z.string().regex(/^[A-Fa-f0-9]{64}$/, "Invalid challenge format"),
});
