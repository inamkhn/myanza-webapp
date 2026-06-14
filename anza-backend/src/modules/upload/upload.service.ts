import {
  createWriteStream,
  existsSync,
  mkdirSync,
  statSync,
  unlinkSync,
} from "fs";
import { spawn, type SpawnOptions } from "child_process";
import path, { join, extname } from "path";
import sharp from "sharp";
import { randomBytes } from "crypto";
import { tmpdir } from "os";
import { GraphQLError } from "graphql";
import { compressWaveform, encodeWaveform } from "../chat/chat.helper";

export interface ProcessedImageUrls {
  order: number;
  orientation: "portrait" | "landscape" | "square";
  /** Tiny base64 WebP (~200–500 bytes) — instant blur placeholder, zero extra HTTP request */
  preview: string;
  urls: {
    original: string;
    large: string;
    medium: string;
    small: string;
    thumbnail: string;
  };
}

export interface ProcessedCommentImageUrls {
  order: number;
  urls: {
    original: string;
    preview: string;
  };
}

export interface ProcessedChatImageUrls {
  order: number;
  urls: {
    original: string;
    preview: string;
    thumbnail: string;
  };
}

enum CompanyDocumentType {
  REGISTRATION_CERTIFICATE,
  TAX_REGISTRATION_CERTIFICATE,
  ADDRESS_PROOF_CERTIFICATE,
  OTHER,
}

interface CompanyProcessedDocument {
  url: string;
  type: CompanyDocumentType;
}

export class UploadService {


  private readonly uploadRoot = join(process.cwd(), "uploads/post/media");

  private readonly commentMediaUploadRoot = join(
    process.cwd(),
    "uploads/comment/media"
  );

  private readonly chatMediaUploadRoot = join(
    process.cwd(),
    "uploads/chat/media"
  );

  private readonly chatAudioUploadRoot = join(
    process.cwd(),
    "uploads/chat/audio"
  );
  private readonly companyDocsRoot = join(
    process.cwd(),
    "uploads/company/docs"
  );

  constructor() {
    [
      this.uploadRoot,
      this.commentMediaUploadRoot,
      this.chatMediaUploadRoot,
      this.chatAudioUploadRoot,
      this.companyDocsRoot,
    ].forEach((dir) => {
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
    });
  }

  async handleChatAudioUpload(
    limitedFiles: any[]
  ): Promise<{ webmPath: string; m4aPath: string; waveform: string; duration: number }> {
    if (!limitedFiles?.length) {
      throw new GraphQLError("No audio file provided");
    }
    const file = await limitedFiles[0];
    const { createReadStream } = file;
    const uniqueId = `${Date.now()}-${randomBytes(8).toString("hex")}`;
    if (!existsSync(this.chatAudioUploadRoot)) {
      mkdirSync(this.chatAudioUploadRoot, { recursive: true });
    }


    const tempPath = join(tmpdir(), `anza-chat-${uniqueId}_in.tmp`);
    const outputWebmPath = join(this.chatAudioUploadRoot, `${uniqueId}.webm`);
    const outputM4aPath = join(this.chatAudioUploadRoot, `${uniqueId}.m4a`);
    const publicWebmPath = `/uploads/chat/audio/${uniqueId}.webm`;
    const publicM4aPath = `/uploads/chat/audio/${uniqueId}.m4a`;

    const writeStream = createWriteStream(tempPath);
    await new Promise<void>((resolve, reject) => {
      const readStream = createReadStream();
      readStream.on("error", reject);
      writeStream.on("error", reject);
      writeStream.on("finish", () => resolve());
      readStream.pipe(writeStream);
    });

    if (!existsSync(tempPath) || statSync(tempPath).size === 0) {
      try {
        unlinkSync(tempPath);
      } catch {
        // ignore
      }
      throw new GraphQLError("Audio upload produced an empty or missing file. Please try again.");
    }

    try {
      // Web (webm/opus)
      await this.runFfmpeg([
        "-i",
        tempPath,
        "-c:a",
        "libopus",
        "-b:a",
        "64k",
        "-y",
        outputWebmPath,
      ]);

      // Android (m4a/aac)
      await this.runFfmpeg([
        "-i",
        tempPath,
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-movflags",
        "+faststart",
        "-y",
        outputM4aPath,
      ]);

      const waveform = await this.generateWaveform(outputWebmPath);
      const duration = await this.getDuration(outputWebmPath);
      return {
        webmPath: publicWebmPath,
        m4aPath: publicM4aPath,
        waveform: encodeWaveform(compressWaveform(waveform)),
        duration,
      };
    } finally {
      try {
        unlinkSync(tempPath);
      } catch {
        // ignore
      }
    }
  }
  async getDuration(outputPath: string): Promise<number> {
    const executable = this.getFfmpegPath();
    const opts: SpawnOptions = {
      stdio: ["ignore", "ignore", "pipe"],
      ...this.ffmpegSpawnExtras(executable),
    };
    return new Promise((resolve, reject) => {
      const proc = spawn(
        executable,
        ["-i", outputPath, "-f", "null", "-"],
        opts
      );
      const stderr: Buffer[] = [];
      proc.stderr?.on("data", (chunk: Buffer) => stderr.push(chunk));
      proc.on("close", () => {
        const out = Buffer.concat(stderr).toString();
        const match = out.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
        if (match) {
          const [, h, m, s] = match;
          const seconds =
            parseInt(h!, 10) * 3600 +
            parseInt(m!, 10) * 60 +
            parseFloat(s!);
          resolve(seconds);
        } else {
          reject(new Error("Could not read audio duration"));
        }
      });
      proc.on("error", reject);
    });
  }

