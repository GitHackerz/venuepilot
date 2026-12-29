import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

const STAFF_API_PREFIX = "/v1/staff";

@Injectable()
export class StaffPrivateCacheMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction): void {
    const pathname = (request.originalUrl.split("?", 1)[0] ?? "").toLowerCase();
    if (pathname === STAFF_API_PREFIX || pathname.startsWith(`${STAFF_API_PREFIX}/`)) {
      response.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
      response.setHeader("Pragma", "no-cache");
      response.setHeader("Expires", "0");
      response.setHeader("Surrogate-Control", "no-store");
      response.vary("Cookie");
    }
    next();
  }
}
