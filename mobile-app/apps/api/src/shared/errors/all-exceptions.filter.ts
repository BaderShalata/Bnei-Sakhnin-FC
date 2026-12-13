import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { AppError, ErrorCode, type ApiErrorBody } from './error-codes';

/**
 * Converts every thrown value into the error taxonomy.
 *
 * The important property: an unexpected exception becomes a generic INTERNAL_ERROR to the
 * client, with the detail logged server-side against a request id. Stack traces, SQL
 * fragments, and internal paths never cross the boundary — they are reconnaissance.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers['x-request-id'] as string | undefined) ?? undefined;

    const { status, body } = this.toResponse(exception, requestId);

    if (status >= 500) {
      this.logger.error(
        { err: exception, requestId, path: request.url, method: request.method },
        'Unhandled exception',
      );
    } else {
      this.logger.warn(
        { code: body.error.code, requestId, path: request.url, method: request.method },
        body.error.message,
      );
    }

    response.status(status).json(body);
  }

  private toResponse(
    exception: unknown,
    requestId: string | undefined,
  ): { status: number; body: ApiErrorBody } {
    if (exception instanceof AppError) {
      return {
        status: exception.status,
        body: {
          error: {
            code: exception.code,
            message: exception.message,
            ...(exception.details !== undefined ? { details: exception.details } : {}),
            ...(requestId ? { requestId } : {}),
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const message =
        typeof payload === 'string'
          ? payload
          : ((payload as { message?: string | string[] }).message ?? exception.message);

      return {
        status,
        body: {
          error: {
            code: this.codeForStatus(status),
            message: Array.isArray(message) ? message.join('; ') : message,
            ...(Array.isArray(message) ? { details: message } : {}),
            ...(requestId ? { requestId } : {}),
          },
        },
      };
    }

    // A request body larger than the parser accepts. Express's body parser throws a
    // PayloadTooLargeError that is not a Nest HttpException, so without this it fell to
    // the catch-all below and came back as a 500: an editor pasting a long trilingual
    // article was told "an unexpected error occurred", lost the draft, and left an
    // unhandled-exception entry in the log that reads like a server bug.
    //
    // Checked against the error the parser actually throws (`type: 'entity.too.large'`,
    // `status: 413`) rather than against what the documentation implies.
    if (
      typeof exception === 'object' &&
      exception !== null &&
      (exception as { type?: string }).type === 'entity.too.large'
    ) {
      return {
        status: 413,
        body: {
          error: {
            code: ErrorCode.VALIDATION_ERROR,
            message:
              'That is larger than the API accepts. Split it up, or attach large content as media rather than text.',
            ...(requestId ? { requestId } : {}),
          },
        },
      };
    }

    // A malformed identifier in the path is the caller's mistake, not ours. Prisma
    // raises P2023 when it cannot parse a UUID, and without this branch that surfaced as
    // a 500: `GET /football/matches/not-a-uuid` returned "An unexpected error occurred"
    // and logged an unhandled exception. Every bot probing a guessed path did the same,
    // which buries real errors in the log it is supposed to make visible.
    //
    // The message deliberately does not echo the value back — a 400 that reflects
    // attacker-controlled input into a response body is a small XSS surface for anything
    // that renders errors as HTML.
    if (
      exception instanceof Prisma.PrismaClientKnownRequestError &&
      exception.code === 'P2023'
    ) {
      return {
        status: 400,
        body: {
          error: {
            code: ErrorCode.VALIDATION_ERROR,
            message: 'That identifier is not valid.',
            ...(requestId ? { requestId } : {}),
          },
        },
      };
    }

    // Anything else is a bug. Say nothing useful to the caller.
    return {
      status: 500,
      body: {
        error: {
          code: ErrorCode.INTERNAL_ERROR,
          message: 'An unexpected error occurred',
          ...(requestId ? { requestId } : {}),
        },
      },
    };
  }

  private codeForStatus(status: number): ErrorCode {
    switch (status) {
      case 400:
        return ErrorCode.VALIDATION_ERROR;
      case 401:
        return ErrorCode.AUTHENTICATION_REQUIRED;
      case 403:
        return ErrorCode.FORBIDDEN;
      case 404:
        return ErrorCode.NOT_FOUND;
      case 409:
        return ErrorCode.CONFLICT;
      case 429:
        return ErrorCode.RATE_LIMITED;
      default:
        return ErrorCode.INTERNAL_ERROR;
    }
  }
}
