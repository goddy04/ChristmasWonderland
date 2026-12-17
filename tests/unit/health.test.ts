import { describe, expect, it } from "vitest";
import { createFixedClock } from "@/lib/clock/clock";
import { checkDatabaseHealth, type DatabasePingClient } from "@/lib/db/health";
import { ServiceUnavailableError } from "@/lib/errors/app-error";

describe("Database health check service (src/lib/db/health.ts)", () => {
  it("returns healthy connected payload with server UTC timestamp when query succeeds", async () => {
    const fixedClock = createFixedClock("2026-12-20T12:00:00.000Z");
    const mockClient: DatabasePingClient = {
      async $queryRawUnsafe() {
        return [{ "?column?": 1 }];
      },
    };

    const result = await checkDatabaseHealth({
      client: mockClient,
      clock: fixedClock,
    });

    expect(result).toEqual({
      status: "healthy",
      database: "connected",
      serverTime: "2026-12-20T12:00:00.000Z",
    });
  });

  it("throws sanitized ServiceUnavailableError without leaking connection string on DB error", async () => {
    const failingClient: DatabasePingClient = {
      async $queryRawUnsafe() {
        throw new Error(
          "Can't reach database server at postgresql://admin:TopSecret123@db.host:5432/cw"
        );
      },
    };

    let caught: unknown;
    try {
      await checkDatabaseHealth({ client: failingClient });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ServiceUnavailableError);
    const appErr = caught as ServiceUnavailableError;
    expect(appErr.statusCode).toBe(503);
    expect(appErr.code).toBe("DATABASE_UNAVAILABLE");
    expect(appErr.toPublicError()).toEqual({
      code: "DATABASE_UNAVAILABLE",
      message: "Service is temporarily unavailable.",
    });
    expect(JSON.stringify(appErr.toPublicError())).not.toContain("TopSecret123");
  });

  it("times out cleanly with ServiceUnavailableError when database hangs", async () => {
    const hangingClient: DatabasePingClient = {
      $queryRawUnsafe() {
        return new Promise(() => {
          // Intentionally never resolves to simulate hung DB socket
        });
      },
    };

    await expect(
      checkDatabaseHealth({ client: hangingClient, timeoutMs: 40 })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "DATABASE_UNAVAILABLE",
    });
  });
});
