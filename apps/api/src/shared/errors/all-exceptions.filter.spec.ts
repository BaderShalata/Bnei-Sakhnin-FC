import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { AllExceptionsFilter } from './all-exceptions.filter';
import { AppError, ErrorCode } from './error-codes';

/**
 * How a thrown value becomes a response.
 *
 * The cases that matter are the ones nobody threw deliberately. Two of them reached a
 * supporter as a 500 with "an unexpected error occurred":
 *
 *   - a request body over the parser's limit, so an editor pasting a long trilingual
 *     article lost the draft and left an unhandled-exception entry that reads like a
 *     server bug;
 *   - a malformed identifier in a path, so every bot probing a guessed URL logged the
 *     same, burying real errors in the log that exists to surface them.
 *
 * Both are the caller's mistake and both now say so.
 */
function capture(exception: unknown): { status: number; body: unknown } {
  let status = 0;
  let body: unknown;
  const response = {
    status: (s: number) => {
      status = s;
      return { json: (b: unknown) => (body = b) };
    },
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ headers: {}, url: '/api/v1/thing', method: 'POST' }),
    }),
  };

  const filter = new AllExceptionsFilter();
  // The filter logs; the test does not need to read it.
  vi.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  vi.spyOn(filter['logger'], 'warn').mockImplementation(() => undefined);

  filter.catch(exception, host as never);
  return { status, body };
}

const codeOf = (body: unknown) => (body as { error: { code: string } }).error.code;
const messageOf = (body: unknown) => (body as { error: { message: string } }).error.message;

describe('AllExceptionsFilter', () => {
  it('turns an over-large body into a 413 that says what to do', () => {
    // Shaped like what body-parser actually throws, checked against the real error rather
    // than what the documentation implies: `type: 'entity.too.large'`.
    const { status, body } = capture(
      Object.assign(new Error('request entity too large'), {
        type: 'entity.too.large',
        status: 413,
      }),
    );

    expect(status).toBe(413);
    expect(codeOf(body)).toBe(ErrorCode.VALIDATION_ERROR);
    expect(messageOf(body)).toMatch(/larger than the API accepts/);
  });

  it('turns a malformed identifier into a 400, not a server error', () => {
    const { status, body } = capture(
      new Prisma.PrismaClientKnownRequestError('Inconsistent column data', {
        code: 'P2023',
        clientVersion: 'test',
      }),
    );

    expect(status).toBe(400);
    expect(codeOf(body)).toBe(ErrorCode.VALIDATION_ERROR);
    // The value is deliberately not echoed back: a 400 reflecting attacker-controlled
    // input is a small XSS surface for anything that renders errors as HTML.
    expect(messageOf(body)).toBe('That identifier is not valid.');
  });

  it('passes an AppError through with its own status and code', () => {
    const { status, body } = capture(AppError.conflict('Someone already has that slug'));

    expect(status).toBe(409);
    expect(codeOf(body)).toBe(ErrorCode.CONFLICT);
    expect(messageOf(body)).toBe('Someone already has that slug');
  });

  it('says nothing useful about an unexpected exception', () => {
    // The property that matters most here. Stack traces, SQL fragments and internal paths
    // are reconnaissance; they belong in the log, against a request id, and nowhere else.
    const { status, body } = capture(
      new Error('connect ECONNREFUSED 10.0.0.7:5432 while running SELECT * FROM users'),
    );

    expect(status).toBe(500);
    expect(codeOf(body)).toBe(ErrorCode.INTERNAL_ERROR);
    expect(messageOf(body)).toBe('An unexpected error occurred');
    expect(JSON.stringify(body)).not.toMatch(/ECONNREFUSED|SELECT|10\.0\.0\.7/);
  });

  it('keeps a Nest HttpException at its own status', () => {
    const { status, body } = capture(new HttpException('Nope', 403));

    expect(status).toBe(403);
    expect(codeOf(body)).toBe(ErrorCode.FORBIDDEN);
  });
});
