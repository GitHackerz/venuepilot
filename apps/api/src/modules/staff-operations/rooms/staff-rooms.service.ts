import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { StaffMedia, StaffRoomDetail, StaffRoomSummary } from "@venuepilot/contracts";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import {
  LocalMediaStorageService,
  type UploadedMediaFile,
} from "../media/local-media-storage.service";
import type {
  CreateStaffMediaDto,
  StaffRoomsQueryDto,
  UpdateStaffMediaDto,
  UpdateStaffRoomContentDto,
  UploadStaffMediaDto,
} from "../staff-operations.dto";

const roomGraph = Prisma.validator<Prisma.RoomInclude>()({
  translations: true,
  media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
});
type RoomGraph = Prisma.RoomGetPayload<{ include: typeof roomGraph }>;
type MediaRecord = RoomGraph["media"][number];

@Injectable()
export class StaffRoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalMediaStorageService
  ) {}

  async list(query: StaffRoomsQueryDto) {
    const term = query.query?.trim();
    const where: Prisma.RoomWhereInput = {
      ...(query.publicationStatus ? { publicationStatus: query.publicationStatus } : {}),
      ...(term
        ? {
            OR: [
              { slug: { contains: term, mode: "insensitive" } },
              { category: { contains: term, mode: "insensitive" } },
              { translations: { some: { name: { contains: term, mode: "insensitive" } } } },
            ],
          }
        : {}),
    };
    const [rooms, total] = await this.prisma.$transaction([
      this.prisma.room.findMany({
        where,
        include: roomGraph,
        orderBy: [{ displayOrder: "asc" }, { slug: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.room.count({ where }),
    ]);
    return {
      items: rooms.map((room) => this.presentSummary(room)),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async detail(id: string): Promise<StaffRoomDetail> {
    return this.presentDetail(await this.find(id));
  }

  async update(
    id: string,
    input: UpdateStaffRoomContentDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffRoomDetail> {
    await this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.room.findUnique({ where: { id }, include: roomGraph });
      if (!existing) throw this.notFound();
      const updated = await transaction.room.updateMany({
        where: { id, version: input.version },
        data: {
          ...(input.category !== undefined ? { category: input.category.trim() } : {}),
          ...(input.intensity !== undefined ? { intensity: input.intensity } : {}),
          ...(input.successRate !== undefined ? { successRate: input.successRate } : {}),
          ...(input.publicationStatus !== undefined
            ? { publicationStatus: input.publicationStatus }
            : {}),
          ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.versionConflict();
      for (const translation of input.translations ?? []) {
        const data = {
          name: translation.name.trim(),
          synopsis: translation.synopsis.trim(),
          description: translation.description.trim(),
          seoDescription: translation.seoDescription.trim(),
          expectations: translation.expectations.map((value) => value.trim()).filter(Boolean),
          suitabilityNotes: translation.suitabilityNotes
            .map((value) => value.trim())
            .filter(Boolean),
        };
        await transaction.roomTranslation.upsert({
          where: { roomId_locale: { roomId: id, locale: translation.locale } },
          create: { roomId: id, locale: translation.locale, ...data },
          update: data,
        });
      }
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "catalogue.room-update",
          targetType: "Room",
          targetId: id,
          changeSummary: {
            fields: Object.keys(input).filter((key) => key !== "version"),
            translationLocales: input.translations?.map(({ locale }) => locale) ?? [],
          },
          requestId,
        },
      });
    });
    return this.detail(id);
  }

  async createMedia(
    roomId: string,
    input: CreateStaffMediaDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffMedia> {
    this.assertSafeMediaUrl(input.url);
    if (input.posterUrl) this.assertSafeMediaUrl(input.posterUrl);
    const media = await this.prisma.$transaction(async (transaction) => {
      const room = await transaction.room.findUnique({
        where: { id: roomId },
        select: { id: true },
      });
      if (!room) throw this.notFound();
      const last = await transaction.mediaAsset.findFirst({
        where: { roomId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      });
      if (input.isHero) {
        await transaction.mediaAsset.updateMany({ where: { roomId }, data: { isHero: false } });
      }
      const created = await transaction.mediaAsset.create({
        data: {
          roomId,
          kind: input.kind,
          url: input.url,
          posterUrl: input.posterUrl ?? null,
          alt: { fr: input.alt.fr, en: input.alt.en, ar: input.alt.ar },
          width: input.width ?? null,
          height: input.height ?? null,
          mimeType: input.mimeType ?? null,
          fileSize: input.fileSize ?? null,
          sortOrder: (last?.sortOrder ?? -1) + 1,
          isHero: input.isHero ?? false,
        },
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "catalogue.media-create",
          targetType: "MediaAsset",
          targetId: created.id,
          changeSummary: { roomId, kind: created.kind, managed: Boolean(created.storageKey) },
          requestId,
        },
      });
      return created;
    });
    return this.presentMedia(media);
  }

  async uploadMedia(
    roomId: string,
    file: UploadedMediaFile | undefined,
    input: UploadStaffMediaDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffMedia> {
    if (!file) {
      throw new UnprocessableEntityException({
        code: "MEDIA_FILE_REQUIRED",
        message: "A media file is required.",
      });
    }
    if (input.posterUrl) this.assertSafeMediaUrl(input.posterUrl);
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, select: { id: true } });
    if (!room) throw this.notFound();
    const stored = await this.storage.store(file);
    try {
      const media = await this.prisma.$transaction(async (transaction) => {
        const last = await transaction.mediaAsset.findFirst({
          where: { roomId },
          orderBy: { sortOrder: "desc" },
          select: { sortOrder: true },
        });
        if (input.isHero) {
          await transaction.mediaAsset.updateMany({ where: { roomId }, data: { isHero: false } });
        }
        const created = await transaction.mediaAsset.create({
          data: {
            roomId,
            kind: stored.mimeType.startsWith("video/") ? "VIDEO" : "IMAGE",
            url: stored.publicUrl,
            posterUrl: input.posterUrl ?? null,
            alt: { fr: input.altFr, en: input.altEn, ar: input.altAr },
            contentHash: stored.contentHash,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            sortOrder: (last?.sortOrder ?? -1) + 1,
            isHero: input.isHero ?? false,
          },
        });
        await transaction.auditEvent.create({
          data: {
            actorType: "STAFF",
            actorId,
            action: "catalogue.media-upload",
            targetType: "MediaAsset",
            targetId: created.id,
            changeSummary: {
              roomId,
              mimeType: stored.mimeType,
              fileSize: stored.fileSize,
              contentHash: stored.contentHash,
            },
            requestId,
          },
        });
        return created;
      });
      return this.presentMedia(media);
    } catch (error) {
      await this.storage.remove(stored.storageKey).catch(() => false);
      throw error;
    }
  }

  async updateMedia(
    roomId: string,
    mediaId: string,
    input: UpdateStaffMediaDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffMedia> {
    await this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.mediaAsset.findFirst({ where: { id: mediaId, roomId } });
      if (!existing) throw this.mediaNotFound();
      if (input.isHero) {
        await transaction.mediaAsset.updateMany({
          where: { roomId, id: { not: mediaId } },
          data: { isHero: false },
        });
      }
      const updated = await transaction.mediaAsset.updateMany({
        where: { id: mediaId, roomId, version: input.version },
        data: {
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.isHero !== undefined ? { isHero: input.isHero } : {}),
          ...(input.alt !== undefined
            ? { alt: { fr: input.alt.fr, en: input.alt.en, ar: input.alt.ar } }
            : {}),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "catalogue.media-update",
          targetType: "MediaAsset",
          targetId: mediaId,
          changeSummary: { roomId, fields: Object.keys(input).filter((key) => key !== "version") },
          requestId,
        },
      });
    });
    const result = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!result) throw this.mediaNotFound();
    return this.presentMedia(result);
  }

  async deleteMedia(roomId: string, mediaId: string, actorId: string, requestId: string | null) {
    const result = await this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.mediaAsset.findFirst({ where: { id: mediaId, roomId } });
      if (!existing) throw this.mediaNotFound();
      await transaction.mediaAsset.delete({ where: { id: mediaId } });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "catalogue.media-delete",
          targetType: "MediaAsset",
          targetId: mediaId,
          changeSummary: { roomId, managed: Boolean(existing.storageKey) },
          requestId,
        },
      });
      return { deleted: true, storageKey: existing.storageKey };
    });
    const managedObjectRemoved = result.storageKey
      ? await this.storage.remove(result.storageKey).catch(() => false)
      : false;
    return { deleted: result.deleted, managedObjectRemoved };
  }

  private async find(id: string): Promise<RoomGraph> {
    const room = await this.prisma.room.findUnique({ where: { id }, include: roomGraph });
    if (!room) throw this.notFound();
    return room;
  }

  private presentSummary(room: RoomGraph): StaffRoomSummary {
    const hero = room.media.find((media) => media.isHero) ?? room.media[0] ?? null;
    return {
      id: room.id,
      slug: room.slug,
      name: room.translations.find(({ locale }) => locale === "fr")?.name ?? room.slug,
      category: room.category,
      durationMinutes: room.durationMinutes,
      minPlayers: room.minPlayers,
      maxPlayers: room.maxPlayers,
      intensity: room.intensity,
      successRate: room.successRate,
      publicationStatus: room.publicationStatus,
      displayOrder: room.displayOrder,
      version: room.version,
      heroMedia: hero ? this.presentMedia(hero) : null,
      updatedAt: room.updatedAt.toISOString(),
    };
  }

  private presentDetail(room: RoomGraph): StaffRoomDetail {
    return {
      ...this.presentSummary(room),
      operationalGroupKey: room.operationalGroupKey,
      translations: room.translations.map((translation) => ({
        locale: translation.locale,
        name: translation.name,
        synopsis: translation.synopsis,
        description: translation.description,
        seoDescription: translation.seoDescription,
        expectations: stringArray(translation.expectations),
        suitabilityNotes: stringArray(translation.suitabilityNotes),
      })),
      media: room.media.map((media) => this.presentMedia(media)),
    };
  }

  private presentMedia(media: MediaRecord): StaffMedia {
    return {
      id: media.id,
      kind: media.kind === "VIDEO" ? "VIDEO" : "IMAGE",
      url: media.url,
      posterUrl: media.posterUrl,
      alt: mediaAlt(media.alt),
      width: media.width,
      height: media.height,
      mimeType: media.mimeType,
      fileSize: media.fileSize,
      managed: Boolean(media.storageKey),
      sortOrder: media.sortOrder,
      isHero: media.isHero,
      version: media.version,
      createdAt: media.createdAt.toISOString(),
      updatedAt: media.updatedAt.toISOString(),
    };
  }

  private assertSafeMediaUrl(value: string): void {
    if (value.startsWith("/media/") || /^https:\/\//i.test(value)) return;
    throw new UnprocessableEntityException({
      code: "UNSAFE_MEDIA_URL",
      message: "Media must use an HTTPS URL or an approved /media/ path.",
    });
  }

  private notFound(): NotFoundException {
    return new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
  }

  private mediaNotFound(): NotFoundException {
    return new NotFoundException({ code: "MEDIA_NOT_FOUND", message: "Media asset not found." });
  }

  private versionConflict(): ConflictException {
    return new ConflictException({
      code: "VERSION_CONFLICT",
      message: "The record changed since it was loaded.",
    });
  }
}

function stringArray(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function mediaAlt(value: Prisma.JsonValue): { fr: string; en: string; ar: string } {
  const record = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    fr: typeof record.fr === "string" ? record.fr : "",
    en: typeof record.en === "string" ? record.en : "",
    ar: typeof record.ar === "string" ? record.ar : "",
  };
}
