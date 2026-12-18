import { GameStatus, Prisma, type PrismaClient } from "@prisma/client";

export interface LockedGameRow {
  readonly id: string;
  readonly participantLimit: number | null;
  readonly revealAt: Date | null;
  readonly adminTimezone: string;
  readonly status: GameStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly resetAt: Date | null;
}

interface RawLockedGameRow {
  readonly id: string;
  readonly participant_limit: number | null;
  readonly reveal_at: Date | null;
  readonly admin_timezone: string;
  readonly status: GameStatus;
  readonly created_at: Date;
  readonly updated_at: Date;
  readonly reset_at: Date | null;
}

/**
 * Acquires a PostgreSQL row-level exclusive lock (FOR UPDATE) on the single
 * active (non-RESET) game row inside an active transaction, serializing
 * concurrent registrations, contribution submissions, and resets.
 */
export async function lockActiveGameRow(
  tx: Prisma.TransactionClient
): Promise<LockedGameRow | null> {
  const rows = await tx.$queryRaw<RawLockedGameRow[]>`
    SELECT
      id,
      participant_limit,
      reveal_at,
      admin_timezone,
      status,
      created_at,
      updated_at,
      reset_at
    FROM games
    WHERE status <> 'RESET'::game_status
    FOR UPDATE
  `;

  const row = rows[0];
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    participantLimit: row.participant_limit,
    revealAt: row.reveal_at,
    adminTimezone: row.admin_timezone,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resetAt: row.reset_at,
  };
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const record = error as { code?: unknown; message?: unknown };
  if (record.code === "P2034") {
    return true;
  }

  if (
    typeof record.message === "string" &&
    (record.message.includes("40001") ||
      record.message.includes("40P01") ||
      record.message.toLowerCase().includes("could not serialize access"))
  ) {
    return true;
  }

  return false;
}

export async function withSerializableRetry<T>(
  prisma: PrismaClient,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 8
): Promise<T> {
  let attempt = 0;

  while (true) {
    attempt += 1;
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 15000,
      });
    } catch (error) {
      if (attempt < maxAttempts && isSerializationFailure(error)) {
        const jitterMs = Math.floor(Math.random() * 20);
        await new Promise((resolve) => setTimeout(resolve, 15 * attempt + jitterMs));
        continue;
      }
      throw error;
    }
  }
}
