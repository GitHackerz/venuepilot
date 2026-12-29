import { createHash, createHmac, randomUUID } from "node:crypto";
import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { AuthService } from "../src/modules/auth/auth.service";

const authSecret = "integration-authentication-secret-at-least-32-characters";

describe.sequential("password reset token lifecycle", () => {
  const staffUserIds = new Set<string>();
  let prisma: PrismaService;
  let auth: AuthService;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    auth = new AuthService(prisma, new ConfigService({ AUTH_TOKEN_SECRET: authSecret }));
  });

  afterEach(async () => {
    const userIds = [...staffUserIds];
    if (!userIds.length) return;
    const resetTokens = await prisma.passwordResetToken.findMany({
      where: { staffUserId: { in: userIds } },
      select: { id: true },
    });
    const resetTokenIds = resetTokens.map(({ id }) => id);
    if (resetTokenIds.length) {
      await prisma.outboxEvent.deleteMany({
        where: { aggregateType: "PasswordResetToken", aggregateId: { in: resetTokenIds } },
      });
    }
    await prisma.auditEvent.deleteMany({
      where: { OR: [{ actorId: { in: userIds } }, { targetId: { in: userIds } }] },
    });
    await prisma.staffUser.deleteMany({ where: { id: { in: userIds } } });
    staffUserIds.clear();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("replaces prior reset tokens and permits only one concurrent completion", async () => {
    const user = await createUser("Original-password-123!");
    await auth.requestPasswordReset(user.email);
    const first = await prisma.passwordResetToken.findFirstOrThrow({
      where: { staffUserId: user.id, usedAt: null },
    });
    await Promise.all([
      auth.requestPasswordReset(user.email),
      auth.requestPasswordReset(user.email),
    ]);

    const issued = await prisma.passwordResetToken.findMany({
      where: { staffUserId: user.id },
    });
    expect(issued).toHaveLength(3);
    expect(issued.filter(({ usedAt }) => usedAt === null)).toHaveLength(1);
    const current = issued.find(({ usedAt }) => usedAt === null);
    if (!current) throw new Error("reset_token_fixture_incomplete");
    expect(issued.find(({ id }) => id === first.id)?.usedAt).toBeInstanceOf(Date);
    expect(current.usedAt).toBeNull();

    await expectResetInvalid(
      auth.resetPassword({
        tokenId: first.id,
        token: tokenFor(first.id),
        newPassword: "Rejected-password-123!",
      })
    );

    const siblingId = randomUUID();
    const siblingToken = tokenFor(siblingId);
    await prisma.passwordResetToken.create({
      data: {
        id: siblingId,
        staffUserId: user.id,
        tokenHash: hashToken(siblingToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const candidatePasswords = ["Concurrent-password-A!", "Concurrent-password-B!"];
    const results = await Promise.allSettled(
      candidatePasswords.map((newPassword) =>
        auth.resetPassword({ tokenId: current.id, token: tokenFor(current.id), newPassword })
      )
    );
    const fulfilled = results
      .map((result, index) => ({ result, index }))
      .filter(
        (entry): entry is { result: PromiseFulfilledResult<void>; index: number } =>
          entry.result.status === "fulfilled"
      );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expectResetInvalidError(rejected[0]?.reason);

    const stored = await prisma.passwordResetToken.findMany({
      where: { staffUserId: user.id },
    });
    expect(stored.every(({ usedAt }) => usedAt instanceof Date)).toBe(true);
    await expectResetInvalid(
      auth.resetPassword({
        tokenId: siblingId,
        token: siblingToken,
        newPassword: "Rejected-sibling-password-123!",
      })
    );
    const updatedUser = await prisma.staffUser.findUniqueOrThrow({ where: { id: user.id } });
    const winningPassword = candidatePasswords[fulfilled[0]?.index ?? -1];
    expect(winningPassword).toBeDefined();
    expect(await argon2.verify(updatedUser.passwordHash, winningPassword ?? "")).toBe(true);
  });

  it("invalidates outstanding reset tokens when the current password changes", async () => {
    const currentPassword = "Current-password-123!";
    const user = await createUser(currentPassword);
    await auth.requestPasswordReset(user.email);
    const reset = await prisma.passwordResetToken.findFirstOrThrow({
      where: { staffUserId: user.id, usedAt: null },
    });

    await auth.changePassword(
      user.id,
      { currentPassword, newPassword: "Changed-password-123!" },
      `reset-test:${randomUUID()}`
    );

    expect(
      (await prisma.passwordResetToken.findUniqueOrThrow({ where: { id: reset.id } })).usedAt
    ).toBeInstanceOf(Date);
    await expectResetInvalid(
      auth.resetPassword({
        tokenId: reset.id,
        token: tokenFor(reset.id),
        newPassword: "Rejected-password-123!",
      })
    );
    const updatedUser = await prisma.staffUser.findUniqueOrThrow({ where: { id: user.id } });
    expect(await argon2.verify(updatedUser.passwordHash, "Changed-password-123!")).toBe(true);
  });

  async function createUser(password: string) {
    const user = await prisma.staffUser.create({
      data: {
        fullName: "Password Reset Integration",
        email: `password-reset-${randomUUID()}@example.test`,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
    staffUserIds.add(user.id);
    return user;
  }
});

function tokenFor(resetId: string): string {
  return createHmac("sha256", authSecret)
    .update(`password-reset:${resetId}:v1`)
    .digest("base64url");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function expectResetInvalid(promise: Promise<void>): Promise<void> {
  try {
    await promise;
    throw new Error("Expected RESET_TOKEN_INVALID");
  } catch (error) {
    if (error instanceof Error && error.message === "Expected RESET_TOKEN_INVALID") throw error;
    expectResetInvalidError(error);
  }
}

function expectResetInvalidError(error: unknown): void {
  expect(error).toBeInstanceOf(UnauthorizedException);
  expect((error as UnauthorizedException).getResponse()).toMatchObject({
    code: "RESET_TOKEN_INVALID",
  });
}
