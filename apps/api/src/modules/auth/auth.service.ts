import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import * as argon2 from "argon2";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type { ChangePasswordDto, LoginDto, ResetPasswordDto } from "./auth.dto";
import { createPasswordResetToken, type StaffCredentialPurpose } from "./staff-credential";

export const staffUserGraph = Prisma.validator<Prisma.StaffUserInclude>()({
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
});
export type StaffUserGraph = Prisma.StaffUserGetPayload<{ include: typeof staffUserGraph }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {}

  async login(input: LoginDto) {
    const user = await this.prisma.staffUser.findUnique({
      where: { email: input.email.trim().toLowerCase() },
      include: staffUserGraph,
    });
    if (!user?.active || !(await argon2.verify(user.passwordHash, input.password))) {
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }
    const token = randomBytes(32).toString("base64url");
    const ttlHours = this.config.get<number>("SESSION_TTL_HOURS") ?? 12;
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    await this.prisma.staffSession.create({
      data: {
        staffUserId: user.id,
        tokenHash: this.hashOpaqueToken(token),
        expiresAt,
        lastSeenAt: new Date(),
      },
    });
    return { token, expiresAt, user: this.presentUser(user) };
  }

  async logout(token: string | undefined, staffUserId?: string): Promise<void> {
    if (!token) return;
    await this.prisma.$transaction([
      this.prisma.staffSession.updateMany({
        where: { tokenHash: this.hashOpaqueToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      ...(staffUserId
        ? [
            this.prisma.staffPushSubscription.updateMany({
              where: { staffUserId, active: true },
              data: { active: false },
            }),
          ]
        : []),
    ]);
  }

  async requestPasswordReset(
    email: string,
    purpose: StaffCredentialPurpose = "PASSWORD_RESET"
  ): Promise<void> {
    const user = await this.prisma.staffUser.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user?.active) return;
    await this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM staff_users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const currentUser = await transaction.staffUser.findUnique({
        where: { id: user.id },
        select: { active: true },
      });
      if (!currentUser?.active) return;

      const issuedAt = new Date();
      await transaction.passwordResetToken.updateMany({
        where: { staffUserId: user.id, usedAt: null },
        data: { usedAt: issuedAt },
      });
      const reset = await transaction.passwordResetToken.create({
        data: {
          staffUserId: user.id,
          tokenHash: `pending:${randomBytes(8).toString("hex")}`,
          expiresAt: new Date(issuedAt.getTime() + 15 * 60 * 1000),
        },
      });
      const token = this.createResetToken(reset.id);
      await Promise.all([
        transaction.passwordResetToken.update({
          where: { id: reset.id },
          data: { tokenHash: this.hashOpaqueToken(token) },
        }),
        transaction.outboxEvent.create({
          data: {
            aggregateType: "PasswordResetToken",
            aggregateId: reset.id,
            type: "staff.password-reset-requested",
            payload: { resetTokenId: reset.id, purpose },
          },
        }),
      ]);
    });
  }

  async resetPassword(input: ResetPasswordDto): Promise<void> {
    const reset = await this.prisma.passwordResetToken.findUnique({
      where: { id: input.tokenId },
    });
    if (!this.isValidResetToken(reset, input.token, new Date())) throw this.invalidResetToken();

    const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
    await this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM staff_users WHERE id = ${reset.staffUserId}::uuid FOR UPDATE`;
      const current = await transaction.passwordResetToken.findUnique({
        where: { id: reset.id },
      });
      const consumedAt = new Date();
      if (!this.isValidResetToken(current, input.token, consumedAt)) {
        throw this.invalidResetToken();
      }
      const consumed = await transaction.passwordResetToken.updateMany({
        where: {
          id: current.id,
          staffUserId: current.staffUserId,
          tokenHash: this.hashOpaqueToken(input.token),
          usedAt: null,
          expiresAt: { gt: consumedAt },
        },
        data: { usedAt: consumedAt },
      });
      if (consumed.count !== 1) throw this.invalidResetToken();

      await Promise.all([
        transaction.staffUser.update({
          where: { id: current.staffUserId },
          data: { passwordHash },
        }),
        transaction.passwordResetToken.updateMany({
          where: { staffUserId: current.staffUserId, id: { not: current.id }, usedAt: null },
          data: { usedAt: consumedAt },
        }),
        transaction.staffSession.updateMany({
          where: { staffUserId: current.staffUserId, revokedAt: null },
          data: { revokedAt: consumedAt },
        }),
        transaction.staffPushSubscription.updateMany({
          where: { staffUserId: current.staffUserId, active: true },
          data: { active: false },
        }),
      ]);
    });
  }

  async changePassword(
    staffUserId: string,
    input: ChangePasswordDto,
    requestId: string | null
  ): Promise<void> {
    const original = await this.prisma.staffUser.findUnique({ where: { id: staffUserId } });
    if (!original || !(await argon2.verify(original.passwordHash, input.currentPassword))) {
      throw new UnauthorizedException({
        code: "CURRENT_PASSWORD_INVALID",
        message: "The current password is incorrect.",
      });
    }
    const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
    await this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM staff_users WHERE id = ${staffUserId}::uuid FOR UPDATE`;
      const user = await transaction.staffUser.findUnique({ where: { id: staffUserId } });
      if (!user || user.passwordHash !== original.passwordHash) {
        throw new UnauthorizedException({
          code: "CURRENT_PASSWORD_INVALID",
          message: "The current password is incorrect.",
        });
      }
      const changedAt = new Date();
      await Promise.all([
        transaction.staffUser.update({ where: { id: staffUserId }, data: { passwordHash } }),
        transaction.passwordResetToken.updateMany({
          where: { staffUserId, usedAt: null },
          data: { usedAt: changedAt },
        }),
        transaction.staffSession.updateMany({
          where: { staffUserId, revokedAt: null },
          data: { revokedAt: changedAt },
        }),
        transaction.staffPushSubscription.updateMany({
          where: { staffUserId, active: true },
          data: { active: false },
        }),
        transaction.auditEvent.create({
          data: {
            actorType: "STAFF",
            actorId: staffUserId,
            action: "staff.password-change",
            targetType: "StaffUser",
            targetId: staffUserId,
            changeSummary: { sessionsRevoked: true },
            requestId,
          },
        }),
      ]);
    });
  }

  hashOpaqueToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  presentUser(user: StaffUserGraph) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      roles: user.roles
        .map((assignment) => ({ key: assignment.role.key, name: assignment.role.name }))
        .sort((left, right) => left.name.localeCompare(right.name)),
      permissions: [
        ...new Set(
          user.roles.flatMap((assignment) =>
            assignment.role.permissions.map((link) => link.permission.key)
          )
        ),
      ].sort(),
    };
  }

  private createResetToken(resetId: string): string {
    return createPasswordResetToken(resetId, this.config.getOrThrow<string>("AUTH_TOKEN_SECRET"));
  }

  private verifyToken(expected: string, actual: string): boolean {
    const expectedBuffer = Buffer.from(expected);
    const actualBuffer = Buffer.from(actual);
    return (
      expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer)
    );
  }

  private isValidResetToken(
    reset: {
      id: string;
      tokenHash: string;
      expiresAt: Date;
      usedAt: Date | null;
    } | null,
    token: string,
    now: Date
  ): reset is {
    id: string;
    staffUserId: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
  } {
    return Boolean(
      reset &&
        !reset.usedAt &&
        reset.expiresAt > now &&
        this.verifyToken(this.createResetToken(reset.id), token) &&
        reset.tokenHash === this.hashOpaqueToken(token)
    );
  }

  private invalidResetToken(): UnauthorizedException {
    return new UnauthorizedException({
      code: "RESET_TOKEN_INVALID",
      message: "The password reset token is invalid or expired.",
    });
  }
}
