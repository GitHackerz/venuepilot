import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { LocalNotificationProvider } from "../src/modules/notifications/local-notification.provider";
import { OutboxProcessorService } from "../src/modules/notifications/outbox-processor.service";

const allowedOrigin = "http://localhost:3000";
const mutationHeaders = {
  Origin: allowedOrigin,
  "X-Requested-With": "XMLHttpRequest",
};
const localWebUrl = "http://localhost:3001";

interface CredentialArtifact {
  purpose: "INVITATION" | "PASSWORD_RESET";
  recipient: string;
  template: string;
  actionUrl: string;
}

describe.sequential("development staff credential delivery", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let processor: OutboxProcessorService;
  let directory: string;
  const staffUserIds = new Set<string>();

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "venuepilot-credential-integration-"));
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix("v1");
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })
    );
    await app.init();
    prisma = app.get(PrismaService);
    const appConfig = app.get(ConfigService);
    const localConfig = new ConfigService({
      NODE_ENV: "test",
      AUTH_TOKEN_SECRET: appConfig.getOrThrow<string>("AUTH_TOKEN_SECRET"),
      LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: true,
      LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: directory,
      LOCAL_STAFF_CREDENTIAL_WEB_URL: localWebUrl,
    });
    processor = new OutboxProcessorService(
      prisma,
      localConfig,
      new LocalNotificationProvider(localConfig)
    );
  });

  afterEach(async () => {
    const userIds = [...staffUserIds];
    if (userIds.length) {
      const resetTokenIds = (
        await prisma.passwordResetToken.findMany({
          where: { staffUserId: { in: userIds } },
          select: { id: true },
        })
      ).map(({ id }) => id);
      const eventIds = resetTokenIds.length
        ? (
            await prisma.outboxEvent.findMany({
              where: { aggregateType: "PasswordResetToken", aggregateId: { in: resetTokenIds } },
              select: { id: true },
            })
          ).map(({ id }) => id)
        : [];
      if (eventIds.length) {
        await prisma.notification.deleteMany({ where: { outboxEventId: { in: eventIds } } });
        await prisma.outboxEvent.deleteMany({ where: { id: { in: eventIds } } });
      }
      await prisma.auditEvent.deleteMany({
        where: { OR: [{ actorId: { in: userIds } }, { targetId: { in: userIds } }] },
      });
      await prisma.staffUser.deleteMany({ where: { id: { in: userIds } } });
      staffUserIds.clear();
    }
    await rm(directory, { recursive: true, force: true });
    await mkdir(directory, { recursive: true, mode: 0o700 });
  });

  afterAll(async () => {
    await app?.close();
    await rm(directory, { recursive: true, force: true });
  });

  it("delivers only the current reset through a private fragment link and completes it", async () => {
    const email = `local-reset-${randomUUID()}@example.test`;
    const user = await prisma.staffUser.create({
      data: {
        fullName: "Local Reset Integration",
        email,
        passwordHash: "replaced-by-reset",
      },
    });
    staffUserIds.add(user.id);

    for (let requestIndex = 0; requestIndex < 2; requestIndex += 1) {
      const response = await request(app.getHttpServer())
        .post("/v1/staff/auth/password-reset/request")
        .set(mutationHeaders)
        .send({ email })
        .expect(201);
      expect(response.body).toEqual({ status: "accepted" });
      expect(JSON.stringify(response.body)).not.toMatch(/token|actionUrl|password/i);
    }

    const resets = await prisma.passwordResetToken.findMany({
      where: { staffUserId: user.id },
      orderBy: { createdAt: "asc" },
    });
    expect(resets).toHaveLength(2);
    expect(resets.filter(({ usedAt }) => usedAt === null)).toHaveLength(1);
    const events = await prisma.outboxEvent.findMany({
      where: {
        aggregateType: "PasswordResetToken",
        aggregateId: { in: resets.map(({ id }) => id) },
      },
      orderBy: { createdAt: "asc" },
    });
    expect(events).toHaveLength(2);
    expect(events.map(({ payload }) => payload)).toEqual(
      events.map(({ aggregateId }) => ({
        resetTokenId: aggregateId,
        purpose: "PASSWORD_RESET",
      }))
    );

    const batch = await processor.processBatch(20);
    expect(batch.failed).toBe(0);
    const artifact = await onlyArtifact(directory);
    expect(artifact).toMatchObject({
      purpose: "PASSWORD_RESET",
      recipient: email,
      template: "staff.password-reset.local",
    });
    const credentials = credentialsFromArtifact(artifact);
    expect(new URL(artifact.actionUrl).search).toBe("");
    expect(events.some(({ aggregateId }) => aggregateId === credentials.tokenId)).toBe(true);
    expect(JSON.stringify(events)).not.toContain(credentials.token);

    const deliveredEvent = events.find(({ aggregateId }) => aggregateId === credentials.tokenId);
    if (!deliveredEvent) throw new Error("delivered_reset_event_missing");
    const notification = await prisma.notification.findFirstOrThrow({
      where: { outboxEventId: deliveredEvent.id },
    });
    expect(notification).toMatchObject({ status: "SENT", bookingId: null });
    expect(notification.providerMessageId).toMatch(/^local-file:[a-f0-9]{64}$/);
    expect(notification.providerMessageId).not.toContain(credentials.token);

    const completed = await request(app.getHttpServer())
      .post("/v1/staff/auth/password-reset/complete")
      .set(mutationHeaders)
      .send({ ...credentials, newPassword: "Local-delivery-password-123!" })
      .expect(201);
    expect(completed.body).toEqual({ status: "password_updated" });
    expect(JSON.stringify(completed.body)).not.toContain(credentials.token);

    const replay = await request(app.getHttpServer())
      .post("/v1/staff/auth/password-reset/complete")
      .set(mutationHeaders)
      .send({ ...credentials, newPassword: "Replay-password-123!" })
      .expect(401);
    expect(replay.body).toMatchObject({ code: "RESET_TOKEN_INVALID" });

    await request(app.getHttpServer())
      .post("/v1/staff/auth/login")
      .set(mutationHeaders)
      .send({ email, password: "Local-delivery-password-123!" })
      .expect(201);
  });

  it("delivers a staff creation invitation without returning its credential", async () => {
    const ownerRole = await prisma.role.findUniqueOrThrow({ where: { key: "owner" } });
    const ownerToken = `local-owner-${randomUUID()}`;
    const owner = await prisma.staffUser.create({
      data: {
        fullName: "Local Invitation Owner",
        email: `local-owner-${randomUUID()}@example.test`,
        passwordHash: "not-used-by-integration-session",
        roles: { create: { roleId: ownerRole.id } },
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(ownerToken).digest("hex"),
            expiresAt: new Date(Date.now() + 10 * 60_000),
            lastSeenAt: new Date(),
          },
        },
      },
    });
    staffUserIds.add(owner.id);
    const email = `local-invitation-${randomUUID()}@example.test`;

    const created = await request(app.getHttpServer())
      .post("/v1/staff/users")
      .set({
        ...mutationHeaders,
        Cookie: `venuepilot_session=${ownerToken}`,
      })
      .send({ fullName: "Invited Staff", email, roleKeys: ["reception"] })
      .expect(201);
    staffUserIds.add(created.body.id);
    expect(created.body).toMatchObject({ email });
    expect(JSON.stringify(created.body)).not.toMatch(/token|password|actionUrl/i);

    const reset = await prisma.passwordResetToken.findFirstOrThrow({
      where: { staffUserId: created.body.id, usedAt: null },
    });
    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { aggregateType: "PasswordResetToken", aggregateId: reset.id },
    });
    expect(event.payload).toEqual({ resetTokenId: reset.id, purpose: "INVITATION" });

    expect((await processor.processBatch(20)).failed).toBe(0);
    const artifact = await onlyArtifact(directory);
    expect(artifact).toMatchObject({
      purpose: "INVITATION",
      recipient: email,
      template: "staff.invitation.local",
    });
    const credentials = credentialsFromArtifact(artifact);
    expect(credentials.tokenId).toBe(reset.id);

    await request(app.getHttpServer())
      .post("/v1/staff/auth/password-reset/complete")
      .set(mutationHeaders)
      .send({ ...credentials, newPassword: "Invitation-password-123!" })
      .expect(201, { status: "password_updated" });
    await request(app.getHttpServer())
      .post("/v1/staff/auth/login")
      .set(mutationHeaders)
      .send({ email, password: "Invitation-password-123!" })
      .expect(201);
  });
});

async function onlyArtifact(directory: string): Promise<CredentialArtifact> {
  const files = await readdir(directory);
  expect(files).toHaveLength(1);
  expect(files[0]).toMatch(/^[a-f0-9]{64}\.json$/);
  return JSON.parse(await readFile(join(directory, files[0] ?? "missing"), "utf8"));
}

function credentialsFromArtifact(artifact: CredentialArtifact) {
  const url = new URL(artifact.actionUrl);
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  const tokenId = fragment.get("tokenId");
  const token = fragment.get("token");
  expect(tokenId).toBeTruthy();
  expect(token).toBeTruthy();
  return { tokenId: tokenId ?? "", token: token ?? "" };
}
