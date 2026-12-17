export type ErrorCode =
  | "VALIDATION_ERROR"
  | "MISSING_PARTICIPANT_IDENTITY"
  | "INVALID_ORNAMENT_ID"
  | "CONFIRMATION_REQUIRED"
  | "UNAUTHORIZED"
  | "ADMIN_UNAUTHORIZED"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "ORNAMENT_ACCESS_DENIED"
  | "REVEAL_NOT_AVAILABLE"
  | "CSRF_REJECTED"
  | "NOT_FOUND"
  | "PARTICIPANT_NOT_FOUND"
  | "CONTRIBUTION_NOT_FOUND"
  | "ORNAMENT_DESIGN_NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "CONFLICT"
  | "GAME_NOT_CONFIGURED"
  | "REGISTRATION_CLOSED"
  | "DUPLICATE_PARTICIPANT_NAME"
  | "ASSIGNMENTS_NOT_READY"
  | "CONTRIBUTION_ALREADY_EXISTS"
  | "REVEAL_ALREADY_STARTED"
  | "PARTICIPANT_LIMIT_LOCKED"
  | "INVALID_PARTICIPANT_LIMIT"
  | "RATE_LIMITED"
  | "DATABASE_UNAVAILABLE"
  | "RESET_FAILED"
  | "INTERNAL_SERVER_ERROR";

export interface SerializedAppError {
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export interface AppErrorOptions {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
  readonly expose?: boolean;
  readonly cause?: unknown;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;
  public readonly expose: boolean;

  constructor(options: AppErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
    this.expose = options.expose ?? options.statusCode < 500;
  }

  public toPublicError(): SerializedAppError {
    if (!this.expose) {
      return {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred. Please try again.",
      };
    }

    return this.details
      ? { code: this.code, message: this.message, details: this.details }
      : { code: this.code, message: this.message };
  }
}

export class ValidationError extends AppError {
  constructor(
    message = "The request contains invalid data.",
    details?: Record<string, unknown>,
    code: ErrorCode = "VALIDATION_ERROR"
  ) {
    super({ statusCode: 400, code, message, details, expose: true });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = "Authentication is required.",
    code: ErrorCode = "UNAUTHORIZED",
    details?: Record<string, unknown>
  ) {
    super({ statusCode: 401, code, message, details, expose: true });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "You do not have permission to perform this action.",
    code: ErrorCode = "FORBIDDEN",
    details?: Record<string, unknown>
  ) {
    super({ statusCode: 403, code, message, details, expose: true });
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = "The requested resource was not found.",
    code: ErrorCode = "NOT_FOUND",
    details?: Record<string, unknown>
  ) {
    super({ statusCode: 404, code, message, details, expose: true });
  }
}

export class ConflictError extends AppError {
  constructor(
    message = "The request conflicts with the current game state.",
    code: ErrorCode = "CONFLICT",
    details?: Record<string, unknown>
  ) {
    super({ statusCode: 409, code, message, details, expose: true });
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds = 60,
    message = "Too many requests. Please wait a moment before trying again."
  ) {
    const safeRetry = Math.max(1, Math.ceil(retryAfterSeconds));
    super({
      statusCode: 429,
      code: "RATE_LIMITED",
      message,
      details: { retryAfterSeconds: safeRetry },
      expose: true,
    });
    this.retryAfterSeconds = safeRetry;
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    message = "Service is temporarily unavailable.",
    code: ErrorCode = "DATABASE_UNAVAILABLE",
    cause?: unknown
  ) {
    super({ statusCode: 503, code, message, expose: true, cause });
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
