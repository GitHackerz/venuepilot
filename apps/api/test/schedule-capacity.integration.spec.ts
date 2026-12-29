import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { BookingStatus, LocaleCode, SlotStatus } from "@prisma/client";
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { BookingsService } from "../src/modules/bookings/bookings.service";
import { PricingService } from "../src/modules/pricing/pricing.service";
import { ScheduleService } from "../src/modules/schedule/schedule.service";

const TIMEZONE = "Africa/Tunis";

describe.sequential("schedule capacity invariants", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bookings: BookingsService;
  let pricing: PricingService;
  let schedule: ScheduleService;
  let staffId = "";
  const bookingIds = new Set<string>();
  const customerIds = new Set<string>();
  const slotIds = new Set<string>();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    bookings = app.get(BookingsService);
    pricing = app.get(PricingService);
    schedule = app.get(ScheduleService);
    staffId = (
      await prisma.staffUser.create({
        data: {
          fullName: "Schedule Capacity Test",
          email: `schedule-capacity-${randomUUID()}@example.test`,
          passwordHash: "not-used-by-integration-tests",
        },
      })
    ).id;
  });

  afterAll(async () => {
    const trackedBookings = [...bookingIds];
    if (trackedBookings.length) {
      await prisma.notification.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: trackedBookings } } });
      await prisma.bookingEvent.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.priceSnapshot.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.booking.deleteMany({ where: { id: { in: trackedBookings } } });
    }
    await prisma.auditEvent.deleteMany({ where: { actorId: staffId } });
    if (slotIds.size) await prisma.sessionSlot.deleteMany({ where: { id: { in: [...slotIds] } } });
    if (customerIds.size) {
      await prisma.customer.deleteMany({ where: { id: { in: [...customerIds] } } });
    }
    if (staffId) await prisma.staffUser.delete({ where: { id: staffId } });
    await app?.close();
  });

  it("serializes a single-slot toggle behind a booking and preserves RESERVED", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "pirates-des-caraibes" } });
    const slot = await createSlot(room.id, futureStart(70, "18:00"));
    const quoteReached = deferred<void>();
    const releaseQuote = deferred<void>();
    const originalQuote = pricing.quoteWithTransaction.bind(pricing);
    const quoteSpy = vi
      .spyOn(pricing, "quoteWithTransaction")
      .mockImplementation(async (transaction, partySize, onDate) => {
        quoteReached.resolve();
        await releaseQuote.promise;
        return originalQuote(transaction, partySize, onDate);
      });

    try {
      const bookingAttempt = bookings.create(
        {
          slotId: slot.id,
          partySize: 4,
          locale: LocaleCode.fr,
          contact: contact("toggle-race"),
        },
        `toggle-race:${randomUUID()}`
      );
      await quoteReached.promise;
      const toggleAttempt = schedule.setSlotAvailability(slot.id, false, staffId, "toggle-race");

      // Give the competing transaction time to reach the lock held by booking creation.
      await new Promise((resolve) => setTimeout(resolve, 100));
      releaseQuote.resolve();
      const [bookingResult, toggleResult] = await Promise.allSettled([
        bookingAttempt,
        toggleAttempt,
      ]);

      expect(bookingResult.status).toBe("fulfilled");
      expect(toggleResult.status).toBe("rejected");
      if (bookingResult.status !== "fulfilled") throw bookingResult.reason;
      if (toggleResult.status !== "rejected") throw new Error("toggle_race_fixture_incomplete");
      await track(bookingResult.value.booking.reference);
      expectErrorCode(toggleResult.reason, "SLOT_OWNED_BY_BOOKING");
      expect(await prisma.sessionSlot.findUniqueOrThrow({ where: { id: slot.id } })).toMatchObject({
        status: SlotStatus.RESERVED,
      });
      expect(
        await prisma.booking.count({
          where: { slotId: slot.id, status: { in: [BookingStatus.PENDING] } },
        })
      ).toBe(1);
    } finally {
      releaseQuote.resolve();
      quoteSpy.mockRestore();
    }
  }, 15_000);

  it("rejects enable, delete, edit, clear, and generation around an active group booking", async () => {
    const [chapterOne, chapterTwo] = await Promise.all([
      prisma.room.findFirstOrThrow({ where: { slug: "saw-chapter-1" } }),
      prisma.room.findFirstOrThrow({ where: { slug: "saw-chapter-2" } }),
    ]);
    expect(chapterOne.operationalGroupKey).toBe(chapterTwo.operationalGroupKey);
    const date = formatInTimeZone(addDays(new Date(), 74), TIMEZONE, "yyyy-MM-dd");
    const selected = await createSlot(chapterOne.id, localTime(date, "18:00"));
    const unavailableOverlap = await createSlot(
      chapterTwo.id,
      localTime(date, "18:15"),
      SlotStatus.UNAVAILABLE
    );
    const blockedSibling = await createSlot(chapterTwo.id, localTime(date, "18:30"));
    const sameRoomOverlap = await createSlot(chapterOne.id, localTime(date, "18:45"));
    const editable = await createSlot(
      chapterTwo.id,
      localTime(date, "21:30"),
      SlotStatus.UNAVAILABLE
    );
    const created = await bookings.create(
      {
        slotId: selected.id,
        partySize: 4,
        locale: LocaleCode.fr,
        contact: contact("schedule-guard"),
      },
      `schedule-guard:${randomUUID()}`
    );
    const booking = await track(created.booking.reference);

    expect(
      await prisma.sessionSlot.findUniqueOrThrow({ where: { id: blockedSibling.id } })
    ).toMatchObject({
      status: SlotStatus.BLOCKED,
      blockedByBookingId: booking.id,
      blockReason: "SIBLING_OVERLAP",
    });
    expect(
      await prisma.sessionSlot.findUniqueOrThrow({ where: { id: sameRoomOverlap.id } })
    ).toMatchObject({
      status: SlotStatus.BLOCKED,
      blockedByBookingId: booking.id,
      blockReason: "SIBLING_OVERLAP",
    });
    await expectCode(
      schedule.setSlotAvailability(unavailableOverlap.id, true, staffId, "single-enable"),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    await expectCode(
      schedule.setDayAvailability(chapterTwo.id, date, true, staffId, "day-enable"),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    expect(
      await prisma.sessionSlot.findUniqueOrThrow({ where: { id: unavailableOverlap.id } })
    ).toMatchObject({ status: SlotStatus.UNAVAILABLE });
    expect(
      await prisma.sessionSlot.findUniqueOrThrow({ where: { id: editable.id } })
    ).toMatchObject({ status: SlotStatus.UNAVAILABLE });

    await expectCode(
      schedule.deleteSlot(blockedSibling.id, staffId, "delete-owned-sibling"),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    await expectCode(
      schedule.deleteSlot(unavailableOverlap.id, staffId, "delete-group-overlap"),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    await expectCode(
      schedule.updateSlotTime(
        editable.id,
        { date, startTime: "18:45", endTime: "20:15" },
        staffId,
        "edit-overlap"
      ),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    expect(
      await prisma.sessionSlot.findUniqueOrThrow({ where: { id: editable.id } })
    ).toMatchObject({ startsAt: localTime(date, "21:30") });

    await expectCode(
      schedule.generate(
        { roomId: chapterTwo.id, from: date, to: date, startTime: "18:45", endTime: "20:15" },
        staffId,
        "generate-overlap"
      ),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    expect(
      await prisma.sessionSlot.count({
        where: { roomId: chapterTwo.id, startsAt: localTime(date, "18:45") },
      })
    ).toBe(0);

    await expectCode(
      schedule.clearRoom(chapterTwo.id, date, staffId, "clear-overlap"),
      "SLOT_OVERLAPS_ACTIVE_BOOKING"
    );
    expect(
      await prisma.sessionSlot.count({
        where: { id: { in: [unavailableOverlap.id, blockedSibling.id, editable.id] } },
      })
    ).toBe(3);
  });

  function futureStart(dayOffset: number, time: string): Date {
    return localTime(
      formatInTimeZone(addDays(new Date(), dayOffset), TIMEZONE, "yyyy-MM-dd"),
      time
    );
  }

  function localTime(date: string, time: string): Date {
    return fromZonedTime(`${date}T${time}:00`, TIMEZONE);
  }

  async function createSlot(roomId: string, startsAt: Date, status: SlotStatus = SlotStatus.OPEN) {
    const slot = await prisma.sessionSlot.create({
      data: {
        roomId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 90 * 60_000),
        status,
      },
    });
    slotIds.add(slot.id);
    return slot;
  }

  async function track(reference: string) {
    const booking = await prisma.booking.findUniqueOrThrow({
      where: { publicReference: reference },
    });
    bookingIds.add(booking.id);
    customerIds.add(booking.customerId);
    return booking;
  }
});

function contact(seed: string) {
  return {
    fullName: "Schedule Capacity Guest",
    email: `${seed}-${randomUUID()}@example.test`,
    phone: `+216${Math.floor(20_000_000 + Math.random() * 70_000_000)}`,
  };
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  try {
    await promise;
    throw new Error(`Expected ${code}`);
  } catch (error) {
    if (error instanceof Error && error.message === `Expected ${code}`) throw error;
    expectErrorCode(error, code);
  }
}

function expectErrorCode(error: unknown, code: string): void {
  const response = (error as { getResponse?: () => unknown }).getResponse?.();
  expect(response).toMatchObject({ code });
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}
