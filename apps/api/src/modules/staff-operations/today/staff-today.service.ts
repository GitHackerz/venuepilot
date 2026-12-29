import { Injectable } from "@nestjs/common";
import { BookingStatus, Prisma, SlotStatus } from "@prisma/client";
import type { StaffToday, StaffTodaySession } from "@venuepilot/contracts";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { BOOKING_TIMEZONE } from "../../bookings/booking-policy";

const timelineStatuses = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.COMPLETED,
  BookingStatus.NO_SHOW,
] as const;

const todayBookingGraph = Prisma.validator<Prisma.BookingInclude>()({
  slot: { include: { room: { include: { translations: true } } } },
});
type TodayBookingGraph = Prisma.BookingGetPayload<{ include: typeof todayBookingGraph }>;

@Injectable()
export class StaffTodayService {
  constructor(private readonly prisma: PrismaService) {}

  async get(date?: string): Promise<StaffToday> {
    const today = date ?? formatInTimeZone(new Date(), BOOKING_TIMEZONE, "yyyy-MM-dd");
    const businessDate = new Date(`${today}T00:00:00.000Z`);
    const startsAt = fromZonedTime(`${today}T00:00:00`, BOOKING_TIMEZONE);
    const nextDay = new Date(`${today}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const endsAt = fromZonedTime(
      `${nextDay.toISOString().slice(0, 10)}T00:00:00`,
      BOOKING_TIMEZONE
    );

    const [bookings, availableSlots, failedNotifications] = await Promise.all([
      this.prisma.booking.findMany({
        where: { businessDate, status: { in: [...timelineStatuses] } },
        include: todayBookingGraph,
        orderBy: [{ slot: { startsAt: "asc" } }, { createdAt: "asc" }],
      }),
      this.prisma.sessionSlot.count({
        where: { startsAt: { gte: startsAt, lt: endsAt }, status: SlotStatus.OPEN },
      }),
      this.prisma.notification.findMany({
        where: { status: "FAILED", booking: { businessDate } },
        select: { id: true, booking: { select: { id: true, publicReference: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const timeline = bookings.map((booking) => this.presentSession(booking));
    const pending = bookings.filter((booking) => booking.status === BookingStatus.PENDING);
    const now = new Date();
    const nextBooking =
      bookings.find(
        (booking) =>
          booking.slot.startsAt >= now &&
          (booking.status === BookingStatus.PENDING || booking.status === BookingStatus.CONFIRMED)
      ) ?? null;
    return {
      date: today,
      timezone: BOOKING_TIMEZONE,
      summary: {
        bookings: bookings.length,
        players: bookings.reduce((sum, booking) => sum + booking.partySize, 0),
        pending: pending.length,
        availableSlots,
      },
      attention: [
        ...pending.map((booking) => ({
          id: `pending:${booking.id}`,
          type: "PENDING_BOOKING",
          severity: "WARNING" as const,
          title: `La réservation ${booking.publicReference} attend une décision.`,
          entityType: "Booking",
          entityId: booking.publicReference,
        })),
        ...failedNotifications.map((notification) => ({
          id: `delivery:${notification.id}`,
          type: "NOTIFICATION_FAILED",
          severity: "DANGER" as const,
          title: notification.booking
            ? `Une notification liée à ${notification.booking.publicReference} a échoué.`
            : "Une notification opérationnelle a échoué.",
          entityType: notification.booking ? "Booking" : "Notification",
          entityId: notification.booking?.publicReference ?? notification.id,
        })),
      ],
      nextBooking: nextBooking ? this.presentSession(nextBooking) : null,
      timeline,
    };
  }

  private presentSession(booking: TodayBookingGraph): StaffTodaySession {
    return {
      id: booking.id,
      reference: booking.publicReference,
      status: booking.status,
      startsAt: booking.slot.startsAt.toISOString(),
      endsAt: booking.slot.endsAt.toISOString(),
      partySize: booking.partySize,
      room: {
        id: booking.slot.room.id,
        slug: booking.slot.room.slug,
        name:
          booking.slot.room.translations.find((translation) => translation.locale === "fr")?.name ??
          booking.slot.room.slug,
      },
    };
  }
}
