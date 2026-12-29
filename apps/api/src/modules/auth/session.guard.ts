import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { AuthService, type StaffUserGraph, staffUserGraph } from "./auth.service";

export type StaffRequest = Request & { staffUser: StaffUserGraph };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly authService: AuthService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const token = request.cookies?.[this.config.getOrThrow<string>("SESSION_COOKIE_NAME")];
    if (typeof token !== "string") {
      throw new UnauthorizedException({
        code: "AUTH_REQUIRED",
        message: "Authentication required.",
      });
    }
    const session = await this.prisma.staffSession.findFirst({
      where: {
        tokenHash: this.authService.hashOpaqueToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { staffUser: { include: staffUserGraph } },
    });
    if (!session?.staffUser.active) {
      throw new UnauthorizedException({ code: "SESSION_INVALID", message: "Session invalid." });
    }
    if (session.lastSeenAt.getTime() < Date.now() - 5 * 60_000) {
      await this.prisma.staffSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      });
    }
    request.staffUser = session.staffUser;
    return true;
  }
}
