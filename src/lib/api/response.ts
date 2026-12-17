import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  isAppError,
  RateLimitError,
  type ErrorCode,
  type SerializedAppError,
} from "@/lib/errors/app-error";
import { logger as defaultLogger, type Logger } from "@/lib/logging/logger";

export interface ApiSuccessResponse<T> {
  readonly ok: true;
  readonly data: T;
}

export interface ApiErrorResponse {
  readonly ok: false;
  readonly error: SerializedAppError;
}

export interface ApiSuccessOptions {
  readonly status?: number;
  readonly headers?: HeadersInit;
  readonly cacheControl?: string;
}

export function apiSuccess<T>(
  data: T,
  options: ApiSuccessOptions = {}
): NextResponse<ApiSuccessResponse<T>> {
  const headers = new Headers(options.headers);
  if (!headers.has("Cache-Control")) {
    headers.set("Cache-Control", options.cacheControl ?? "no-store");
  }

  return NextResponse.json(
    {
      ok: true as const,
      data,
    },
    {
      status: options.status ?? 200,
      headers,
    }
  );
}

export interface ApiErrorOptions {
  readonly logger?: Logger;
  readonly context?: Record<string, unknown>;
}

function buildErrorResponse(
  status: number,
  error: SerializedAppError,
  extraHeaders?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  const headers = new Headers({
    "Cache-Control": "no-store",
    ...extraHeaders,
  });

  return NextResponse.json(
    {
      ok: false as const,
      error,
    },
    { status, headers }
  );
}

export function apiError(
  error: unknown,
  options: ApiErrorOptions = {}
): NextResponse<ApiErrorResponse> {
  const log = options.logger ?? defaultLogger;

  if (isAppError(error)) {
    const payload = error.toPublicError();
    const extraHeaders =
      error instanceof RateLimitError
        ? { "Retry-After": String(error.retryAfterSeconds) }
        : undefined;

    if (error.statusCode >= 500) {
      log.error("api.error.server", {
        ...options.context,
        statusCode: error.statusCode,
        code: error.code,
        error,
      });
    } else {
      log.warn("api.error.client", {
        ...options.context,
        statusCode: error.statusCode,
        code: error.code,
      });
    }

    return buildErrorResponse(error.statusCode, payload, extraHeaders);
  }

  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "_root";
      const existing = fieldErrors[key] ?? [];
      existing.push(issue.message);
      fieldErrors[key] = existing;
    }

    log.warn("api.error.validation", {
      ...options.context,
      code: "VALIDATION_ERROR",
      issueCount: error.issues.length,
    });

    return buildErrorResponse(400, {
      code: "VALIDATION_ERROR",
      message: "Please check the submitted fields and try again.",
      details: { fieldErrors },
    });
  }

  log.error("api.error.unexpected", {
    ...options.context,
    code: "INTERNAL_SERVER_ERROR" satisfies ErrorCode,
    error,
  });

  return buildErrorResponse(500, {
    code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred. Please try again.",
  });
}

export function withApiErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<NextResponse>,
  context?: Record<string, unknown>
): (...args: TArgs) => Promise<NextResponse> {
  return async (...args: TArgs): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      return apiError(error, { context });
    }
  };
}
