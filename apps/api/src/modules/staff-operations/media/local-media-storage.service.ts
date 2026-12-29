import { createHash, randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export interface UploadedMediaFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export interface StoredMedia {
  storageKey: string;
  contentHash: string;
  mimeType: string;
  fileSize: number;
  publicUrl: string;
}

@Injectable()
export class LocalMediaStorageService {
  private readonly root: string;
  private readonly maxBytes: number;

  constructor(config: ConfigService) {
    this.root = path.resolve(config.getOrThrow<string>("MEDIA_STORAGE_ROOT"));
    this.maxBytes = config.getOrThrow<number>("MEDIA_MAX_BYTES");
  }

  async store(file: UploadedMediaFile): Promise<StoredMedia> {
    const extension = extensions[file.mimetype];
    if (!extension) {
      throw new UnprocessableEntityException({
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Only JPEG, PNG, WebP, AVIF, MP4 and WebM files are accepted.",
      });
    }
    if (!file.size || file.size > this.maxBytes || file.size !== file.buffer.byteLength) {
      throw new UnprocessableEntityException({
        code: "INVALID_MEDIA_SIZE",
        message: `Media must contain between 1 and ${this.maxBytes} bytes.`,
      });
    }
    if (!matchesMagicBytes(file.mimetype, file.buffer)) {
      throw new UnprocessableEntityException({
        code: "MEDIA_SIGNATURE_MISMATCH",
        message: "The uploaded bytes do not match the declared media type.",
      });
    }
    await mkdir(this.root, { recursive: true, mode: 0o750 });
    const contentHash = createHash("sha256").update(file.buffer).digest("hex");
    const storageKey = `${randomUUID()}.${extension}`;
    await writeFile(this.pathFor(storageKey), file.buffer, { flag: "wx", mode: 0o640 });
    return {
      storageKey,
      contentHash,
      mimeType: file.mimetype,
      fileSize: file.size,
      publicUrl: `/v1/public/media/${storageKey}`,
    };
  }

  pathFor(storageKey: string): string {
    if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp|avif|mp4|webm)$/.test(storageKey)) {
      throw new UnprocessableEntityException({
        code: "INVALID_STORAGE_KEY",
        message: "The media storage key is invalid.",
      });
    }
    return path.join(this.root, storageKey);
  }

  async remove(storageKey: string): Promise<boolean> {
    try {
      await rm(this.pathFor(storageKey));
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    }
  }
}

function matchesMagicBytes(mimeType: string, value: Buffer): boolean {
  if (mimeType === "image/jpeg")
    return value.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (mimeType === "image/png")
    return value
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/webp")
    return (
      value.subarray(0, 4).toString("ascii") === "RIFF" &&
      value.subarray(8, 12).toString("ascii") === "WEBP"
    );
  if (mimeType === "image/avif")
    return (
      value.subarray(4, 8).toString("ascii") === "ftyp" &&
      /avif|avis/.test(value.subarray(8, 16).toString("ascii"))
    );
  if (mimeType === "video/mp4") return value.subarray(4, 8).toString("ascii") === "ftyp";
  if (mimeType === "video/webm")
    return value.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}
