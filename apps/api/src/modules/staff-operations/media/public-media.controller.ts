import { Controller, Get, NotFoundException, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { LocalMediaStorageService } from "./local-media-storage.service";

@Controller("public/media")
export class PublicMediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalMediaStorageService
  ) {}

  @Get(":storageKey")
  async get(@Param("storageKey") storageKey: string, @Res() response: Response) {
    const media = await this.prisma.mediaAsset.findUnique({
      where: { storageKey },
      select: { storageKey: true, mimeType: true },
    });
    if (!media?.storageKey || !media.mimeType) {
      throw new NotFoundException({ code: "MEDIA_NOT_FOUND", message: "Media asset not found." });
    }
    response.setHeader("Content-Type", media.mimeType);
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    response.setHeader("X-Content-Type-Options", "nosniff");
    return response.sendFile(this.storage.pathFor(media.storageKey));
  }
}
