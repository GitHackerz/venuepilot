import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { BookingStatus, LocaleCode, SlotStatus } from "@prisma/client";
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { BookingsService } from "../src/modules/bookings/bookings.service";
import { OutboxProcessorService } from "../src/modules/notifications/outbox-processor.service";
import { ScheduleService } from "../src/modules/schedule/schedule.service";

const TIMEZONE = "Africa/Tunis";

describe("reservation parity", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bookings: BookingsService;
  let outbox: OutboxProcessorService;
  let schedule: ScheduleService;
  let staffId: string;
  const bookingIds = new Set<string>();
  const customerIds = new Set<string>();
  const slotIds = new Set<string>();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix("v1");
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })
    );
    await app.init();
    prisma = app.get(PrismaService);
    bookings = app.get(BookingsService);
    outbox = app.get(OutboxProcessorService);
    schedule = app.get(ScheduleService);
    const staff = await prisma.staffUser.create({
      data: {
        fullName: "Reservation Parity Test",
        email: `parity-${randomUUID()}@example.test`,
        passwordHash: "not-used-by-integration-tests",
      },
    });
    staffId = staff.id;
  });

  afterAll(async () => {
    const trackedBookings = [...bookingIds];
    if (trackedBookings.length) {
      await prisma.notification.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: trackedBookings } } });
      await prisma.bookingEvent.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.priceSnapshot.deleteMany({ where: { bookingId: { in: trackedBookings } } });
      await prisma.auditEvent.deleteMany({ where: { targetId: { in: trackedBookings } } });
      await prisma.booking.deleteMany({ where: { id: { in: trackedBookings } } });
    }
    if (slotIds.size) await prisma.sessionSlot.deleteMany({ where: { id: { in: [...slotIds] } } });
    if (customerIds.size)
      await prisma.customer.deleteMany({ where: { id: { in: [...customerIds] } } });
    if (staffId) {
      await prisma.auditEvent.deleteMany({ where: { actorId: staffId } });
      await prisma.staffUser.delete({ where: { id: staffId } });
    }
    await app?.close();
  });

  function futureStart(dayOffset: number, time: string): Date {
    const date = formatInTimeZone(addDays(new Date(), dayOffset), TIMEZONE, "yyyy-MM-dd");
    return fromZonedTime(`${date}T${time}:00`, TIMEZONE);
  }

  async function createSlot(
    roomId: string,
    startsAt: Date,
    status: SlotStatus = SlotStatus.OPEN,
    durationMinutes = 90
  ) {
    const slot = await prisma.sessionSlot.create({
      data: {
        roomId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + durationMinutes * 60_000),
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

  async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
    try {
      await promise;
      throw new Error(`Expected ${code}`);
    } catch (error) {
      if (error instanceof Error && error.message === `Expected ${code}`) throw error;
      const response = (error as { getResponse?: () => unknown }).getResponse?.();
      expect(response).toMatchObject({ code });
    }
  }

  function contact(seed: string) {
    return {
      fullName: "Parity Guest",
      email: `${seed}-${randomUUID()}@example.test`,
      phone: `+216${Math.floor(20_000_000 + Math.random() * 70_000_000)}`,
    };
  }

  it("enforces one active booking per normalized customer and Tunisia business day", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "saw-chapter-1" } });
    const sameDay = ["15:00", "17:00", "19:00", "21:00"];
    const slots = await Promise.all(
      sameDay.map((time) => createSlot(room.id, futureStart(31, time)))
    );
    const [firstSlot, secondSlot, thirdSlot, fourthSlot] = slots;
    if (!firstSlot || !secondSlot || !thirdSlot || !fourthSlot) {
      throw new Error("daily_limit_fixture_incomplete");
    }
    const nextDay = await createSlot(room.id, futureStart(32, "15:00"));
    const suffix = randomUUID().replace(/\D/g, "").slice(0, 7).padEnd(7, "4");
    const firstContact = {
      fullName: "Daily Limit Guest",
      email: `Daily-${randomUUID()}@Example.Test`,
      phone: `+216 2${suffix}`,
    };
    const sameIdentity = {
      ...firstContact,
      email: `  ${firstContact.email.toLowerCase()}  `,
      phone: `00216 2${suffix}`,
    };
    const first = await bookings.create(
      { slotId: firstSlot.id, partySize: 4, locale: LocaleCode.fr, contact: firstContact },
      `parity:${randomUUID()}`
    );
    const firstBooking = await track(first.booking.reference);

    await expectCode(
      bookings.create(
        { slotId: secondSlot.id, partySize: 4, locale: LocaleCode.fr, contact: sameIdentity },
        `parity:${randomUUID()}`
      ),
      "CUSTOMER_DAILY_LIMIT"
    );

    const next = await bookings.create(
      { slotId: nextDay.id, partySize: 4, locale: LocaleCode.fr, contact: sameIdentity },
      `parity:${randomUUID()}`
    );
    await track(next.booking.reference);

    await bookings.transition(
      first.booking.reference,
      { status: BookingStatus.DECLINED, version: firstBooking.version },
      staffId,
      null
    );
    const afterDecline = await bookings.create(
      { slotId: secondSlot.id, partySize: 4, locale: LocaleCode.fr, contact: sameIdentity },
      `parity:${randomUUID()}`
    );
    const afterDeclineBooking = await track(afterDecline.booking.reference);
    await bookings.transition(
      afterDecline.booking.reference,
      { status: BookingStatus.ARCHIVED, version: afterDeclineBooking.version },
      staffId,
      null
    );

    const afterArchive = await bookings.create(
      { slotId: thirdSlot.id, partySize: 4, locale: LocaleCode.en, contact: sameIdentity },
      `parity:${randomUUID()}`
    );
    await track(afterArchive.booking.reference);

    const differentPhone = await bookings.create(
      {
        slotId: fourthSlot.id,
        partySize: 4,
        locale: LocaleCode.fr,
        contact: { ...sameIdentity, phone: "+216 55 000 001" },
      },
      `parity:${randomUUID()}`
    );
    await track(differentPhone.booking.reference);
  });

  it("allows exactly one of 100 simultaneous claims for one slot", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "pirates-des-caraibes" } });
    const slot = await createSlot(room.id, futureStart(35, "18:00"));
    const settled = await Promise.allSettled(
      Array.from({ length: 100 }, (_, index) =>
        bookings.create(
          {
            slotId: slot.id,
            partySize: 4,
            locale: LocaleCode.fr,
            contact: contact(`slot-race-${index}`),
          },
          `race:${randomUUID()}`
        )
      )
    );
    const accepted = settled.filter((item) => item.status === "fulfilled");
    const rejected = settled.filter((item) => item.status === "rejected");
    expect(accepted).toHaveLength(1);
    expect(rejected).toHaveLength(99);
    const winner = accepted[0];
    if (winner?.status === "fulfilled") await track(winner.value.booking.reference);
    expect(await prisma.booking.count({ where: { slotId: slot.id } })).toBe(1);
    expect((await prisma.sessionSlot.findUniqueOrThrow({ where: { id: slot.id } })).status).toBe(
      SlotStatus.RESERVED
    );
  }, 30_000);

  it("enforces the daily limit under concurrent requests for different slots", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "mafia" } });
    const base = futureStart(38, "06:00");
    const slots = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        createSlot(room.id, new Date(base.getTime() + index * 2 * 60 * 60_000))
      )
    );
    const sharedContact = contact("daily-race");
    const settled = await Promise.allSettled(
      slots.map((slot) =>
        bookings.create(
          { slotId: slot.id, partySize: 4, locale: LocaleCode.fr, contact: sharedContact },
          `daily-race:${randomUUID()}`
        )
      )
    );
    const accepted = settled.filter((item) => item.status === "fulfilled");
    expect(accepted).toHaveLength(1);
    const winner = accepted[0];
    if (winner?.status === "fulfilled") await track(winner.value.booking.reference);
    const states = await prisma.sessionSlot.groupBy({
      by: ["status"],
      where: { id: { in: slots.map(({ id }) => id) } },
      _count: true,
    });
    expect(states.find(({ status }) => status === SlotStatus.RESERVED)?._count).toBe(1);
    expect(states.find(({ status }) => status === SlotStatus.OPEN)?._count).toBe(7);
  }, 30_000);

  it("blocks partial-overlap sibling chapters and releases or restores them on transitions", async () => {
    const [chapterOne, chapterTwo] = await Promise.all([
      prisma.room.findFirstOrThrow({ where: { slug: "saw-chapter-1" } }),
      prisma.room.findFirstOrThrow({ where: { slug: "saw-chapter-2" } }),
    ]);
    expect(chapterOne.operationalGroupKey).toBe(chapterTwo.operationalGroupKey);
    const selected = await createSlot(chapterOne.id, futureStart(41, "18:00"));
    const overlapping = await createSlot(chapterTwo.id, futureStart(41, "18:30"));
    const nonOverlapping = await createSlot(chapterTwo.id, futureStart(41, "20:00"));
    const created = await bookings.create(
      {
        slotId: selected.id,
        partySize: 4,
        locale: LocaleCode.fr,
        contact: contact("siblings"),
      },
      `siblings:${randomUUID()}`
    );
    let booking = await track(created.booking.reference);
    let overlap = await prisma.sessionSlot.findUniqueOrThrow({ where: { id: overlapping.id } });
    expect(overlap).toMatchObject({
      status: SlotStatus.BLOCKED,
      blockedByBookingId: booking.id,
      blockReason: "SIBLING_OVERLAP",
    });
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: nonOverlapping.id } })).status
    ).toBe(SlotStatus.OPEN);

    await bookings.transition(
      created.booking.reference,
      { status: BookingStatus.CONFIRMED, version: booking.version },
      staffId,
      "test-confirm"
    );
    booking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    overlap = await prisma.sessionSlot.findUniqueOrThrow({ where: { id: overlapping.id } });
    expect(overlap.blockedByBookingId).toBe(booking.id);

    const eventsBeforeRetry = await prisma.bookingEvent.count({ where: { bookingId: booking.id } });
    await bookings.transition(
      created.booking.reference,
      { status: BookingStatus.CONFIRMED, version: 1 },
      staffId,
      "repeated-command"
    );
    expect(await prisma.bookingEvent.count({ where: { bookingId: booking.id } })).toBe(
      eventsBeforeRetry
    );

    await bookings.transition(
      created.booking.reference,
      { status: BookingStatus.DECLINED, version: booking.version },
      staffId,
      "test-decline"
    );
    booking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: selected.id } })).status
    ).toBe(SlotStatus.OPEN);
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: overlapping.id } })).status
    ).toBe(SlotStatus.OPEN);

    await bookings.transition(
      created.booking.reference,
      { status: BookingStatus.CONFIRMED, version: booking.version },
      staffId,
      "test-reapprove"
    );
    booking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: overlapping.id } })).status
    ).toBe(SlotStatus.BLOCKED);

    await bookings.transition(
      created.booking.reference,
      { status: BookingStatus.ARCHIVED, version: booking.version },
      staffId,
      "test-archive"
    );
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: selected.id } })).status
    ).toBe(SlotStatus.OPEN);
    expect(
      (await prisma.sessionSlot.findUniqueOrThrow({ where: { id: overlapping.id } })).status
    ).toBe(SlotStatus.OPEN);
  });

  it("rejects non-open and past slots and enforces exact room capacity", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "le-cannibal" } });
    for (const [index, status] of [
      SlotStatus.RESERVED,
      SlotStatus.BLOCKED,
      SlotStatus.UNAVAILABLE,
    ].entries()) {
      const slot = await createSlot(room.id, futureStart(44, `${14 + index * 2}:00`), status);
      await expectCode(
        bookings.create(
          {
            slotId: slot.id,
            partySize: room.minPlayers,
            locale: LocaleCode.fr,
            contact: contact(`state-${status}`),
          },
          `state:${randomUUID()}`
        ),
        "SLOT_UNAVAILABLE"
      );
    }
    const past = await createSlot(room.id, new Date(Date.now() - 4 * 60 * 60_000), SlotStatus.OPEN);
    await expectCode(
      bookings.create(
        {
          slotId: past.id,
          partySize: room.minPlayers,
          locale: LocaleCode.fr,
          contact: contact("past"),
        },
        `past:${randomUUID()}`
      ),
      "SLOT_UNAVAILABLE"
    );

    const sizes = [room.minPlayers - 1, room.minPlayers, room.maxPlayers, room.maxPlayers + 1];
    for (const [index, partySize] of sizes.entries()) {
      const slot = await createSlot(room.id, futureStart(46 + index, "18:00"));
      const attempt = bookings.create(
        {
          slotId: slot.id,
          partySize,
          locale: LocaleCode.fr,
          contact: contact(`capacity-${index}`),
        },
        `capacity:${randomUUID()}`
      );
      if (partySize < room.minPlayers || partySize > room.maxPlayers) {
        await expectCode(attempt, "INVALID_PARTY_SIZE");
      } else {
        const accepted = await attempt;
        await track(accepted.booking.reference);
      }
    }
  });

  it("keeps the price snapshot immutable when the live tier changes", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "guantanamo" } });
    const slot = await createSlot(room.id, futureStart(52, "18:00"));
    const created = await bookings.create(
      { slotId: slot.id, partySize: 4, locale: LocaleCode.fr, contact: contact("price") },
      `price:${randomUUID()}`
    );
    const booking = await track(created.booking.reference);
    const snapshotBefore = await prisma.priceSnapshot.findUniqueOrThrow({
      where: { bookingId: booking.id },
    });
    if (!snapshotBefore.priceRuleId) throw new Error("price_rule_fixture_missing");
    const rule = await prisma.priceRule.findUniqueOrThrow({
      where: { id: snapshotBefore.priceRuleId },
    });
    try {
      await prisma.priceRule.update({
        where: { id: rule.id },
        data: { unitAmount: rule.unitAmount + 1_000 },
      });
      const snapshotAfter = await prisma.priceSnapshot.findUniqueOrThrow({
        where: { bookingId: booking.id },
      });
      expect(snapshotAfter.unitAmount).toBe(snapshotBefore.unitAmount);
      expect(snapshotAfter.totalAmount).toBe(snapshotBefore.totalAmount);
    } finally {
      await prisma.priceRule.update({
        where: { id: rule.id },
        data: { unitAmount: rule.unitAmount },
      });
    }
  });

  it("generates schedules idempotently and keeps manual staff bookings under the same rules", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "pirates-des-caraibes" } });
    const date = formatInTimeZone(addDays(new Date(), 60), TIMEZONE, "yyyy-MM-dd");
    const input = { roomId: room.id, from: date, to: date, startTime: "18:00", endTime: "22:00" };
    const first = await schedule.generate(input, staffId, "schedule-test");
    const repeated = await schedule.generate(input, staffId, "schedule-test-repeat");
    expect(first).toMatchObject({ requested: 2, created: 2, existing: 0, slotDurationMinutes: 90 });
    expect(repeated).toMatchObject({ requested: 2, created: 0, existing: 2 });

    const startsAt = fromZonedTime(`${date}T00:00:00`, TIMEZONE);
    const endsAt = fromZonedTime(
      `${formatInTimeZone(addDays(startsAt, 1), TIMEZONE, "yyyy-MM-dd")}T00:00:00`,
      TIMEZONE
    );
    const generated = await prisma.sessionSlot.findMany({
      where: { roomId: room.id, startsAt: { gte: startsAt, lt: endsAt } },
      orderBy: { startsAt: "asc" },
    });
    for (const slot of generated) slotIds.add(slot.id);
    expect(generated).toHaveLength(2);
    const generatedSlot = generated[0];
    if (!generatedSlot) throw new Error("generated_schedule_fixture_incomplete");

    expect((await schedule.setDayAvailability(room.id, date, false, staffId, null)).modified).toBe(
      2
    );
    expect(
      await prisma.sessionSlot.count({
        where: { id: { in: generated.map(({ id }) => id) }, status: SlotStatus.UNAVAILABLE },
      })
    ).toBe(2);
    expect((await schedule.setDayAvailability(room.id, date, true, staffId, null)).modified).toBe(
      2
    );

    const editableSlot = generated[1];
    if (!editableSlot) throw new Error("editable_schedule_fixture_incomplete");
    const edited = await schedule.updateSlotTime(
      editableSlot.id,
      { date, startTime: "20:00", endTime: "21:30" },
      staffId,
      "schedule-edit-test"
    );
    expect(formatInTimeZone(edited.startsAt, TIMEZONE, "HH:mm")).toBe("20:00");
    expect(formatInTimeZone(edited.endsAt, TIMEZONE, "HH:mm")).toBe("21:30");

    const manual = await bookings.create(
      {
        slotId: generatedSlot.id,
        partySize: 4,
        locale: LocaleCode.fr,
        contact: contact("manual-staff"),
      },
      `staff:${randomUUID()}`,
      { sourceChannel: "STAFF", actorId: staffId, requestId: "manual-staff-test" }
    );
    const manualBooking = await track(manual.booking.reference);
    expect(manualBooking.sourceChannel).toBe("STAFF");
    expect(
      await prisma.auditEvent.count({
        where: { targetId: manualBooking.id, action: "booking.create", actorId: staffId },
      })
    ).toBe(1);
    await expectCode(
      schedule.updateSlotTime(
        generatedSlot.id,
        { date, startTime: "17:30", endTime: "19:00" },
        staffId,
        null
      ),
      "SLOT_HAS_BOOKING_HISTORY"
    );
    await expectCode(schedule.clearRoom(room.id, date, staffId, null), "SLOT_HAS_BOOKING_HISTORY");
  });

  it("processes booking notifications from the outbox idempotently", async () => {
    const room = await prisma.room.findFirstOrThrow({ where: { slug: "mafia" } });
    const slot = await createSlot(room.id, futureStart(55, "18:00"));
    const created = await bookings.create(
      { slotId: slot.id, partySize: 4, locale: LocaleCode.en, contact: contact("outbox") },
      `outbox:${randomUUID()}`
    );
    const booking = await track(created.booking.reference);
    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { aggregateId: booking.id, type: "booking.requested" },
    });
    await outbox.processBatch(100);
    expect(
      (await prisma.outboxEvent.findUniqueOrThrow({ where: { id: event.id } })).processedAt
    ).not.toBeNull();
    const firstCount = await prisma.notification.count({ where: { outboxEventId: event.id } });
    expect(firstCount).toBe(3);
    expect(
      await prisma.notification.count({
        where: { outboxEventId: event.id, status: "SENT" },
      })
    ).toBe(3);
    await outbox.processBatch(100);
    expect(await prisma.notification.count({ where: { outboxEventId: event.id } })).toBe(
      firstCount
    );

    const failureSlot = await createSlot(room.id, futureStart(56, "18:00"));
    const failureCreated = await bookings.create(
      {
        slotId: failureSlot.id,
        partySize: 4,
        locale: LocaleCode.fr,
        contact: contact("outbox-failure"),
      },
      `outbox-failure:${randomUUID()}`
    );
    const failureBooking = await track(failureCreated.booking.reference);
    const failureEvent = await prisma.outboxEvent.findFirstOrThrow({
      where: { aggregateId: failureBooking.id, type: "booking.requested" },
    });
    const failingWorker = new OutboxProcessorService(prisma, new ConfigService(), {
      deliver: async () => {
        throw new Error("test-provider-down");
      },
    });
    const failureResult = await failingWorker.processBatch(100);
    expect(failureResult.failed).toBe(1);
    expect(await prisma.booking.count({ where: { id: failureBooking.id } })).toBe(1);
    expect(
      await prisma.outboxEvent.findUniqueOrThrow({ where: { id: failureEvent.id } })
    ).toMatchObject({ processedAt: null, lastErrorCode: "DELIVERY_FAILED" });
    expect(
      await prisma.notification.count({
        where: { outboxEventId: failureEvent.id, status: "FAILED" },
      })
    ).toBe(1);
  });
});
