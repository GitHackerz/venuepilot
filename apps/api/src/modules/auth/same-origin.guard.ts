import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { parseOrigins } from "../../infrastructure/config/environment";

@Injectable()
export class SameOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return true;
    }
    const origin = request.header("origin");
    const requestedWith = request.header("x-requested-with");
    const allowed = parseOrigins(this.config.getOrThrow<string>("PUBLIC_WEB_ORIGINS"));
    if (!origin || !allowed.includes(origin) || requestedWith !== "XMLHttpRequest") {
      throw new ForbiddenException({
        code: "ORIGIN_CHECK_FAILED",
        message: "The request origin could not be verified.",
      });
    }
    return true;
  }
}
