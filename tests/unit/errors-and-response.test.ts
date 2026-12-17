import { describe, expect, it } from "vitest";
import { z } from "zod";
import { apiError, apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors/app-error";
import { createLogger, type LogEntry } from "@/lib/logging/logger";

describe("AppError hierarchy & API response envelope", () => {
  it("formats apiSuccess with standard ok envelope and default Cache-Control: no-store", async () => {
    const response = apiSuccess({ participantCount: 5 }, { status: 201 });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({
      ok: true,
      data: { participantCount: 5 },
    });
  });

  it("allows custom Cache-Control on cacheable public catalogue endpoints", () => {
    const response = apiSuccess({ designs: [] }, { cacheControl: "public, max-age=300" });
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  });

  it("maps domain AppError subclasses to exact HTTP status codes and public error payloads", async () => {
    const logs: LogEntry[] = [];
    const testLogger = createLogger({
      level: "debug",
      sink: (entry) => logs.push(entry),
    });

    const cases = [
      { err: new ValidationError("Invalid name"), status: 400, code: "VALIDATION_ERROR" },
      {
        err: new UnauthorizedError("Login required", "ADMIN_UNAUTHORIZED"),
        status: 401,
        code: "ADMIN_UNAUTHORIZED",
      },
      {
        err: new ForbiddenError("Not yours", "ORNAMENT_ACCESS_DENIED"),
        status: 403,
        code: "ORNAMENT_ACCESS_DENIED",
      },
      {
        err: new NotFoundError("Missing", "PARTICIPANT_NOT_FOUND"),
        status: 404,
        code: "PARTICIPANT_NOT_FOUND",
      },
      {
        err: new ConflictError("Duplicate", "DUPLICATE_PARTICIPANT_NAME"),
        status: 409,
        code: "DUPLICATE_PARTICIPANT_NAME",
      },
      { err: new ServiceUnavailableError(), status: 503, code: "DATABASE_UNAVAILABLE" },
    ];

    for (const c of cases) {
      const res = apiError(c.err, { logger: testLogger });
      const body = await res.json();
      expect(res.status).toBe(c.status);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe(c.code);
    }

    expect(logs.length).toBe(cases.length);
  });

  it("includes Retry-After header for RateLimitError", async () => {
    const silentLogger = createLogger({ sink: () => undefined });
    const res = apiError(new RateLimitError(45), { logger: silentLogger });
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("45");
    expect(body.error.code).toBe("RATE_LIMITED");
  });

  it("converts ZodError into sanitized 400 VALIDATION_ERROR with fieldErrors", async () => {
    const silentLogger = createLogger({ sink: () => undefined });
    const schema = z.object({ name: z.string().min(2, "Name must be at least 2 characters") });
    const parsed = schema.safeParse({ name: "A" });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const res = apiError(parsed.error, { logger: silentLogger });
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.fieldErrors.name).toContain("Name must be at least 2 characters");
  });

  it("never leaks internal SQL, secrets, or stack traces for unexpected 500 errors", async () => {
    const logs: string[] = [];
    const testLogger = createLogger({
      level: "debug",
      sink: (_entry, json) => logs.push(json),
    });

    const rawDbError = new Error(
      "Query failed on postgresql://admin:SuperSecretPass@db.host/prod: SELECT * FROM contributions"
    );
    const res = apiError(rawDbError, { logger: testLogger });
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred. Please try again.",
      },
    });
    expect(JSON.stringify(body)).not.toContain("SuperSecretPass");
    expect(JSON.stringify(body)).not.toContain("SELECT");
    expect(logs[0]).not.toContain("SuperSecretPass");
    expect(logs[0]).toContain("postgresql://[REDACTED]@db.host/prod");
  });

  it("masks non-exposed AppError instances and wraps handlers cleanly via withApiErrorHandling", async () => {
    const handler = withApiErrorHandling(async () => {
      throw new AppError({
        statusCode: 500,
        code: "INTERNAL_SERVER_ERROR",
        message: "Sensitive internal failure detail",
        expose: false,
      });
    });

    const res = await handler();
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error.message).toBe("An unexpected error occurred. Please try again.");
    expect(body.error.message).not.toContain("Sensitive internal failure detail");
  });
});
