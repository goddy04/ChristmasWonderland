import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { ServiceUnavailableError } from "@/lib/errors/app-error";

export interface DatabasePingClient {
  $queryRawUnsafe(query: string): Promise<unknown>;
}

export interface HealthCheckResult {
  readonly status: "healthy";
  readonly database: "connected";
  readonly serverTime: string;
}

export interface CheckDatabaseHealthOptions {
  readonly client?: DatabasePingClient;
  readonly clock?: Clock;
  readonly timeoutMs?: number;
}

const DEFAULT_HEALTH_TIMEOUT_MS = 5000;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Database health check timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function checkDatabaseHealth(
  options: CheckDatabaseHealthOptions = {}
): Promise<HealthCheckResult> {
  const clock = options.clock ?? systemClock;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS;

  try {
    const client = options.client ?? getPrismaClient();
    await withTimeout(client.$queryRawUnsafe("SELECT 1"), timeoutMs);

    return {
      status: "healthy",
      database: "connected",
      serverTime: clock.nowIso(),
    };
  } catch (error) {
    throw new ServiceUnavailableError(
      "Service is temporarily unavailable.",
      "DATABASE_UNAVAILABLE",
      error
    );
  }
}