  private getFfmpegPath(): string {
    if (process.env.FFMPEG_BIN) {
      return process.env.FFMPEG_BIN;
    }

    if (process.platform === "win32") {
      return "ffmpeg.exe";
    }
    return "ffmpeg";
  }
  private ffmpegSpawnExtras(executable: string): Pick<SpawnOptions, "shell" | "windowsHide"> {
    if (process.platform === "win32") {
      return {
        windowsHide: true,
        ...(executable.includes(" ") ? { shell: true } : {}),
      };
    }
    return {};
  }

  private runFfmpeg(args: string[]): Promise<void> {
    const executable = this.getFfmpegPath();
    const spawnOpts: SpawnOptions = {
      stdio: ["ignore", "pipe", "pipe"],
      ...this.ffmpegSpawnExtras(executable),
    };
    return new Promise((resolve, reject) => {
      const proc = spawn(executable, args, spawnOpts);
      const stderr: Buffer[] = [];
      proc.stderr?.on("data", (chunk: Buffer) => stderr.push(chunk));
      proc.on("close", (code: number | null) => {
        if (code === 0) resolve();
        else
          reject(
            new Error(
              `ffmpeg exited ${code}: ${Buffer.concat(stderr).toString().slice(-500)}`
            )
          );
      });
      proc.on("error", reject);
    });
  }

