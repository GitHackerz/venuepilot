import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { BookingStatus } from "@prisma/client";
import type { StaffReport } from "@venuepilot/contracts";
import { fromZonedTime } from "date-fns-tz";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { BOOKING_TIMEZONE } from "../../bookings/booking-policy";
import type { ReportsQueryDto } from "../staff-operations.dto";

const bookedValueStatuses = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.COMPLETED,
] as const;

@Injectable()
export class StaffReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async operations(query: ReportsQueryDto): Promise<StaffReport> {
    assertRange(query.from, query.to);
    const from = new Date(`${query.from}T00:00:00.000Z`);
    const to = new Date(`${query.to}T00:00:00.000Z`);
    const next = new Date(to);
    next.setUTCDate(next.getUTCDate() + 1);
    const slotStartsAt = fromZonedTime(`${query.from}T00:00:00`, BOOKING_TIMEZONE);
    const slotEndsAt = fromZonedTime(`${next.toISOString().slice(0, 10)}T00:00:00`, BOOKING_TIMEZONE);
    const bookingWhere = {
      businessDate: { gte: from, lte: to },
      ...(query.roomId ? { slot: { roomId: query.roomId } } : {}),
    };
    const [bookings, scheduledSlots, leads] = await Promise.all([
      this.prisma.booking.findMany({
        where: bookingWhere,
        include: {
          priceSnapshot: true,
          slot: { include: { room: { include: { translations: true } } } },
        },
      }),
      this.prisma.sessionSlot.count({
        where: {
          startsAt: { gte: slotStartsAt, lt: slotEndsAt },
          ...(query.roomId ? { roomId: query.roomId } : {}),
        },
      }),
      this.prisma.teamBuildingLead.findMany({
        where: { createdAt: { gte: slotStartsAt, lt: slotEndsAt } },
        select: { status: true },
      }),
    ]);
    const countByStatus = new Map<BookingStatus, number>();
    const dayValues = new Map<string, { bookings: number; players: number }>();
    const roomValues = new Map<
      string,
      {
        room: { id: string; slug: string; name: string };
        bookings: number;
        players: number;
        grossBookedAmount: number;
      }
    >();
    let players = 0;
    let grossBookedAmount = 0;
    let snapshotsMissing = 0;
    let occupiedSlots = 0;
    for (const booking of bookings) {
      countByStatus.set(booking.status, (countByStatus.get(booking.status) ?? 0) + 1);
      players += booking.partySize;
      const day = booking.businessDate.toISOString().slice(0, 10);
      const dayValue = dayValues.get(day) ?? { bookings: 0, players: 0 };
      dayValue.bookings += 1;
      dayValue.players += booking.partySize;
      dayValues.set(day, dayValue);
      const countsAsBookedValue = bookedValueStatuses.includes(booking.status as never);
      if (countsAsBookedValue) {
        occupiedSlots += 1;
        if (booking.priceSnapshot) grossBookedAmount += booking.priceSnapshot.totalAmount;
        else snapshotsMissing += 1;
      }
      const room = booking.slot.room;
      const roomValue = roomValues.get(room.id) ?? {
        room: {
          id: room.id,
          slug: room.slug,
          name: room.translations.find(({ locale }) => locale === "fr")?.name ?? room.slug,
        },
        bookings: 0,
        players: 0,
        grossBookedAmount: 0,
      };
      roomValue.bookings += 1;
      roomValue.players += booking.partySize;
      if (countsAsBookedValue && booking.priceSnapshot) {
        roomValue.grossBookedAmount += booking.priceSnapshot.totalAmount;
      }
      roomValues.set(room.id, roomValue);
    }
    const leadCounts = new Map<string, number>();
    for (const lead of leads) {
      const status = lead.status === "RECEIVED" ? "NEW" : lead.status;
      leadCounts.set(status, (leadCounts.get(status) ?? 0) + 1);
    }
    return {
      from: query.from,
      to: query.to,
      timezone: BOOKING_TIMEZONE,
      filters: { roomId: query.roomId ?? null },
      summary: {
        bookings: bookings.length,
        players,
        grossBookedAmount: { currency: "TND", amount: grossBookedAmount },
        snapshotsMissing,
        scheduledSlots,
        occupiedSlots,
        occupancyRate: scheduledSlots ? Math.min(100, (occupiedSlots / scheduledSlots) * 100) : null,
      },
      byStatus: Object.values(BookingStatus).map((status) => ({
        status,
        bookings: countByStatus.get(status) ?? 0,
      })),
      byRoom: [...roomValues.values()]
        .map((value) => ({
          ...value,
          grossBookedAmount: { currency: "TND" as const, amount: value.grossBookedAmount },
        }))
        .sort((left, right) => right.bookings - left.bookings),
      byDay: [...dayValues.entries()]
        .map(([date, values]) => ({ date, ...values }))
        .sort((left, right) => left.date.localeCompare(right.date)),
      teamBuilding: ["NEW", "CONTACTED", "PROPOSAL", "CONFIRMED", "COMPLETED", "LOST"].map(
        (status) => ({
          status: status as "NEW" | "CONTACTED" | "PROPOSAL" | "CONFIRMED" | "COMPLETED" | "LOST",
          leads: leadCounts.get(status) ?? 0,
        })
      ),
    };
  }
}

function assertRange(from: string, to: string): void {
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  const days = Math.floor((+end - +start) / 86_400_000) + 1;
  if (!Number.isFinite(days) || days < 1 || days > 366) {
    throw new UnprocessableEntityException({
      code: "INVALID_REPORT_RANGE",
      message: "The report range must contain between 1 and 366 days.",
    });
  }
}
