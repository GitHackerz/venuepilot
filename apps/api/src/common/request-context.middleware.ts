import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export const REQUEST_ID_HEADER = "x-request-id";

export function requestContextMiddleware(
  request: Request,
  response: Response,
  next: NextFunction
): void {
  const supplied = request.header(REQUEST_ID_HEADER);
  const requestId = supplied && supplied.length <= 128 ? supplied : randomUUID();
  response.setHeader(REQUEST_ID_HEADER, requestId);
  response.locals.requestId = requestId;
  next();
}
