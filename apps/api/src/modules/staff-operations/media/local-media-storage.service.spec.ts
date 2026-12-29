import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ConfigService } from "@nestjs/config";
import { afterEach, describe, expect, it } from "vitest";
import { LocalMediaStorageService } from "./local-media-storage.service";

describe("LocalMediaStorageService", () => {
  let root: string | undefined;

  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("stores a signature-verified file under an opaque key", async () => {
    root = await mkdtemp(path.join(tmpdir(), "venuepilot-media-"));
    const service = new LocalMediaStorageService(
      new ConfigService({ MEDIA_STORAGE_ROOT: root, MEDIA_MAX_BYTES: 1024 })
    );
    const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    const stored = await service.store({ buffer, mimetype: "image/png", size: buffer.length });
    expect(stored.storageKey).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(stored.publicUrl).toBe(`/v1/public/media/${stored.storageKey}`);
    expect(service.pathFor(stored.storageKey).startsWith(root)).toBe(true);
  });

  it("rejects MIME spoofing and path traversal", async () => {
    root = await mkdtemp(path.join(tmpdir(), "venuepilot-media-"));
    const service = new LocalMediaStorageService(
      new ConfigService({ MEDIA_STORAGE_ROOT: root, MEDIA_MAX_BYTES: 1024 })
    );
    await expect(
      service.store({ buffer: Buffer.from("not-a-png"), mimetype: "image/png", size: 9 })
    ).rejects.toMatchObject({ response: { code: "MEDIA_SIGNATURE_MISMATCH" } });
    expect(() => service.pathFor("../secret.png")).toThrowError();
  });
});
