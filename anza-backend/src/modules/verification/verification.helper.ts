import crypto from "crypto";
import sharp from "sharp";
import { Readable } from "stream";
import http from "http";
import path from "path";
import fs from "fs";


const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const LENGTH = 8;
const HMAC_SECRET = "super-secret-pepper";

export function hashCNIC(cnic: string) {
  // Normalize CNIC: trim whitespace, remove any dashes/spaces, convert to uppercase
  const normalizedCNIC = cnic.trim().replace(/[\s-]/g, '').toUpperCase();
  
  const salt = (crypto as any).randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(normalizedCNIC, salt, 100000, 64, "sha512")
    .toString("hex");
  const hmacLookup = crypto
    .createHmac("sha256", HMAC_SECRET)
    .update(normalizedCNIC)
    .digest("hex");
  return { salt, hash, hmacLookup };
}
export function generateChellange() {
  const challenge = crypto.randomBytes(32).toString("hex");
  return challenge;
}

export function calculateEd25519Fingerprint(publicKeyPem: string): string {
  try {
    // Validate and parse the PEM key
    const publicKey = crypto.createPublicKey({
      key: publicKeyPem,
      format: "pem",
    });

    // Verify it's an Ed25519 key by checking the algorithm
    const keyType = publicKey.asymmetricKeyType;
    if (keyType !== "ed25519") {
      throw new Error(`Invalid key type: expected Ed25519, got ${keyType}`);
    }
    const derBuffer = publicKey.export({ type: "spki", format: "der" }) as Buffer;

    const ED25519_DER_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
    
    // Validate minimum length (prefix + 32 bytes)
    if (derBuffer.length < ED25519_DER_PREFIX.length + 32) {
      throw new Error("Invalid DER format: insufficient length");
    }

    // Extract the raw 32-byte public key (last 32 bytes of DER)
    const rawPublicKeyBytes = derBuffer.slice(-32);

    // Validate we have exactly 32 bytes
    if (rawPublicKeyBytes.length !== 32) {
      throw new Error("Invalid Ed25519 public key: expected 32 bytes");
    }

    // Reconstruct DER exactly as client does: prefix + raw public key bytes
    const manualDer = Buffer.concat([ED25519_DER_PREFIX, rawPublicKeyBytes]);

    // Calculate SHA256 hash (fingerprint) matching client implementation
    const fingerprint = crypto
      .createHash("sha256")
      .update(manualDer)
      .digest("hex");

    return fingerprint;
  } catch (error) {
    console.error("Error calculating Ed25519 fingerprint:", error);
    throw new Error(`Failed to calculate fingerprint: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

export function verifyEd25519Signature(
  publicKeyPem: string,
  signatureBase64: string,
  challenge: string
) {
  try {
    const publicKey = crypto.createPublicKey({
      key: publicKeyPem,
      format: "pem",
    });

    const signature = Buffer.from(signatureBase64, "base64");
    const message = Buffer.from(challenge);

    const isValid = crypto.verify(null, message, publicKey, signature);

    return isValid;
  } catch (error) {
    console.error("Error during signature verification:", error);
    return false;
  }
}
 const KYC_WORDS = [
  "alpha", "amber", "anchor", "apollo", "atlas",
  "aurora", "autumn", "bamboo", "beacon", "bison",
  "bravo", "canyon", "carbon", "cobalt", "comet",
  "cosmos", "delta", "ember", "falcon", "galaxy",
  "harbor", "iceberg", "jade", "lunar", "matrix",
  "nebula", "orbit", "phoenix", "quantum", "signal",
  "vertex", "zenith"
];
export function generateDummyKycPhrase() {
  const phrase: string[] = [];

  for (let i = 0; i < 32; i++) {
    const index = crypto.randomInt(0, KYC_WORDS.length);
    phrase.push(KYC_WORDS[index]);
  }

  const phraseString = phrase.join(" ");
  return phraseString;
}

export function hashKycPhrase(phrase: string): string {

  return crypto
    .createHmac("sha256", HMAC_SECRET)
    .update(phrase)
    .digest("hex");
}
export async function checkIdentityValidationUsingModel(file: any, input: any){
  const stream = file.createReadStream();
  let buffer = await streamToBuffer(stream);
  if(input &&input.cropX && input.cropY && input.cropWidth && input.cropHeight){
    let croppedBuffer = await cropImage(buffer, input.cropX, input.cropY, input.cropWidth, input.cropHeight);
    return croppedBuffer;
  }else{
    return buffer;
  }
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function cropImage(
  buffer: Buffer,
  cropX: number,
  cropY: number,
  cropWidth: number,
  cropHeight: number
): Promise<Buffer> {
  return sharp(buffer)
    .extract({
      left: Math.round(cropX),
      top: Math.round(cropY),
      width: Math.round(cropWidth),
      height: Math.round(cropHeight),
    })
    .toBuffer();
}

export async function validateWithModel(
  buffer: Buffer,
  originalFilename:  string
): Promise<any> {
  return new Promise((resolve, reject) => {
    const filename = normalizeFilename(originalFilename);
    const mimeType = detectMimeType(filename);


    const tempPath = saveTempImage(buffer, filename);
    console.log('tempPath', tempPath)


    const boundary = `----FormBoundary${Date.now()}`;
    const contentType = `multipart/form-data; boundary=${boundary}`;

    const header =
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="image"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`;

    const footer = `\r\n--${boundary}--\r\n`;

    const contentLength =
      Buffer.byteLength(header) +
      buffer.length +
      Buffer.byteLength(footer);

    const options = {
      hostname: process.env.MODEL_HOSTNAME as string,
      port: parseInt(process.env.MODEL_PORT as string),
      path: "/check-german-id",
      method: "POST",
      headers: {
        "Content-Type": contentType,
        "Content-Length": contentLength,
      },
      timeout: 300000,
    };

    const req = http.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk.toString();
      });

      res.on("end", () => {
        try {
          if (res.statusCode !== 200) {
            return reject(
              new Error(`HTTP ${res.statusCode}: ${data}`)
            );
          }
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy(new Error("Model request timeout"));
    });

    req.write(header);
    req.write(buffer);
    req.write(footer);
    req.end();
  });
}

function detectMimeType(filename: string): string {
  const ext = filename.toLowerCase();
  if (ext.endsWith(".png")) return "image/png";
  if (ext.endsWith(".jpg") || ext.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

function normalizeFilename(filename: string) {
  if (!filename || !filename.includes(".")) {
    return "image.jpg";
  }
  return filename;
}

function saveTempImage(buffer: Buffer, filename: string) {
  const ext = path.extname(filename) || ".jpg";
  const tempName = `${crypto.randomUUID()}${ext}`;
  const tempDir = path.join(process.cwd(), "tmp");

  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const tempPath = path.join(tempDir, tempName);
  fs.writeFileSync(tempPath, buffer);

  return tempPath;
}

export function generateRequestId(prefix: string): string {
  const bytes = crypto.randomBytes(LENGTH);
  let id = "";

  for (let i = 0; i < LENGTH; i++) {
    id += ALPHABET[bytes[i] % ALPHABET.length];
  }

  return `${prefix}-${id}`;
}