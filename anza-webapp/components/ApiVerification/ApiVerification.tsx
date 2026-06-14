"use client";

import { useEffect, useRef, useState } from "react";
import nacl from "tweetnacl";
import axios from "axios";

const SERVER_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace("/graphql", "") ||
  "http://localhost:3000";

// Browser-compatible helper functions
function hexToUint8Array(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

function uint8ArrayToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256(data: Uint8Array): Promise<string> {
  // Create a new ArrayBuffer by copying the data to ensure proper typing
  const buffer = new ArrayBuffer(data.length);
  const view = new Uint8Array(buffer);
  view.set(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const binary = Array.from(bytes)
    .map((byte) => String.fromCharCode(byte))
    .join("");
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  return new Uint8Array(binary.split("").map((char) => char.charCodeAt(0)));
}

/** Create a UserWallet from a phrase: derives 32-byte seed via SHA-256 of the phrase. */
export async function createWalletFromPhrase(
  phrase: string
): Promise<UserWallet> {
  const phraseBytes = new TextEncoder().encode(phrase);
  const seedHex = await sha256(phraseBytes);
  return new UserWallet(seedHex);
}

/**
 * Create a UserWallet from the user's saved input.
 * - If input is a 64-char hex string (enrollment secret): use it directly so fingerprint matches stored.
 * - Otherwise: derive seed via SHA-256 of the input (passphrase flow).
 */
export async function createWalletFromSecretOrPhrase(
  input: string
): Promise<UserWallet> {
  const trimmed = input.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return new UserWallet(trimmed);
  }
  return createWalletFromPhrase(trimmed);
}

export class UserWallet {
  private secret: string;
  private privateKeyBytes: Uint8Array;
  private publicKeyBytes: Uint8Array;

  constructor(secret: string | null = null) {
    let seed: Uint8Array;

    if (secret) {
      // Validate secret is a valid 32-byte hex string (64 hex characters)
      if (!/^[0-9a-fA-F]{64}$/.test(secret)) {
        throw new Error(
          "Invalid secret. Must be a 64-character hexadecimal string (32 bytes)."
        );
      }
      this.secret = secret;
      seed = hexToUint8Array(secret);
    } else {
      // Generate a new 32-byte cryptographic secret using browser crypto
      const randomBytes = new Uint8Array(32);
      if (typeof window !== "undefined" && window.crypto) {
        window.crypto.getRandomValues(randomBytes);
      }
      seed = randomBytes;
      this.secret = uint8ArrayToHex(seed);
    }

    // Deterministic Ed25519 keypair from seed
    const keyPair = nacl.sign.keyPair.fromSeed(seed);
    console.log("KeyPair", keyPair);

    this.privateKeyBytes = keyPair.secretKey;
    this.publicKeyBytes = keyPair.publicKey;
  }

  getSecret(): string {
    return this.secret;
  }

  getPublicKeyPem(): string {
    // Convert raw public key to PEM
    const prefix = new Uint8Array([
      0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
    ]);
    const spkiDer = new Uint8Array(prefix.length + this.publicKeyBytes.length);
    spkiDer.set(prefix);
    spkiDer.set(this.publicKeyBytes, prefix.length);

    const spkiB64 = uint8ArrayToBase64(spkiDer);
    const pem = `-----BEGIN PUBLIC KEY-----\n${spkiB64
      .match(/.{1,64}/g)
      ?.join("\n")}\n-----END PUBLIC KEY-----`;
    return pem;
  }

  async getFingerprint(): Promise<string> {
    const prefix = new Uint8Array([
      0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
    ]);
    const der = new Uint8Array(prefix.length + this.publicKeyBytes.length);
    der.set(prefix);
    der.set(this.publicKeyBytes, prefix.length);
    return await sha256(der);
  }

  signChallenge(challenge: string): string {
    const msg = new TextEncoder().encode(challenge);
    const sig = nacl.sign.detached(msg, this.privateKeyBytes);
    return uint8ArrayToBase64(sig);
  }
}

interface ApiVerificationProps {
  userId?: string;
  onEnrollmentComplete?: (secret: string, fingerprint: string) => void;
  onVerificationComplete?: (result: any) => void;
}

export default function ApiVerification({
  userId,
  onEnrollmentComplete,
  onVerificationComplete,
}: ApiVerificationProps) {
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  // ✅ Prevent multiple runs
  const hasRunRef = useRef(false);

  useEffect(() => {
    // ✅ Stop if already executed
    if (hasRunRef.current) return;
    hasRunRef.current = true;

    const runVerification = async () => {
      try {
        const newUserWallet = new UserWallet();
        const fingerprint = await newUserWallet.getFingerprint();

        const secret = newUserWallet.getSecret();

        setStatus("Enrolling...");

        if (onEnrollmentComplete) {
          onEnrollmentComplete(secret, fingerprint);
        }

        return { secret, fingerprint };
      } catch (err: any) {
        console.error("Verification error:", err);
        setError(err?.message || "Verification failed");
        setStatus("Error occurred");
      }
    };

    runVerification();
  }, []); // ✅ EMPTY DEPENDENCY — runs once only

  return null;
}
