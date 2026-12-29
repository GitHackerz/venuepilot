import { createHash, createHmac, randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { LocaleCode, SlotStatus } from "@prisma/client";
import cookieParser from "cookie-parser";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { BookingTokenService } from "../src/modules/bookings/booking-token.service";
import { BookingsService } from "../src/modules/bookings/bookings.service";
import { PricingService } from "../src/modules/pricing/pricing.service";

describe("platform integration", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdBookingIds: string[] = [];
  const createdCustomerIds: string[] = [];
  const createdSlotIds: string[] = [];
  const createdLeadIds: string[] = [];
  const createdStaffUserIds: string[] = [];

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix("v1");
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (!prisma) {
      await app?.close();
      return;
    }
    if (createdBookingIds.length) {
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: createdBookingIds } } });
      await prisma.bookingEvent.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.priceSnapshot.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdCustomerIds.length)
      await prisma.customer.deleteMany({ where: { id: { in: createdCustomerIds } } });
    if (createdSlotIds.length)
      await prisma.sessionSlot.deleteMany({ where: { id: { in: createdSlotIds } } });
    if (createdLeadIds.length) {
      await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: createdLeadIds } } });
      await prisma.teamBuildingLead.deleteMany({ where: { id: { in: createdLeadIds } } });
    }
    if (createdStaffUserIds.length) {
      await prisma.staffUser.deleteMany({ where: { id: { in: createdStaffUserIds } } });
    }
    await app?.close();
  });

  it("serves the API catalogue", async () => {
    const response = await request(app.getHttpServer())
      .get("/v1/public/rooms?locale=fr")
      .expect(200);
    expect(response.body).toHaveLength(6);
    expect(response.body[0]).not.toHaveProperty("sourceId");
    expect(response.headers["cache-control"]).not.toBe(
      "private, no-store, max-age=0, must-revalidate"
    );
    const missingMedia = await request(app.getHttpServer())
      .get(`/v1/public/media/${randomUUID()}.png`)
      .expect(404);
    expect(missingMedia.headers["cache-control"]).not.toBe(
      "private, no-store, max-age=0, must-revalidate"
    );
  });

  it("rejects unauthenticated staff booking and schedule commands", async () => {
    const headers = {
      Origin: "http://localhost:3000",
      "X-Requested-With": "XMLHttpRequest",
    };
    const bookingResponse = await request(app.getHttpServer())
      .post("/v1/staff/bookings")
      .set(headers)
      .set("Idempotency-Key", `test:${randomUUID()}`)
      .send({})
      .expect(401);
    expect(bookingResponse.body).toMatchObject({ code: "AUTH_REQUIRED" });
    expect(bookingResponse.headers).toMatchObject({
      "cache-control": "private, no-store, max-age=0, must-revalidate",
      pragma: "no-cache",
      expires: "0",
      "surrogate-control": "no-store",
    });

    const scheduleResponse = await request(app.getHttpServer())
      .post("/v1/staff/schedule/slots/generate")
      .set(headers)
      .send({})
      .expect(401);
    expect(scheduleResponse.body).toMatchObject({ code: "AUTH_REQUIRED" });
  });

  it("keeps Today redacted for Game Master and rejects booking PII access", async () => {
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "game_master" } });
    const token = `test-${randomUUID()}`;
    const user = await prisma.staffUser.create({
      data: {
        fullName: "Game Master Test",
        email: `gm-${randomUUID()}@example.com`,
        passwordHash: "not-used-by-session-test",
        roles: { create: { roleId: role.id } },
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 60_000),
            lastSeenAt: new Date(),
          },
        },
      },
    });
    createdStaffUserIds.push(user.id);
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Tunis",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const response = await request(app.getHttpServer())
      .get(`/v1/staff/dashboard/today?date=${today}`)
      .set("Cookie", `venuepilot_session=${token}`)
      .expect(200);
    expect(response.headers["cache-control"]).toBe("private, no-store, max-age=0, must-revalidate");
    expect(response.headers.vary).toContain("Cookie");
    expect(response.body).toMatchObject({ date: today, timezone: "Africa/Tunis" });
    expect(JSON.stringify(response.body)).not.toMatch(/"(?:email|phone|contact|customer)"/);
    const denied = await request(app.getHttpServer())
      .get("/v1/staff/bookings")
      .set("Cookie", `venuepilot_session=${token}`)
      .expect(403);
    expect(denied.headers["cache-control"]).toBe("private, no-store, max-age=0, must-revalidate");
    expect(denied.body).toMatchObject({ code: "PERMISSION_DENIED" });
  });

  it("deactivates active push subscriptions when password recovery completes", async () => {
    const tokenId = randomUUID();
    const secret = app.get(ConfigService).getOrThrow<string>("AUTH_TOKEN_SECRET");
    const token = createHmac("sha256", secret)
      .update(`password-reset:${tokenId}:v1`)
      .digest("base64url");
    const sessionToken = `test-${randomUUID()}`;
    const user = await prisma.staffUser.create({
      data: {
        fullName: "Recovery Test",
        email: `recovery-${randomUUID()}@example.com`,
        passwordHash: "replaced-by-recovery",
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(sessionToken).digest("hex"),
            expiresAt: new Date(Date.now() + 60_000),
            lastSeenAt: new Date(),
          },
        },
        resetTokens: {
          create: {
            id: tokenId,
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 60_000),
          },
        },
        pushSubscriptions: {
          create: {
            endpoint: `https://push.example.test/${randomUUID()}`,
            endpointHash: randomUUID(),
            p256dh: "test-public-key",
            auth: "test-auth",
          },
        },
      },
      include: { pushSubscriptions: true, sessions: true },
    });
    createdStaffUserIds.push(user.id);

    const response = await request(app.getHttpServer())
      .post("/v1/staff/auth/password-reset/complete")
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "XMLHttpRequest")
      .send({ tokenId, token, newPassword: "Recovered-Password-123!" })
      .expect(201);

    expect(response.headers["cache-control"]).toBe("private, no-store, max-age=0, must-revalidate");
    const subscription = user.pushSubscriptions[0];
    const session = user.sessions[0];
    expect(subscription).toBeDefined();
    expect(session).toBeDefined();
    if (!subscription || !session) throw new Error("Recovery security fixtures were not created.");
    expect(
      await prisma.staffPushSubscription.findUniqueOrThrow({
        where: { id: subscription.id },
      })
    ).toMatchObject({ active: false });
    expect(
      await prisma.staffSession.findUniqueOrThrow({ where: { id: session.id } })
    ).toMatchObject({ revokedAt: expect.any(Date) });
    expect(
      await prisma.passwordResetToken.findUniqueOrThrow({ where: { id: tokenId } })
    ).toMatchObject({ usedAt: expect.any(Date) });
  });

  it("serves each protected operations read model to an owner", async () => {
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "owner" } });
    const token = `test-${randomUUID()}`;
    const user = await prisma.staffUser.create({
      data: {
        fullName: "Owner Test",
        email: `owner-${randomUUID()}@example.com`,
        passwordHash: "not-used-by-session-test",
        roles: { create: { roleId: role.id } },
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 60_000),
            lastSeenAt: new Date(),
          },
        },
      },
    });
    createdStaffUserIds.push(user.id);
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Tunis",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const paths = [
      `/v1/staff/schedule?date=${today}`,
      "/v1/staff/rooms",
      "/v1/staff/customers",
      "/v1/staff/team-building",
      "/v1/staff/pricing",
      "/v1/staff/notifications",
      `/v1/staff/reports/operations?from=${today}&to=${today}`,
      "/v1/staff/users",
      "/v1/staff/roles",
      "/v1/staff/integrations",
      "/v1/staff/audit",
      "/v1/staff/settings/venue",
    ];
    for (const path of paths) {
      await request(app.getHttpServer())
        .get(path)
        .set("Cookie", `venuepilot_session=${token}`)
        .expect(200);
    }
    const subscription = await prisma.staffPushSubscription.create({
      data: {
        staffUserId: user.id,
        endpoint: `https://push.example.test/${randomUUID()}`,
        endpointHash: randomUUID(),
        p256dh: "test-public-key",
        auth: "test-auth",
      },
    });
    await request(app.getHttpServer())
      .post("/v1/staff/auth/logout")
      .set("Cookie", `venuepilot_session=${token}`)
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "XMLHttpRequest")
      .expect(201);
    expect(
      await prisma.staffPushSubscription.findUniqueOrThrow({ where: { id: subscription.id } })
    ).toMatchObject({ active: false });
    expect(
      await prisma.staffSession.findFirstOrThrow({ where: { staffUserId: user.id } })
    ).toMatchObject({ revokedAt: expect.any(Date) });
  });

  it("allows only one concurrent booking and preserves its price snapshot", async () => {
    const room = await prisma.room.findFirstOrThrow({
      where: { publicationStatus: "PUBLISHED", minPlayers: { lte: 4 }, maxPlayers: { gte: 4 } },
    });
    const startsAt = new Date(Date.now() + 45 * 86_400_000 + Math.floor(Math.random() * 1_000_000));
    const slot = await prisma.sessionSlot.create({
      data: {
        roomId: room.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + room.durationMinutes * 60_000),
        status: SlotStatus.OPEN,
      },
    });
    createdSlotIds.push(slot.id);
    const service = new BookingsService(
      prisma,
      new PricingService(prisma),
      new BookingTokenService(
        new ConfigService({ BOOKING_TOKEN_SECRET: "integration-booking-secret-32-characters" })
      )
    );
    const payload = {
      slotId: slot.id,
      partySize: 4,
      locale: LocaleCode.fr,
      contact: {
        fullName: "Test Guest",
        email: `test-${randomUUID()}@example.com`,
        phone: "+21620000000",
      },
    };
    const settled = await Promise.allSettled([
      service.create(payload, `test:${randomUUID()}`),
      service.create(payload, `test:${randomUUID()}`),
    ]);
    const fulfilled = settled.filter((item) => item.status === "fulfilled");
    expect(fulfilled).toHaveLength(1);
    const booking = await prisma.booking.findFirstOrThrow({
      where: { slotId: slot.id },
      include: { priceSnapshot: true },
    });
    createdBookingIds.push(booking.id);
    createdCustomerIds.push(booking.customerId);
    expect(booking.priceSnapshot?.unitAmount).toBe(30_000);
    expect(booking.priceSnapshot?.totalAmount).toBe(120_000);
    expect(await prisma.bookingEvent.count({ where: { bookingId: booking.id } })).toBe(1);
  });

  it("returns the same booking for the same idempotency key", async () => {
    const room = await prisma.room.findFirstOrThrow({
      where: { publicationStatus: "PUBLISHED", minPlayers: { lte: 3 }, maxPlayers: { gte: 3 } },
    });
    const startsAt = new Date(Date.now() + 50 * 86_400_000 + Math.floor(Math.random() * 1_000_000));
    const slot = await prisma.sessionSlot.create({
      data: {
        roomId: room.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + room.durationMinutes * 60_000),
      },
    });
    createdSlotIds.push(slot.id);
    const service = new BookingsService(
      prisma,
      new PricingService(prisma),
      new BookingTokenService(
        new ConfigService({ BOOKING_TOKEN_SECRET: "integration-booking-secret-32-characters" })
      )
    );
    const key = `test:${randomUUID()}`;
    const payload = {
      slotId: slot.id,
      partySize: 3,
      locale: LocaleCode.en,
      contact: {
        fullName: "Repeat Guest",
        email: `repeat-${randomUUID()}@example.com`,
        phone: "+21621111111",
      },
    };
    const first = await service.create(payload, key);
    const second = await service.create(payload, key);
    expect(second.booking.reference).toBe(first.booking.reference);
    const booking = await prisma.booking.findUniqueOrThrow({
      where: { publicReference: first.booking.reference },
    });
    createdBookingIds.push(booking.id);
    createdCustomerIds.push(booking.customerId);
  });

  it("persists a validated team-building lead and its outbox event", async () => {
    const response = await request(app.getHttpServer())
      .post("/v1/public/team-building-leads")
      .send({
        company: "Integration Company",
        contactName: "Integration Contact",
        email: `team-${randomUUID()}@example.com`,
        participantCount: 12,
        locale: "fr",
      })
      .expect(201);
    const lead = await prisma.teamBuildingLead.findUniqueOrThrow({
      where: { reference: response.body.reference },
    });
    createdLeadIds.push(lead.id);
    expect(await prisma.outboxEvent.count({ where: { aggregateId: lead.id } })).toBe(1);
  });

  it("uses the venue-backed Team Building participant policy", async () => {
    const venue = await prisma.venue.findFirstOrThrow({ orderBy: { createdAt: "asc" } });
    await prisma.venue.update({
      where: { id: venue.id },
      data: { teamBuildingMinParticipants: 12, teamBuildingMaxParticipants: 18 },
    });
    try {
      const publicVenue = await request(app.getHttpServer()).get("/v1/public/venue").expect(200);
      expect(publicVenue.body.teamBuildingPolicy).toEqual({
        minParticipants: 12,
        maxParticipants: 18,
      });

      const response = await request(app.getHttpServer())
        .post("/v1/public/team-building-leads")
        .send({
          company: "Out of Range Company",
          contactName: "Integration Contact",
          email: `policy-${randomUUID()}@example.com`,
          participantCount: 11,
          locale: "fr",
        })
        .expect(422);
      expect(response.body).toMatchObject({ code: "PARTICIPANT_COUNT_OUT_OF_RANGE" });
    } finally {
      await prisma.venue.update({
        where: { id: venue.id },
        data: {
          teamBuildingMinParticipants: venue.teamBuildingMinParticipants,
          teamBuildingMaxParticipants: venue.teamBuildingMaxParticipants,
        },
      });
    }
  });
});
