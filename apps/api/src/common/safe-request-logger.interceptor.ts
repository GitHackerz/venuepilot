import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { type Observable, tap } from "rxjs";

@Injectable()
export class SafeRequestLoggerInterceptor implements NestInterceptor {
  private readonly logger = new Logger("HTTP");

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = performance.now();
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap({
        finalize: () => {
          this.logger.log({
            event: "request_completed",
            requestId: response.locals.requestId,
            method: request.method,
            path: request.route?.path ?? request.path,
            statusCode: response.statusCode,
            durationMs: Math.round(performance.now() - startedAt),
          });
        },
      })
    );
  }
}
