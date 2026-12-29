import { createHash, createHmac, randomUUID } from "node:crypto";
import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { AuthService } from "./auth.service";

const authSecret = "test-authentication-secret-at-least-32-characters";

function resetToken(resetId: string): string {
  return createHmac("sha256", authSecret)
    .update(`password-reset:${resetId}:v1`)
    .digest("base64url");
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function authService(prisma: object): AuthService {
  return new AuthService(
    prisma as PrismaService,
    new ConfigService({ AUTH_TOKEN_SECRET: authSecret })
  );
}

describe("AuthService password reset lifecycle", () => {
  it("invalidates prior unused reset tokens before issuing a replacement", async () => {
    const userId = randomUUID();
    const resetId = randomUUID();
    const transaction = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: userId }]),
      staffUser: {
        findUnique: vi.fn().mockResolvedValue({ active: true }),
      },
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
        create: vi.fn().mockResolvedValue({ id: resetId }),
        update: vi.fn().mockResolvedValue({ id: resetId }),
      },
      outboxEvent: {
        create: vi.fn().mockResolvedValue({ id: randomUUID() }),
      },
    };
    const prisma = {
      staffUser: {
        findUnique: vi.fn().mockResolvedValue({ id: userId, active: true }),
      },
      $transaction: vi.fn(async (callback: (client: typeof transaction) => unknown) =>
        callback(transaction)
      ),
    };

    await authService(prisma).requestPasswordReset(" STAFF@example.test ");

    expect(prisma.staffUser.findUnique).toHaveBeenCalledWith({
      where: { email: "staff@example.test" },
    });
    expect(transaction.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: userId, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(transaction.passwordResetToken.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      transaction.passwordResetToken.create.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY
    );
    expect(transaction.passwordResetToken.update).toHaveBeenCalledWith({
      where: { id: resetId },
      data: { tokenHash: tokenHash(resetToken(resetId)) },
    });
    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: {
        aggregateType: "PasswordResetToken",
        aggregateId: resetId,
        type: "staff.password-reset-requested",
        payload: { resetTokenId: resetId, purpose: "PASSWORD_RESET" },
      },
    });
  });

  it("atomically consumes the selected token and invalidates its unused siblings", async () => {
    const userId = randomUUID();
    const resetId = randomUUID();
    const token = resetToken(resetId);
    const reset = {
      id: resetId,
      staffUserId: userId,
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    };
    const updateMany = vi
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 3 });
    const transaction = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: userId }]),
      passwordResetToken: {
        findUnique: vi.fn().mockResolvedValue(reset),
        updateMany,
      },
      staffUser: { update: vi.fn().mockResolvedValue({ id: userId }) },
      staffSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      staffPushSubscription: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = {
      passwordResetToken: { findUnique: vi.fn().mockResolvedValue(reset) },
      $transaction: vi.fn(async (callback: (client: typeof transaction) => unknown) =>
        callback(transaction)
      ),
    };

    await authService(prisma).resetPassword({
      tokenId: resetId,
      token,
      newPassword: "Replacement-password-123!",
    });

    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: resetId,
        staffUserId: userId,
        tokenHash: tokenHash(token),
        usedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: { usedAt: expect.any(Date) },
    });
    expect(updateMany).toHaveBeenNthCalledWith(2, {
      where: { staffUserId: userId, id: { not: resetId }, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(transaction.staffUser.update).toHaveBeenCalledOnce();
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });

  it("rejects a reset when the conditional token consume loses a race", async () => {
    const userId = randomUUID();
    const resetId = randomUUID();
    const token = resetToken(resetId);
    const reset = {
      id: resetId,
      staffUserId: userId,
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    };
    const transaction = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: userId }]),
      passwordResetToken: {
        findUnique: vi.fn().mockResolvedValue(reset),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      staffUser: { update: vi.fn() },
      staffSession: { updateMany: vi.fn() },
      staffPushSubscription: { updateMany: vi.fn() },
    };
    const prisma = {
      passwordResetToken: { findUnique: vi.fn().mockResolvedValue(reset) },
      $transaction: vi.fn(async (callback: (client: typeof transaction) => unknown) =>
        callback(transaction)
      ),
    };

    await expect(
      authService(prisma).resetPassword({
        tokenId: resetId,
        token,
        newPassword: "Replacement-password-123!",
      })
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(transaction.staffUser.update).not.toHaveBeenCalled();
  });

  it("invalidates every outstanding reset token when the password changes", async () => {
    const userId = randomUUID();
    const oldPassword = "Current-password-123!";
    const originalUser = {
      id: userId,
      passwordHash: await argon2.hash(oldPassword, { type: argon2.argon2id }),
    };
    const transaction = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: userId }]),
      staffUser: {
        findUnique: vi.fn().mockResolvedValue(originalUser),
        update: vi.fn().mockResolvedValue({ id: userId }),
      },
      passwordResetToken: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
      staffSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      staffPushSubscription: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: randomUUID() }) },
    };
    const prisma = {
      staffUser: { findUnique: vi.fn().mockResolvedValue(originalUser) },
      $transaction: vi.fn(async (callback: (client: typeof transaction) => unknown) =>
        callback(transaction)
      ),
    };

    await authService(prisma).changePassword(
      userId,
      { currentPassword: oldPassword, newPassword: "Replacement-password-123!" },
      "request-id"
    );

    expect(transaction.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: userId, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(transaction.staffSession.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: userId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
