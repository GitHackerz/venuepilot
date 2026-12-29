import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { BookingStatus, type LocaleCode, PublicationStatus, SlotStatus } from "@prisma/client";
import { type AvailabilityResponse, bookingSearchHorizonDays } from "@venuepilot/contracts";
import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { presentRoomSummary } from "../catalog/catalog.presenter";
import { PricingService } from "../pricing/pricing.service";

const VENUE_TIMEZONE = "Africa/Tunis";

export function publicSlotStatus(
  isToday: boolean,
  index: number,
  status: SlotStatus,
  bookingStatus?: BookingStatus
): "AVAILABLE" | "PENDING" | "BOOKED" | "BLOCKED" | "UNAVAILABLE" | "PHONE_ONLY" {
  if (isToday && index === 0) return "PHONE_ONLY";
  if (status === SlotStatus.OPEN) return "AVAILABLE";
  if (status === SlotStatus.BLOCKED) return "BLOCKED";
  if (status === SlotStatus.UNAVAILABLE) return "UNAVAILABLE";
  return bookingStatus === BookingStatus.PENDING ? "PENDING" : "BOOKED";
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService
  ) {}

  async search(date: string, partySize: number, locale: LocaleCode): Promise<AvailabilityResponse> {
    this.assertSearchDate(date);
    const nextDate = format(addDays(parseISO(date), 1), "yyyy-MM-dd");
    const startsAt = fromZonedTime(`${date}T00:00:00`, VENUE_TIMEZONE);
    const endsAt = fromZonedTime(`${nextDate}T00:00:00`, VENUE_TIMEZONE);
    const now = new Date();
    const today = formatInTimeZone(now, VENUE_TIMEZONE, "yyyy-MM-dd");
    const isToday = date === today;

    const [slots, quote] = await Promise.all([
      this.prisma.sessionSlot.findMany({
        where: {
          startsAt: { gte: isToday ? now : startsAt, lt: endsAt },
          room: {
            publicationStatus: PublicationStatus.PUBLISHED,
            minPlayers: { lte: partySize },
            maxPlayers: { gte: partySize },
          },
        },
        include: {
          room: { include: { translations: true, media: true } },
          bookings: {
            where: { status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] } },
            select: { status: true },
            take: 1,
          },
        },
        orderBy: { startsAt: "asc" },
      }),
      this.pricingService.quote(partySize, startsAt),
    ]);

    const grouped = new Map<string, (typeof slots)[number][]>();
    for (const slot of slots) {
      const roomSlots = grouped.get(slot.roomId) ?? [];
      roomSlots.push(slot);
      grouped.set(slot.roomId, roomSlots);
    }

    return {
      date,
      partySize,
      timezone: VENUE_TIMEZONE,
      rooms: [...grouped.values()].map((roomSlots) => {
        const room = roomSlots[0]?.room;
        if (!room) {
          throw new Error("Availability grouping produced a slot without a room.");
        }
        return {
          room: presentRoomSummary(room, locale, quote.unitPrice.amount),
          slots: roomSlots.flatMap((slot, index) => {
            const status = publicSlotStatus(isToday, index, slot.status, slot.bookings[0]?.status);
            return [
              {
                id: slot.id,
                roomId: slot.roomId,
                startsAt: slot.startsAt.toISOString(),
                endsAt: slot.endsAt.toISOString(),
                status,
                quote,
              },
            ];
          }),
        };
      }),
    };
  }

  private assertSearchDate(date: string): void {
    const parsed = parseISO(date);
    if (Number.isNaN(parsed.getTime()) || format(parsed, "yyyy-MM-dd") !== date) {
      throw new UnprocessableEntityException({
        code: "INVALID_SEARCH_DATE",
        message: "The requested date is invalid.",
      });
    }

    const now = new Date();
    const today = formatInTimeZone(now, VENUE_TIMEZONE, "yyyy-MM-dd");
    const latest = formatInTimeZone(
      addDays(now, bookingSearchHorizonDays),
      VENUE_TIMEZONE,
      "yyyy-MM-dd"
    );
    if (date < today || date > latest) {
      throw new UnprocessableEntityException({
        code: "SEARCH_DATE_OUT_OF_RANGE",
        message: `Availability can be searched from today through the next ${bookingSearchHorizonDays} days.`,
      });
    }
  }
}
