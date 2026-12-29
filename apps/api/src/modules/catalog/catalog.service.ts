import { Injectable, NotFoundException } from "@nestjs/common";
import { PublicationStatus } from "@prisma/client";
import type { Locale, RoomDetail, RoomSummary, Venue } from "@venuepilot/contracts";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { presentRoomDetail, presentRoomSummary, presentVenue } from "./catalog.presenter";

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(locale: Locale): Promise<RoomSummary[]> {
    const [rooms, price] = await Promise.all([
      this.prisma.room.findMany({
        where: { publicationStatus: PublicationStatus.PUBLISHED },
        include: { translations: true, media: { orderBy: { sortOrder: "asc" } } },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.lowestCurrentPrice(),
    ]);
    return rooms.map((room) => presentRoomSummary(room, locale, price));
  }

  async bySlug(slug: string, locale: Locale): Promise<RoomDetail> {
    const [room, price] = await Promise.all([
      this.prisma.room.findFirst({
        where: { slug, publicationStatus: PublicationStatus.PUBLISHED },
        include: { translations: true, media: { orderBy: { sortOrder: "asc" } } },
      }),
      this.lowestCurrentPrice(),
    ]);
    if (!room) {
      throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
    }
    return presentRoomDetail(room, locale, price);
  }

  async venue(): Promise<Venue> {
    const venue = await this.prisma.venue.findFirst({ orderBy: { createdAt: "asc" } });
    if (!venue) {
      throw new NotFoundException({ code: "VENUE_NOT_FOUND", message: "Venue not found." });
    }
    return presentVenue(venue);
  }

  private async lowestCurrentPrice(): Promise<number | null> {
    const now = new Date();
    const result = await this.prisma.priceRule.aggregate({
      _min: { unitAmount: true },
      where: {
        active: true,
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
      },
    });
    return result._min.unitAmount;
  }
}