  private async generateWaveform(
    audioPath: string,
    points = 50
  ): Promise<number[]> {
    const executable = this.getFfmpegPath();
    const opts: SpawnOptions = {
      stdio: ["ignore", "pipe", "pipe"],
      ...this.ffmpegSpawnExtras(executable),
    };
    const proc = spawn(executable, ["-i", audioPath, "-vn", "-ac", "1", "-f", "s16le", "-"], opts);
    const rawBuffer = await this.streamToBuffer(proc.stdout!);
    const samples: number[] = [];
    for (let i = 0; i < rawBuffer.length; i += 2) {
      samples.push(rawBuffer.readInt16LE(i));
    }
    const bucketSize = Math.floor(samples.length / points) || 1;
    const waveform: number[] = [];
    for (let i = 0; i < points; i++) {
      const start = i * bucketSize;
      const end = Math.min(start + bucketSize, samples.length);
      let max = 0;
      for (let j = start; j < end; j++) {
        const v = Math.abs(samples[j]);
        if (v > max) max = v;
      }
      waveform.push(max);
    }
    const maxVal = Math.max(...waveform, 1);
    return waveform.map((v) => v / maxVal);
  }
  async handleUpload(
    file: any,
    folder: string,
    options?: {
      type?: "image" | "file";
      crop?: { x?: number; y?: number; width?: number; height?: number };
      resize?: { width?: number; height?: number };
      forceSquare?: boolean;
    }
  ): Promise<string> {
    const { filename, createReadStream } = await file;
    const stream = createReadStream();

    const uploadDir = join(process.cwd(), `uploads/${folder}`);
    if (!existsSync(uploadDir)) {
      mkdirSync(uploadDir, { recursive: true });
    }

    const outputExtension = options?.type === "image" ? ".jpg" : extname(filename);
    const uniqueName = `${Date.now()}-${randomBytes(8).toString("hex")}${outputExtension}`;
    const filePath = join(uploadDir, uniqueName);

    if (options?.type === "image") {
      const buffer = await this.streamToBuffer(stream);


      // Step 2: rotate and re-check
      const rotatedBuffer = await sharp(buffer).rotate().toBuffer();
      const rotatedMeta = await sharp(rotatedBuffer).metadata();

      const inputWidth = rotatedMeta.width || 0;
      const inputHeight = rotatedMeta.height || 0;

      // Step 3: clamp and log crop
      const left = Math.max(0, Math.round(Number(options?.crop?.x) || 0));
      const top = Math.max(0, Math.round(Number(options?.crop?.y) || 0));
      const width = Math.max(1, Math.min(Math.round(Number(options?.crop?.width || 0)), inputWidth - left));
      const height = Math.max(1, Math.min(Math.round(Number(options?.crop?.height || 0)), inputHeight - top));

      // Step 4: extract and verify
      const extractedBuffer = await sharp(rotatedBuffer)
        .extract({ left, top, width, height })
        .toBuffer();

      // Step 5: resize and verify
      const targetWidth = options?.resize?.width ?? (folder === "cover" ? 1500 : folder === "profile" ? 400 : undefined);
      const targetHeight = options?.resize?.height ?? (folder === "cover" ? 600 : folder === "profile" ? 400 : undefined);



      await sharp(extractedBuffer)
        .resize({ width: targetWidth, height: targetHeight, fit: sharp.fit.fill })
        .jpeg({ quality: 85 })
        .toFile(filePath);


    } else {
      await new Promise((resolve, reject) => {
        stream
          .pipe(createWriteStream(filePath))
          .on("finish", resolve)
          .on("error", reject);
      });
    }

    return `/uploads/${folder}/${uniqueName}`;
  }
  async deleteFile(fileUrl: string): Promise<void> {
    try {
      if (!fileUrl) return;

      const normalizedUrl = fileUrl.startsWith('/') ? fileUrl.slice(1) : fileUrl;
      const filePath = join(process.cwd(), normalizedUrl);

      if (existsSync(filePath)) {
        unlinkSync(filePath);
        console.log(`✅ Deleted old file: ${filePath}`);
      } else {
        console.log(`⚠️ File not found: ${filePath}`);
      }
    } catch (error) {
      console.error("❌ Error deleting file:", error);
    }
  }
  async handlePostImagesUpload(files: any[]): Promise<ProcessedImageUrls[]> {
    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/octet-stream",
    ];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    // 1. Initial Validation (already good, slightly expanded)
    for (const file of files) {
      const { filename, mimetype } = await file;
      const extension = path.extname(filename).toLowerCase();

      if (!allowedMimeTypes.includes(mimetype)) {
        throw new GraphQLError(
          `Invalid file type: ${mimetype}. Only JPG, PNG, and WEBP are allowed.`
        );
      }
      if (!allowedExtensions.includes(extension)) {
        throw new GraphQLError(
          `Invalid file extension: ${extension}. Only JPG, PNG, and WEBP are allowed.`
        );
      }
    }

