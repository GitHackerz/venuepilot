import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { BookingStatus, Prisma, SlotStatus } from "@prisma/client";
import type { StaffScheduleResponse } from "@venuepilot/contracts";
import { fromZonedTime } from "date-fns-tz";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { BOOKING_TIMEZONE } from "../bookings/booking-policy";
import {
  type CapacityScopeRoom,
  lockCapacityScope,
  lockSessionSlot,
  overlapsActiveBooking,
} from "../bookings/slot-capacity";
import type { GenerateSlotsDto, UpdateSlotTimeDto } from "./schedule.dto";

const SLOT_DURATION_MINUTES = 90;

export interface SlotInterval {
  startsAt: Date;
  endsAt: Date;
}

function nextDate(date: string): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

function assertValidDateRange(from: string, to: string): void {
  const startDate = new Date(`${from}T00:00:00.000Z`);
  const endDate = new Date(`${to}T00:00:00.000Z`);
  if (
    Number.isNaN(+startDate) ||
    Number.isNaN(+endDate) ||
    startDate.toISOString().slice(0, 10) !== from ||
    endDate.toISOString().slice(0, 10) !== to ||
    startDate > endDate
  ) {
    throw new UnprocessableEntityException({
      code: "INVALID_SCHEDULE_RANGE",
      message: "The schedule date range is invalid.",
    });
  }
  const dayCount = Math.floor((+endDate - +startDate) / 86_400_000) + 1;
  if (dayCount > 366) {
    throw new UnprocessableEntityException({
      code: "SCHEDULE_RANGE_TOO_LARGE",
      message: "A schedule generation range cannot exceed 366 days.",
    });
  }
}

function localTimeRange(date: string, startTime: string, endTime: string): SlotInterval {
  const startsAt = fromZonedTime(`${date}T${startTime}:00`, BOOKING_TIMEZONE);
  let endsAt = fromZonedTime(`${date}T${endTime}:00`, BOOKING_TIMEZONE);
  if (endsAt <= startsAt) {
    endsAt = fromZonedTime(`${nextDate(date)}T${endTime}:00`, BOOKING_TIMEZONE);
  }
  return { startsAt, endsAt };
}

