import { createHash, randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";

const allowedOrigin = "http://localhost:3000";
const mutationHeaders = {
  Origin: allowedOrigin,
  "X-Requested-With": "XMLHttpRequest",
};

type StaffFixture = {
  id: string;
  token: string;
};

describe.sequential("dashboard security boundaries", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const staffUserIds = new Set<string>();
  const outboxEventIds = new Set<string>();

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

    const createdStaffIds = [...staffUserIds];
    const createdEventIds = [...outboxEventIds];
    if (createdEventIds.length) {
      await prisma.staffNotificationReceipt.deleteMany({
        where: { outboxEventId: { in: createdEventIds } },
      });
      await prisma.notification.deleteMany({ where: { outboxEventId: { in: createdEventIds } } });
      await prisma.outboxEvent.deleteMany({ where: { id: { in: createdEventIds } } });
    }
    if (createdStaffIds.length) {
      await prisma.auditEvent.deleteMany({
        where: {
          OR: [{ actorId: { in: createdStaffIds } }, { targetId: { in: createdStaffIds } }],
        },
      });
      await prisma.staffUser.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    await app?.close();
  });

  async function createStaff(roleKey: string): Promise<StaffFixture> {
    const role = await prisma.role.findUniqueOrThrow({ where: { key: roleKey } });
    const token = `security-${randomUUID()}`;
    const user = await prisma.staffUser.create({
      data: {
        fullName: `Security ${roleKey} ${randomUUID().slice(0, 8)}`,
        email: `security-${roleKey}-${randomUUID()}@example.test`,
        passwordHash: "not-used-by-session-integration-test",
        roles: { create: { roleId: role.id } },
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 10 * 60_000),
            lastSeenAt: new Date(),
          },
        },
      },
    });
    staffUserIds.add(user.id);
    return { id: user.id, token };
  }

  function authenticated(token: string) {
    return { Cookie: `venuepilot_session=${token}` };
  }

  function expectPermissionDenied(response: request.Response): void {
    expect(response.body).toMatchObject({ code: "PERMISSION_DENIED" });
  }

  it("denies Reception access to Staff & Access and direct booking export", async () => {
    const reception = await createStaff("reception");

    const users = await request(app.getHttpServer())
      .get("/v1/staff/users")
      .set(authenticated(reception.token))
      .expect(403);
    expectPermissionDenied(users);

    const roles = await request(app.getHttpServer())
      .get("/v1/staff/roles")
      .set(authenticated(reception.token))
      .expect(403);
    expectPermissionDenied(roles);

    const exportResponse = await request(app.getHttpServer())
      .get("/v1/staff/bookings/export.csv")
      .set(authenticated(reception.token))
      .expect(403);
    expectPermissionDenied(exportResponse);
    expect(exportResponse.headers["content-type"]).not.toContain("text/csv");
  });

  it("denies Game Master pricing mutation and booking PII endpoints", async () => {
    const gameMaster = await createStaff("game_master");
    const futureDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    const pricingMutation = await request(app.getHttpServer())
      .post("/v1/staff/pricing/versions")
      .set({ ...authenticated(gameMaster.token), ...mutationHeaders })
      .send({
        effectiveFrom: futureDate,
        tiers: [
          { minPlayers: 2, maxPlayers: 2, unitAmount: 40_000, currency: "TND" },
          { minPlayers: 3, maxPlayers: 3, unitAmount: 35_000, currency: "TND" },
          { minPlayers: 4, maxPlayers: null, unitAmount: 30_000, currency: "TND" },
        ],
      })
      .expect(403);
    expectPermissionDenied(pricingMutation);

    const bookings = await request(app.getHttpServer())
      .get("/v1/staff/bookings")
      .set(authenticated(gameMaster.token))
      .expect(403);
    expectPermissionDenied(bookings);
    expect(JSON.stringify(bookings.body)).not.toMatch(/email|phone|customer/i);
  });

  it("allows Manager operational reads while denying owner-only writes", async () => {
    const manager = await createStaff("manager");
    const cookie = authenticated(manager.token);
    const futureDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    await request(app.getHttpServer())
      .get(`/v1/staff/schedule?date=${futureDate}`)
      .set(cookie)
      .expect(200);
    await request(app.getHttpServer()).get("/v1/staff/pricing").set(cookie).expect(200);
    await request(app.getHttpServer()).get("/v1/staff/users").set(cookie).expect(200);
    const report = await request(app.getHttpServer())
      .get(`/v1/staff/reports/operations?from=${futureDate}&to=${futureDate}`)
      .set(cookie)
      .expect(200);
    expect(report.body).toMatchObject({ from: futureDate, to: futureDate });

    const exportResponse = await request(app.getHttpServer())
      .get(`/v1/staff/bookings/export.csv?dateFrom=${futureDate}&dateTo=${futureDate}`)
      .set(cookie)
      .expect(200);
    expect(exportResponse.headers["content-type"]).toContain("text/csv");
    expect(exportResponse.headers["cache-control"]).toContain("no-store");
    expect(exportResponse.text).toMatch(/^\uFEFF"reference","business_date",/);

    const pricingMutation = await request(app.getHttpServer())
      .post("/v1/staff/pricing/versions")
      .set({ ...cookie, ...mutationHeaders })
      .send({
        effectiveFrom: futureDate,
        tiers: [
          { minPlayers: 2, maxPlayers: 2, unitAmount: 40_000, currency: "TND" },
          { minPlayers: 3, maxPlayers: 3, unitAmount: 35_000, currency: "TND" },
          { minPlayers: 4, maxPlayers: null, unitAmount: 30_000, currency: "TND" },
        ],
      })
      .expect(403);
    expectPermissionDenied(pricingMutation);
  });

  it("applies a role change to an existing session on its very next request", async () => {
    const owner = await createStaff("owner");
    const target = await createStaff("reception");

    await request(app.getHttpServer())
      .get("/v1/staff/bookings")
      .set(authenticated(target.token))
      .expect(200);

    const changed = await request(app.getHttpServer())
      .patch(`/v1/staff/users/${target.id}`)
      .set({ ...authenticated(owner.token), ...mutationHeaders })
      .send({ version: 1, roleKeys: ["game_master"] })
      .expect(200);
    expect(changed.body.roles).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: "game_master" })])
    );

    const denied = await request(app.getHttpServer())
      .get("/v1/staff/bookings")
      .set(authenticated(target.token))
      .expect(403);
    expectPermissionDenied(denied);

    const currentSession = await request(app.getHttpServer())
      .get("/v1/staff/auth/me")
      .set(authenticated(target.token))
      .expect(200);
    expect(currentSession.body.permissions).toContain("schedule:read");
    expect(currentSession.body.permissions).not.toContain("booking:read");
  });

  it("isolates notification receipts and push subscriptions by staff user", async () => {
    const actor = await createStaff("reception");
    const otherUser = await createStaff("reception");
    const otherUserReadAt = new Date("2026-09-01T10:00:00.000Z");
    const event = await prisma.outboxEvent.create({
      data: {
        aggregateType: "Room",
        aggregateId: randomUUID(),
        type: "room.alert",
        payload: { fixture: randomUUID() },
        staffReceipts: {
          create: { staffUserId: otherUser.id, readAt: otherUserReadAt },
        },
      },
    });
    outboxEventIds.add(event.id);
    const otherSubscription = await prisma.staffPushSubscription.create({
      data: {
        staffUserId: otherUser.id,
        endpoint: `https://push.example.test/${randomUUID()}`,
        endpointHash: randomUUID(),
        p256dh: "fixture-public-key",
        auth: "fixture-auth",
      },
    });

    const inbox = await request(app.getHttpServer())
      .get("/v1/staff/notifications?pageSize=100")
      .set(authenticated(actor.token))
      .expect(200);
    const actorView = inbox.body.items.find(
      (notification: { id: string }) => notification.id === event.id
    );
    expect(actorView).toMatchObject({ id: event.id, readAt: null });
    expect(actorView).not.toHaveProperty("staffUserId");

    await request(app.getHttpServer())
      .patch(`/v1/staff/notifications/${event.id}/read`)
      .set({ ...authenticated(actor.token), ...mutationHeaders })
      .expect(200);

    const receipts = await prisma.staffNotificationReceipt.findMany({
      where: { outboxEventId: event.id },
      orderBy: { staffUserId: "asc" },
    });
    expect(receipts).toHaveLength(2);
    expect(receipts.find(({ staffUserId }) => staffUserId === actor.id)?.readAt).toBeInstanceOf(
      Date
    );
    expect(receipts.find(({ staffUserId }) => staffUserId === otherUser.id)?.readAt).toEqual(
      otherUserReadAt
    );

    const foreignDelete = await request(app.getHttpServer())
      .delete(`/v1/staff/notifications/push-subscriptions/${otherSubscription.id}`)
      .set({ ...authenticated(actor.token), ...mutationHeaders })
      .expect(404);
    expect(foreignDelete.body).toMatchObject({ code: "PUSH_SUBSCRIPTION_NOT_FOUND" });
    expect(
      await prisma.staffPushSubscription.findUniqueOrThrow({
        where: { id: otherSubscription.id },
      })
    ).toMatchObject({ staffUserId: otherUser.id, active: true });
  });

  it("rejects authenticated mutations without an exact trusted origin and request marker", async () => {
    const reception = await createStaff("reception");
    const cookie = authenticated(reception.token);
    const invalidHeaders = [
      cookie,
      { ...cookie, "X-Requested-With": "XMLHttpRequest" },
      { ...cookie, Origin: "https://attacker.example", "X-Requested-With": "XMLHttpRequest" },
      { ...cookie, Origin: allowedOrigin },
      { ...cookie, Origin: allowedOrigin, "X-Requested-With": "fetch" },
    ];

    for (const headers of invalidHeaders) {
      const response = await request(app.getHttpServer())
        .post("/v1/staff/notifications/read-all")
        .set(headers)
        .expect(403);
      expect(response.body).toMatchObject({ code: "ORIGIN_CHECK_FAILED" });
    }
  });
});
