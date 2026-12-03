/**
 * Error taxonomy.
 *
 * Every error the API returns carries one of these codes. Clients switch on the code,
 * never on the message — messages are translated and may change; codes are contract.
 *
 * Stack traces are never exposed to clients (docs/ARCHITECTURE.md §11).
 */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTHENTICATION_REQUIRED: 'AUTHENTICATION_REQUIRED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INVENTORY_UNAVAILABLE: 'INVENTORY_UNAVAILABLE',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  TICKET_ALREADY_USED: 'TICKET_ALREADY_USED',
  RATE_LIMITED: 'RATE_LIMITED',
  /**
   * A dependency this request needed is not answering.
   *
   * Distinct from INTERNAL_ERROR because it is not the caller's request that is at fault
   * and retrying later is the right response, and distinct from VALIDATION_ERROR because
   * blaming the caller's input for an outage is how an editor comes to believe their own
   * file was broken.
   */
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  /**
   * Google and Apple sign-in on a server with no Firebase project configured.
   *
   * Its own code rather than SERVICE_UNAVAILABLE because nothing is down and retrying will
   * not help: this way in is simply not switched on here, and the honest thing for the app
   * to say is "use your email address", not "try again".
   */
  SOCIAL_SIGN_IN_UNAVAILABLE: 'SOCIAL_SIGN_IN_UNAVAILABLE',
  /**
   * A Firebase ID token that did not verify — a bad signature, another project's token, an
   * expired one, or one from a provider this API does not accept.
   *
   * One code for every reason. The caller can do the same thing about all of them, which is
   * sign in with the provider again, and the specific reason is logged server-side, where it
   * helps somebody, rather than handed to whoever sent the token.
   */
  INVALID_SOCIAL_TOKEN: 'INVALID_SOCIAL_TOKEN',
  /**
   * A social sign-in that would create an account with no way to reach its owner: the
   * provider shared no verified email address and no phone number. The database refuses
   * such an account outright (`chk_users_has_identifier`); this says why, in a form the app
   * can act on.
   */
  SOCIAL_EMAIL_REQUIRED: 'SOCIAL_EMAIL_REQUIRED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  AUTHENTICATION_REQUIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVENTORY_UNAVAILABLE: 409,
  TICKET_ALREADY_USED: 409,
  PAYMENT_FAILED: 402,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  SOCIAL_SIGN_IN_UNAVAILABLE: 503,
  INVALID_SOCIAL_TOKEN: 401,
  SOCIAL_EMAIL_REQUIRED: 422,
  INTERNAL_ERROR: 500,
};

/** The wire format for every error response. */
export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    /** Field-level detail for VALIDATION_ERROR. Never contains internal state. */
    details?: unknown;
    /** Correlates a user-reported failure with server logs. */
    requestId?: string;
  };
}

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }

  get status(): number {
    return ERROR_STATUS[this.code];
  }

  static notFound(what: string): AppError {
    return new AppError(ErrorCode.NOT_FOUND, `${what} not found`);
  }

  static forbidden(message = 'You do not have permission to perform this action'): AppError {
    return new AppError(ErrorCode.FORBIDDEN, message);
  }

  static unauthenticated(message = 'Authentication required'): AppError {
    return new AppError(ErrorCode.AUTHENTICATION_REQUIRED, message);
  }

  static conflict(message: string): AppError {
    return new AppError(ErrorCode.CONFLICT, message);
  }

  static validation(message: string, details?: unknown): AppError {
    return new AppError(ErrorCode.VALIDATION_ERROR, message, details);
  }

  static unavailable(message: string): AppError {
    return new AppError(ErrorCode.SERVICE_UNAVAILABLE, message);
  }
}