    // 2. Process all files in parallel
    const processingPromises = files.map(
      async (file, index): Promise<ProcessedImageUrls | null> => {
        try {
          const { createReadStream } = await file;
          const stream = createReadStream();
          const buffer = await this.streamToBuffer(stream);

          // 3. Use Sharp: auto-rotate based on EXIF and get metadata
          const sharpInstance = sharp(buffer).rotate();
          const metadata = await sharpInstance.metadata();
          const { width, height } = metadata;

          let orientation: "portrait" | "landscape" | "square" = "landscape";
          if (width && height) {
            if (width > height) orientation = "landscape";
            else if (height > width) orientation = "portrait";
            else orientation = "square";
          }

          const uniqueName = `${Date.now()}-${randomBytes(8).toString("hex")}`;
          const basePath = join(this.uploadRoot, uniqueName);
          const publicBaseUrl = `/uploads/post/media/${uniqueName}`;
          const outputExtension = ".webp";

          // 4. Define a clear, semantic resizing strategy
          const responsiveSizes = [
            { name: "original", quality: 90 }, // Keep highest quality
            { name: "large", width: 1200, quality: 85 },
            { name: "medium", width: 800, quality: 80 },
            { name: "small", width: 600, quality: 78 },
            { name: "thumbnail", width: 300, quality: 75 },
          ];

          const [, previewBase64] = await Promise.all([
            Promise.all(
              responsiveSizes.map((size) => {
                const clone = sharpInstance.clone();

                if (size.width) {
                  clone.resize({ width: size.width, fit: "inside" });
                }

                return clone
                  .webp({ quality: size.quality })
                  .toFile(`${basePath}_${size.name}${outputExtension}`);
              }),
            ),
            this.buildLqipDataUrl(sharpInstance),
          ]);

          return {
            order: index,
            orientation,
            preview: previewBase64,
            urls: {
              original: `${publicBaseUrl}_original${outputExtension}`,
              large: `${publicBaseUrl}_large${outputExtension}`,
              medium: `${publicBaseUrl}_medium${outputExtension}`,
              small: `${publicBaseUrl}_small${outputExtension}`,
              thumbnail: `${publicBaseUrl}_thumbnail${outputExtension}`,
            },
          };
        } catch (error) {
          console.error("Failed to process an image:", error);
          return null;
        }
      }
    );