export function buildSlotIntervals(input: {
  from: string;
  to: string;
  startTime: string;
  endTime: string;
}): SlotInterval[] {
  assertValidDateRange(input.from, input.to);

  const intervals: SlotInterval[] = [];
  for (let date = input.from; date <= input.to; date = nextDate(date)) {
    const { startsAt: rangeStart, endsAt: rangeEnd } = localTimeRange(
      date,
      input.startTime,
      input.endTime
    );
    for (
      let startsAt = rangeStart;
      startsAt.getTime() + SLOT_DURATION_MINUTES * 60_000 <= rangeEnd.getTime();
      startsAt = new Date(startsAt.getTime() + SLOT_DURATION_MINUTES * 60_000)
    ) {
      intervals.push({
        startsAt,
        endsAt: new Date(startsAt.getTime() + SLOT_DURATION_MINUTES * 60_000),
      });
    }
  }
  return intervals;
}

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async list(date: string, roomId?: string): Promise<StaffScheduleResponse> {
    const { startsAt, endsAt } = this.dayRange(date);
    const rooms = await this.prisma.room.findMany({
      where: roomId ? { id: roomId } : {},
      include: {
        translations: true,
        slots: {
          where: { startsAt: { gte: startsAt, lt: endsAt } },
          include: {
            bookings: {
              where: {
                status: {
                  in: [BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN],
                },
              },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
          orderBy: { startsAt: "asc" },
        },
      },
      orderBy: [{ displayOrder: "asc" }, { slug: "asc" }],
    });
    if (roomId && rooms.length === 0) {
      throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
    }
    return {
      date,
      timezone: BOOKING_TIMEZONE,
      rooms: rooms.map((room) => ({
        room: {
          id: room.id,
          slug: room.slug,
          name:
            room.translations.find((translation) => translation.locale === "fr")?.name ?? room.slug,
        },
        slots: room.slots.map((slot) => {
          const booking = slot.bookings[0] ?? null;
          return {
            id: slot.id,
            startsAt: slot.startsAt.toISOString(),
            endsAt: slot.endsAt.toISOString(),
            status: slot.status,
            blockReason: slot.blockReason,
            version: slot.version,
            bookingReference: booking?.publicReference ?? null,
            booking: booking
              ? {
                  reference: booking.publicReference,
                  status: booking.status,
                  partySize: booking.partySize,
                }
              : null,
          };
        }),
      })),
    };
  }

  async impact(date: string, roomId?: string) {
    const { startsAt, endsAt } = this.dayRange(date);
    const where: Prisma.SessionSlotWhereInput = {
      ...(roomId ? { roomId } : {}),
      startsAt: { gte: startsAt, lt: endsAt },
    };
    if (roomId && !(await this.prisma.room.count({ where: { id: roomId } }))) {
      throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
    }
    const [slots, protectedByHistory, open, unavailable] = await this.prisma.$transaction([
      this.prisma.sessionSlot.count({ where }),
      this.prisma.sessionSlot.count({ where: { ...where, bookings: { some: {} } } }),
      this.prisma.sessionSlot.count({ where: { ...where, status: SlotStatus.OPEN } }),
      this.prisma.sessionSlot.count({ where: { ...where, status: SlotStatus.UNAVAILABLE } }),
    ]);
    return {
      date,
      roomId: roomId ?? null,
      slots,
      mutableSlots: slots - protectedByHistory,
      protectedByHistory,
      open,
      unavailable,
    };
  }

  async generate(input: GenerateSlotsDto, actorId: string, requestId: string | null) {
    const room = await this.prisma.room.findUnique({ where: { id: input.roomId } });
    if (!room) throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
    const intervals = buildSlotIntervals(input);
    const result = await this.prisma.$transaction(async (transaction) => {
      await lockCapacityScope(transaction, room);
      const existingSlots = intervals.length
        ? await transaction.sessionSlot.findMany({
            where: { roomId: room.id, startsAt: { in: intervals.map(({ startsAt }) => startsAt) } },
            select: { startsAt: true },
          })
        : [];
      const existingStarts = new Set(existingSlots.map(({ startsAt }) => startsAt.getTime()));
      await this.assertNoActiveBookingOverlap(
        transaction,
        room,
        intervals.filter(({ startsAt }) => !existingStarts.has(startsAt.getTime()))
      );
      const created = await transaction.sessionSlot.createMany({
        data: intervals.map((interval) => ({ roomId: room.id, ...interval })),
        skipDuplicates: true,
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "schedule.generate",
          targetType: "Room",
          targetId: room.id,
          changeSummary: {
            from: input.from,
            to: input.to,
            startTime: input.startTime,
            endTime: input.endTime,
            requested: intervals.length,
            created: created.count,
          },
          requestId,
        },
      });
      return created;
    });
    return {
      requested: intervals.length,
      created: result.count,
      existing: intervals.length - result.count,
      slotDurationMinutes: SLOT_DURATION_MINUTES,
    };
  }

  async setSlotAvailability(
    slotId: string,
    available: boolean,
    actorId: string,
    requestId: string | null
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const capacityScope = await transaction.sessionSlot.findUnique({
        where: { id: slotId },
        select: {
          room: { select: { id: true, operationalGroupKey: true } },
        },
      });
      if (!capacityScope)
        throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
      await lockCapacityScope(transaction, capacityScope.room);
      await lockSessionSlot(transaction, slotId);
      const slot = await transaction.sessionSlot.findUnique({ where: { id: slotId } });
      if (!slot)
        throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
      if (!([SlotStatus.OPEN, SlotStatus.UNAVAILABLE] as SlotStatus[]).includes(slot.status)) {
        throw this.slotOwnershipConflict();
      }
      if (available) {
        await this.assertNoActiveBookingOverlap(transaction, capacityScope.room, [slot], [slot.id]);
      }
      const status = available ? SlotStatus.OPEN : SlotStatus.UNAVAILABLE;
      const changed = await transaction.sessionSlot.updateMany({
        where: {
          id: slot.id,
          status: slot.status,
          blockedByBookingId: slot.blockedByBookingId,
          version: slot.version,
        },
        data: { status, version: { increment: 1 } },
      });
      if (changed.count !== 1) throw this.slotOwnershipConflict();
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "schedule.slot-availability",
          targetType: "SessionSlot",
          targetId: slot.id,
          changeSummary: { from: slot.status, to: status },
          requestId,
        },
      });
      return transaction.sessionSlot.findUniqueOrThrow({ where: { id: slot.id } });
    });
  }

  async updateSlotTime(
    slotId: string,
    input: UpdateSlotTimeDto,
    actorId: string,
    requestId: string | null
  ) {
    assertValidDateRange(input.date, input.date);
    const interval = localTimeRange(input.date, input.startTime, input.endTime);
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const capacityScope = await transaction.sessionSlot.findUnique({
          where: { id: slotId },
          select: {
            room: { select: { id: true, operationalGroupKey: true } },
          },
        });
        if (!capacityScope)
          throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
        await lockCapacityScope(transaction, capacityScope.room);
        await lockSessionSlot(transaction, slotId);
        const slot = await transaction.sessionSlot.findUnique({
          where: { id: slotId },
          include: { _count: { select: { bookings: true } } },
        });
        if (!slot)
          throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
        if (
          slot._count.bookings > 0 ||
          !([SlotStatus.OPEN, SlotStatus.UNAVAILABLE] as SlotStatus[]).includes(slot.status)
        ) {
          throw this.slotHistoryConflict();
        }
        await this.assertNoActiveBookingOverlap(
          transaction,
          capacityScope.room,
          [interval],
          [slot.id]
        );
        const updated = await transaction.sessionSlot.update({
          where: { id: slot.id },
          data: { ...interval, version: { increment: 1 } },
        });
        await transaction.auditEvent.create({
          data: {
            actorType: "STAFF",
            actorId,
            action: "schedule.slot-time",
            targetType: "SessionSlot",
            targetId: slot.id,
            changeSummary: {
              from: { startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() },
              to: {
                startsAt: interval.startsAt.toISOString(),
                endsAt: interval.endsAt.toISOString(),
              },
            },
            requestId,
          },
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException({
          code: "DUPLICATE_SLOT_START",
          message: "The platform already has a slot at that start time.",
        });
      }
      throw error;
    }
  }

  async setDayAvailability(
    roomId: string,
    date: string,
    available: boolean,
    actorId: string,
    requestId: string | null
  ) {
    const { startsAt, endsAt } = this.dayRange(date);
    const from = available ? SlotStatus.UNAVAILABLE : SlotStatus.OPEN;
    const to = available ? SlotStatus.OPEN : SlotStatus.UNAVAILABLE;
    return this.prisma.$transaction(async (transaction) => {
      const room = await transaction.room.findUnique({
        where: { id: roomId },
        select: { id: true, operationalGroupKey: true },
      });
      if (!room)
        throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
      await lockCapacityScope(transaction, room);
      if (available) {
        const candidates = await transaction.sessionSlot.findMany({
          where: { roomId, startsAt: { gte: startsAt, lt: endsAt }, status: from },
          select: { id: true, startsAt: true, endsAt: true },
        });
        await this.assertNoActiveBookingOverlap(
          transaction,
          room,
          candidates,
          candidates.map(({ id }) => id)
        );
      }
      const updated = await transaction.sessionSlot.updateMany({
        where: { roomId, startsAt: { gte: startsAt, lt: endsAt }, status: from },
        data: { status: to, version: { increment: 1 } },
      });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: available ? "schedule.day-enable" : "schedule.day-disable",
          targetType: "Room",
          targetId: roomId,
          changeSummary: { date, modified: updated.count },
          requestId,
        },
      });
      return { modified: updated.count };
    });
  }

  async deleteSlot(slotId: string, actorId: string, requestId: string | null) {
    return this.prisma.$transaction(async (transaction) => {
      const capacityScope = await transaction.sessionSlot.findUnique({
        where: { id: slotId },
        select: {
          room: { select: { id: true, operationalGroupKey: true } },
        },
      });
      if (!capacityScope)
        throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
      await lockCapacityScope(transaction, capacityScope.room);
      await lockSessionSlot(transaction, slotId);
      const slot = await transaction.sessionSlot.findUnique({
        where: { id: slotId },
        include: { _count: { select: { bookings: true } } },
      });
      if (!slot)
        throw new NotFoundException({ code: "SLOT_NOT_FOUND", message: "Slot not found." });
      if (slot._count.bookings > 0) throw this.slotHistoryConflict();
      await this.assertNoActiveBookingOverlap(transaction, capacityScope.room, [slot], [slot.id]);
      await transaction.sessionSlot.delete({ where: { id: slot.id } });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "schedule.slot-delete",
          targetType: "SessionSlot",
          targetId: slot.id,
          changeSummary: { startsAt: slot.startsAt.toISOString() },
          requestId,
        },
      });
      return { deleted: 1 };
    });
  }

  async clearRoom(roomId: string, date: string | null, actorId: string, requestId: string | null) {
    const range = date ? this.dayRange(date) : null;
    const where = {
      roomId,
      ...(range ? { startsAt: { gte: range.startsAt, lt: range.endsAt } } : {}),
    };
    return this.prisma.$transaction(async (transaction) => {
      const room = await transaction.room.findUnique({
        where: { id: roomId },
        select: { id: true, operationalGroupKey: true },
      });
      if (!room)
        throw new NotFoundException({ code: "ROOM_NOT_FOUND", message: "Room not found." });
      await lockCapacityScope(transaction, room);
      const candidates = await transaction.sessionSlot.findMany({
        where,
        select: { id: true, startsAt: true, endsAt: true },
      });
      const withHistory = await transaction.sessionSlot.count({
        where: { ...where, bookings: { some: {} } },
      });
      if (withHistory > 0) throw this.slotHistoryConflict();
      await this.assertNoActiveBookingOverlap(
        transaction,
        room,
        candidates,
        candidates.map(({ id }) => id)
      );
      const deleted = await transaction.sessionSlot.deleteMany({ where });
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: date ? "schedule.day-clear" : "schedule.room-clear",
          targetType: "Room",
          targetId: roomId,
          changeSummary: { date, deleted: deleted.count },
          requestId,
        },
      });
      return { deleted: deleted.count };
    });
  }

  private dayRange(date: string): { startsAt: Date; endsAt: Date } {
    assertValidDateRange(date, date);
    return {
      startsAt: fromZonedTime(`${date}T00:00:00`, BOOKING_TIMEZONE),
      endsAt: fromZonedTime(`${nextDate(date)}T00:00:00`, BOOKING_TIMEZONE),
    };
  }

  private slotHistoryConflict(): ConflictException {
    return new ConflictException({
      code: "SLOT_HAS_BOOKING_HISTORY",
      message: "A slot with booking history cannot be deleted.",
    });
  }

  private slotOwnershipConflict(): ConflictException {
    return new ConflictException({
      code: "SLOT_OWNED_BY_BOOKING",
      message: "A reserved or blocked slot cannot be toggled manually.",
    });
  }

  private async assertNoActiveBookingOverlap(
    transaction: Prisma.TransactionClient,
    room: CapacityScopeRoom,
    intervals: readonly SlotInterval[],
    candidateSlotIds: readonly string[] = []
  ): Promise<void> {
    if (await overlapsActiveBooking(transaction, room, intervals, candidateSlotIds)) {
      throw new ConflictException({
        code: "SLOT_OVERLAPS_ACTIVE_BOOKING",
        message: "The schedule change overlaps capacity held by an active booking.",
      });
    }
  }
}
