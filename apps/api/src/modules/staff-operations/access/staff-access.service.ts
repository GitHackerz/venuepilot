import { randomBytes } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { StaffAccessUser, StaffRoleDetail } from "@venuepilot/contracts";
import * as argon2 from "argon2";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { AuthService } from "../../auth/auth.service";
import type {
  CreateStaffUserDto,
  StaffUsersQueryDto,
  UpdateStaffUserDto,
} from "../staff-operations.dto";

const accessUserGraph = Prisma.validator<Prisma.StaffUserInclude>()({
  roles: { include: { role: true } },
  sessions: { orderBy: { lastSeenAt: "desc" }, take: 1 },
});
type AccessUserGraph = Prisma.StaffUserGetPayload<{ include: typeof accessUserGraph }>;
const administratorRoleKeys = ["owner", "administrator"];

@Injectable()
export class StaffAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService
  ) {}

  async list(query: StaffUsersQueryDto) {
    const term = query.query?.trim();
    const where: Prisma.StaffUserWhereInput = {
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(term
        ? {
            OR: [
              { fullName: { contains: term, mode: "insensitive" } },
              { email: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.staffUser.findMany({
        where,
        include: accessUserGraph,
        orderBy: [{ active: "desc" }, { fullName: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.staffUser.count({ where }),
    ]);
    return {
      items: users.map(presentAccessUser),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async roles(): Promise<StaffRoleDetail[]> {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { name: "asc" },
    });
    return roles.map((role) => ({
      key: role.key,
      name: role.name,
      permissions: role.permissions
        .map(({ permission }) => permission.key)
        .sort() as StaffRoleDetail["permissions"],
    }));
  }

  async create(
    input: CreateStaffUserDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffAccessUser> {
    const email = input.email.trim().toLowerCase();
    const roles = await this.resolveRoles(input.roleKeys);
    const passwordHash = await argon2.hash(randomBytes(48).toString("base64url"), {
      type: argon2.argon2id,
    });
    try {
      const created = await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.staffUser.create({
          data: {
            fullName: input.fullName.trim(),
            email,
            passwordHash,
            roles: { create: roles.map(({ id }) => ({ roleId: id })) },
          },
          include: accessUserGraph,
        });
        await transaction.auditEvent.create({
          data: {
            actorType: "STAFF",
            actorId,
            action: "staff.create",
            targetType: "StaffUser",
            targetId: user.id,
            changeSummary: { roles: roles.map(({ key }) => key) },
            requestId,
          },
        });
        return user;
      });
      // The account starts with an unknowable random password. Recovery delivery
      // is the only activation path; no plaintext credential is returned or stored.
      await this.auth.requestPasswordReset(email, "INVITATION");
      return presentAccessUser(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException({
          code: "STAFF_EMAIL_EXISTS",
          message: "A staff account already uses this email address.",
        });
      }
      throw error;
    }
  }

  async update(
    id: string,
    input: UpdateStaffUserDto,
    actorId: string,
    requestId: string | null
  ): Promise<StaffAccessUser> {
    if (id === actorId && input.active === false) {
      throw new ForbiddenException({
        code: "CANNOT_DEACTIVATE_SELF",
        message: "You cannot deactivate your own account.",
      });
    }
    const roles = input.roleKeys ? await this.resolveRoles(input.roleKeys) : null;
    await this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.staffUser.findUnique({
        where: { id },
        include: { roles: { include: { role: true } } },
      });
      if (!existing) throw this.notFound();
      const currentlyAdministrator = existing.roles.some(({ role }) =>
        administratorRoleKeys.includes(role.key)
      );
      const remainsAdministrator = roles
        ? roles.some(({ key }) => administratorRoleKeys.includes(key))
        : currentlyAdministrator;
      const remainsActive = input.active ?? existing.active;
      if (currentlyAdministrator && (!remainsAdministrator || !remainsActive)) {
        const otherAdministrators = await transaction.staffUser.count({
          where: {
            id: { not: id },
            active: true,
            roles: { some: { role: { key: { in: administratorRoleKeys } } } },
          },
        });
        if (!otherAdministrators) {
          throw new ConflictException({
            code: "LAST_ADMINISTRATOR",
            message: "The final active owner or administrator cannot be removed.",
          });
        }
      }
      const updated = await transaction.staffUser.updateMany({
        where: { id, version: input.version },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: { increment: 1 },
        },
      });
      if (!updated.count) {
        throw new ConflictException({
          code: "VERSION_CONFLICT",
          message: "The staff account changed since it was loaded.",
        });
      }
      if (roles) {
        await transaction.staffUserRole.deleteMany({ where: { staffUserId: id } });
        await transaction.staffUserRole.createMany({
          data: roles.map(({ id: roleId }) => ({ staffUserId: id, roleId })),
        });
      }
      if (input.active === false) {
        await transaction.staffSession.updateMany({
          where: { staffUserId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await transaction.staffPushSubscription.updateMany({
          where: { staffUserId: id, active: true },
          data: { active: false },
        });
      }
      await transaction.auditEvent.create({
        data: {
          actorType: "STAFF",
          actorId,
          action: "staff.update",
          targetType: "StaffUser",
          targetId: id,
          changeSummary: {
            active: input.active ?? null,
            fullNameChanged: input.fullName !== undefined,
            roles: roles?.map(({ key }) => key) ?? null,
          },
          requestId,
        },
      });
    });
    const user = await this.prisma.staffUser.findUnique({
      where: { id },
      include: accessUserGraph,
    });
    if (!user) throw this.notFound();
    return presentAccessUser(user);
  }

  async requestReset(id: string, actorId: string, requestId: string | null) {
    const user = await this.prisma.staffUser.findUnique({ where: { id } });
    if (!user) throw this.notFound();
    await this.auth.requestPasswordReset(user.email, "PASSWORD_RESET");
    await this.prisma.auditEvent.create({
      data: {
        actorType: "STAFF",
        actorId,
        action: "staff.password-reset-request",
        targetType: "StaffUser",
        targetId: id,
        changeSummary: {},
        requestId,
      },
    });
    return { status: "accepted" };
  }

  private async resolveRoles(keys: string[]) {
    const unique = [...new Set(keys)];
    const roles = await this.prisma.role.findMany({ where: { key: { in: unique } } });
    if (roles.length !== unique.length) {
      throw new NotFoundException({
        code: "ROLE_NOT_FOUND",
        message: "One or more roles were not found.",
      });
    }
    return roles;
  }

  private notFound(): NotFoundException {
    return new NotFoundException({ code: "STAFF_NOT_FOUND", message: "Staff account not found." });
  }
}

function presentAccessUser(user: AccessUserGraph): StaffAccessUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    active: user.active,
    mfaEnabled: user.mfaEnabled,
    version: user.version,
    roles: user.roles.map(({ role }) => ({ key: role.key, name: role.name })),
    lastActivityAt: user.sessions[0]?.lastSeenAt.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