    const results = await Promise.all(processingPromises);
    const output = results.filter((res): res is ProcessedImageUrls => !!res);
    return output;
  }


  async buildLqipDataUrl(source: Buffer | sharp.Sharp): Promise<string> {
    const pipeline = Buffer.isBuffer(source) ? sharp(source) : source.clone();
    const previewBuf = await pipeline
      .resize({ width: 40, fit: "inside" })
      .modulate({
        brightness: 1.05,
        saturation: 1.1,
      })
      .blur(2)
      .webp({
        quality: 3,
      })
      .toBuffer();
    return `data:image/webp;base64,${previewBuf.toString("base64")}`;
  }

  private async streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on("data", (chunk) => chunks.push(chunk));
      stream.on("end", () => resolve(Buffer.concat(chunks)));
      stream.on("error", reject);
    });
  }

  getResizeDimensions(
    imageCount: number,
    index = 0,
    device = "desktop",
    orientation = "landscape"
  ) {
    const containerWidths = {
      desktop: 1200,
      tablet: 900,
      mobile: 600,
    };

    const container = containerWidths[device as keyof typeof containerWidths];

    if (imageCount === 1) {
      if (orientation === "portrait") {
        return { width: Math.round(container * 0.8), height: container }; // 4:5
      }
      if (orientation === "square") {
        return { width: container, height: container }; // 1:1
      }
      // landscape default
      return { width: container, height: Math.round((container * 9) / 16) }; // 16:9
    }

    if (imageCount === 2) {
      return {
        width: Math.round(container / 2),
        height: Math.round(((container / 2) * 8) / 7),
      }; // 7:8
    }

    if (imageCount === 3) {
      if (index === 0) {
        return {
          width: Math.round(container / 2),
          height: Math.round(((container / 2) * 8) / 7),
        }; // 4:5 left
      } else {
        return {
          width: Math.round(container / 2),
          height: Math.round(container / 2 / 2),
        }; // stacked right
      }
    }

    if (imageCount === 4) {
      return {
        width: Math.round(container / 2),
        height: Math.round(container / 2),
      }; // 2x2 grid
    }

    return null;
  }

  async handleCommentImagesUpload(
    files: any[]
  ): Promise<ProcessedCommentImageUrls[]> {
    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/octet-stream",
    ];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    // 1. Validation
    for (const file of files) {
      const { filename, mimetype } = await file;
      const extension = path.extname(filename).toLowerCase();

      if (!allowedMimeTypes.includes(mimetype)) {
        throw new GraphQLError(
          `Invalid file type: ${mimetype}. Only JPG, PNG, and WEBP are allowed.`
        );
      }
      if (!allowedExtensions.includes(extension)) {
        throw new GraphQLError(
          `Invalid file extension: ${extension}. Only JPG, PNG, and WEBP are allowed.`
        );
      }
    }

    // 2. Ratio helper
    function getAspectRatio(
      count: number,
      index: number
    ): { width: number; height: number } {
      if (count === 1) return { width: 800, height: 450 }; // 16:9
      if (count === 2) return { width: 800, height: 450 }; // both 16:9
      if (count === 3)
        return index === 0
          ? { width: 800, height: 450 } // first 16:9
          : { width: 800, height: 800 }; // others 1:1
      if (count === 4) return { width: 800, height: 800 }; // all 1:1
      return { width: 800, height: 450 };
    }

    // 3. Process
    const processingPromises = files.map(
      async (file, index): Promise<ProcessedCommentImageUrls | null> => {
        try {
          const { createReadStream } = await file;
          const buffer = await this.streamToBuffer(createReadStream());

          const sharpInstance = sharp(buffer).rotate();
          const metadata = await sharpInstance.metadata();

          const { width, height } = getAspectRatio(files.length, index);

          const uniqueName = `${Date.now()}-${randomBytes(8).toString("hex")}`;
          const basePath = join(this.commentMediaUploadRoot, uniqueName);

          console.log(basePath);
          const publicBaseUrl = `/uploads/comment/media/${uniqueName}`;
          const outputExtension = ".webp";

          await sharpInstance
            .webp({ quality: 90 })
            .toFile(`${basePath}_original${outputExtension}`);

          await sharp(buffer)
            .rotate()
            .resize({
              width: width,
              height: height,
              fit: "cover",
              position: "center",
            })
            .webp({ quality: 80 })
            .toFile(`${basePath}_preview${outputExtension}`);

          return {
            order: index,
            urls: {
              original: `${publicBaseUrl}_original${outputExtension}`,
              preview: `${publicBaseUrl}_preview${outputExtension}`,
            },
          };
        } catch (error) {
          console.error("Failed to process comment image:", error);
          return null;
        }
      }
    );

    const results = await Promise.all(processingPromises);
    return results.filter((res): res is ProcessedCommentImageUrls => !!res);
  }

  async handleChatImagesUpload(
    files: any[]
  ): Promise<ProcessedChatImageUrls[]> {
    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/octet-stream",
    ];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    for (const file of files) {
      const { filename, mimetype } = await file;
      const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();

      if (!allowedMimeTypes.includes(mimetype)) {
        throw new GraphQLError(
          `Invalid file type: ${mimetype}. Only JPG, PNG, WEBP allowed.`
        );
      }
      if (!allowedExtensions.includes(extension)) {
        throw new GraphQLError(
          `Invalid file extension: ${extension}. Only JPG, PNG, WEBP allowed.`
        );
      }
    }
    const streamToBuffer = (stream: any) =>
      new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

    const sizes = {
      preview: { width: 800, height: 800, quality: 85 },
      thumbnail: { width: 200, height: 200, quality: 75 },
    };

    const processingPromises = files.map(
      async (file, index): Promise<ProcessedChatImageUrls | null> => {
        try {
          const { createReadStream, filename } = await file;
          const buffer = await streamToBuffer(createReadStream());

          const sharpInstance = sharp(buffer).rotate();
          const uniqueName = `${Date.now()}-${randomBytes(6).toString("hex")}`;
          const outputExtension = ".webp";

          const basePath = join(this.chatMediaUploadRoot, uniqueName);
          const publicBaseUrl = `/uploads/chat/media/${uniqueName}`;

          await sharpInstance
            .webp({ quality: 90 })
            .toFile(`${basePath}_original${outputExtension}`);

          await sharpInstance
            .resize({
              width: sizes.preview.width,
              height: sizes.preview.height,
              fit: "cover",
              position: "center",
            })
            .webp({ quality: sizes.preview.quality })
            .toFile(`${basePath}_preview${outputExtension}`);

          await sharpInstance
            .resize({
              width: sizes.thumbnail.width,
              height: sizes.thumbnail.height,
              fit: "cover",
              position: "center",
            })
            .webp({ quality: sizes.thumbnail.quality })
            .toFile(`${basePath}_thumb${outputExtension}`);

          return {
            order: index,
            urls: {
              original: `${publicBaseUrl}_original${outputExtension}`,
              preview: `${publicBaseUrl}_preview${outputExtension}`,
              thumbnail: `${publicBaseUrl}_thumb${outputExtension}`,
            },
          };
        } catch (error) {
          console.error("❌ Failed to process chat image:", error);
          return null;
        }
      }
    );

    const results = await Promise.all(processingPromises);
    return results.filter((r): r is ProcessedChatImageUrls => !!r);
  }
  async normalizeUploads(files: any) {
    if (!files) return [];
    return Array.isArray(files) ? files : [files];
  }

  async validateCompanyFileTypes(files: any[], fieldName: CompanyDocumentType) {
    if (!files || files.length === 0) return;

    const allowedExtensions = ["jpg", "jpeg", "png", "pdf"];

    for (const file of files) {
      const filename = file.filename || file.originalname;
      const ext = filename.split(".").pop()?.toLowerCase();

      if (!ext || !allowedExtensions.includes(ext)) {
        throw new GraphQLError(
          `${fieldName} file has an invalid format. Allowed: ${allowedExtensions.join(
            ", "
          )}`,
          {
            extensions: { code: "BAD_USER_INPUT" },
          }
        );
      }
    }
  }

  async handleCompanyDocumentUpload(
    files: any,
    type: CompanyDocumentType
  ): Promise<CompanyProcessedDocument> {
    const fileArray = Array.isArray(files) ? files : [files];

    if (!fileArray || fileArray.length === 0) {
      throw new Error("No file uploaded");
    }

    const allowedExtensions = [".jpg", ".jpeg", ".png", ".pdf"];

    const file = await fileArray[0];
    const { createReadStream, filename } = file;

    const ext = "." + filename.split(".").pop()?.toLowerCase();
    if (!ext || !allowedExtensions.includes(ext)) {
      throw new Error(
        `Invalid file type for ${filename}. Allowed: ${allowedExtensions.join(
          ", "
        )}`
      );
    }

    const uniqueName = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
    const filePath = join(this.companyDocsRoot, uniqueName);
    const publicUrl = `/uploads/company/docs/${uniqueName}`;

    await new Promise<void>((resolve, reject) => {
      createReadStream()
        .pipe(createWriteStream(filePath))
        .on("finish", resolve)
        .on("error", reject);
    });

    return { url: publicUrl, type: type };
  }

  async handleTemporaryUpload(
    files: any[],
    folder: string
  ): Promise<{ order: number; path: string; preview: string }[]> {
    const uploadDir = join(process.cwd(), "uploads", folder);
    if (!existsSync(uploadDir)) {
      mkdirSync(uploadDir, { recursive: true });
    }

    const results = await Promise.all(
      files.map(async (file, index): Promise<{ order: number; path: string; preview: string } | null> => {
        try {
          const resolved = await file;
          const { createReadStream, filename } = resolved;
          const ext = filename ? extname(filename) : ".jpg";
          const uniqueName = `${Date.now()}-${randomBytes(8).toString("hex")}${ext}`;
          const filePath = join(uploadDir, uniqueName);
          const publicPath = `/uploads/${folder}/${uniqueName}`;

          const buffer = await this.streamToBuffer(createReadStream());

          await require("fs/promises").writeFile(filePath, buffer);

          const previewBuf = await sharp(buffer)
            .rotate()
            .resize({
              width: 640,
              height: 640,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({
              quality: 78,
              effort: 4,
              smartSubsample: true,
            })
            .toBuffer();
          const preview = `data:image/webp;base64,${previewBuf.toString("base64")}`;

          return { order: index + 1, path: publicPath, preview };
        } catch (error) {
          console.error("Failed to upload file:", error);
          return null;
        }
      })
    );

    return results.filter(
      (res): res is { order: number; path: string; preview: string } => res != null
    );
  }
}


export const uploadService = new UploadService();
