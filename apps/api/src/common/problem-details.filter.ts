import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";

type HttpExceptionBody = {
  message?: string | string[];
  error?: string;
  code?: string;
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const requestId = String(response.locals.requestId ?? "unknown");
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : undefined;
    const body = typeof raw === "object" && raw !== null ? (raw as HttpExceptionBody) : undefined;
    const messages = Array.isArray(body?.message)
      ? body.message
      : body?.message
        ? [body.message]
        : [];
    const title = body?.error ?? HttpStatus[status] ?? "Error";

    if (status >= 500) {
      this.logger.error({
        event: "request_failed",
        requestId,
        method: request.method,
        path: request.path,
        error: exception instanceof Error ? exception.name : "UnknownError",
      });
    }

    response
      .status(status)
      .type("application/problem+json")
      .json({
        type: `https://api.venuepilot.example/problems/${body?.code ?? "request-failed"}`,
        title,
        status,
        detail:
          status >= 500
            ? "Une erreur inattendue est survenue. Réessayez plus tard."
            : (messages[0] ?? title),
        code: body?.code ?? (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"),
        requestId,
        ...(messages.length > 1 ? { errors: { request: messages } } : {}),
      });
  }
}
