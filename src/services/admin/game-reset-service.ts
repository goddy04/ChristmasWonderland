import { GameStatus, type PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
import { AppError, ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import type { AdminGameSummary } from "@/services/admin/game-config-service";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import { assertValidGameTransition } from "@/services/game/state-machine";

export const RESET_CONFIRMATION_PHRASE = "RESET CHRISTMAS WONDERLAND";

export interface ResetGameInput {
  readonly confirmReset: unknown;
  readonly confirmationPhrase: unknown;
}

export interface ResetGameResult {
  readonly previousGameId: string;
  readonly newGameId: string;
  readonly status: "SETUP";
  readonly resetAt: string;
  readonly game: AdminGameSummary;
}

export interface ResetGameOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
  /** Optional internal hook for rollback verification tests. */
  readonly beforeCommitHook?: () => Promise<void> | void;
}

/**
 * Confirmation-gated, Serializable transactional full game reset.
 *
 * Atomically:
 * 1. Locks the active non-RESET game row (`SELECT ... FOR UPDATE`).
 * 2. Deletes all contributions, assignments, and participants of the active game.
 * 3. Marks the old game `RESET` with `resetAt = serverNow`.
 * 4. Creates a brand-new active `SETUP` game preserving `adminTimezone`.
 * 5. Leaves `ornament_designs`, `administrators`, and `admin_sessions` untouched.
 */
export async function resetActiveGame(
  input: ResetGameInput,
  options: ResetGameOptions = {}
): Promise<ResetGameResult> {
  if (
    input.confirmReset !== true ||
    typeof input.confirmationPhrase !== "string" ||
    input.confirmationPhrase.trim() !== RESET_CONFIRMATION_PHRASE
  ) {
    throw new ValidationError(
      `To reset the game, confirm reset and type "${RESET_CONFIRMATION_PHRASE}" exactly.`,
      { requiredPhrase: RESET_CONFIRMATION_PHRASE },
      "CONFIRMATION_REQUIRED"
    );
  }

  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  await getOrCreateActiveGame(prisma);

  try {
    const result = await withSerializableRetry(prisma, async (tx) => {
      const locked = await lockActiveGameRow(tx);
      if (!locked) {
        throw new AppError({
          statusCode: 500,
          code: "RESET_FAILED",
          message: "No active game was found to reset.",
          expose: false,
        });
      }

      assertValidGameTransition(locked.status, GameStatus.RESET);
      const resetAt = clock.now();

      // Explicitly purge all active-game participant data
      await tx.contribution.deleteMany({ where: { gameId: locked.id } });
      await tx.assignment.deleteMany({ where: { gameId: locked.id } });
      await tx.participant.deleteMany({ where: { gameId: locked.id } });

      // Mark previous game RESET first so partial unique index uq_games_single_active permits the new row
      await tx.game.update({
        where: { id: locked.id },
        data: {
          status: GameStatus.RESET,
          resetAt,
        },
      });

      if (options.beforeCommitHook) {
        await options.beforeCommitHook();
      }

      const freshGame = await tx.game.create({
        data: {
          status: GameStatus.SETUP,
          participantLimit: null,
          revealAt: null,
          adminTimezone: locked.adminTimezone || "UTC",
        },
        select: {
          id: true,
          status: true,
          participantLimit: true,
          revealAt: true,
          adminTimezone: true,
        },
      });

      const gameSummary: AdminGameSummary = {
        gameId: freshGame.id,
        status: freshGame.status,
        effectiveStatus: freshGame.status,
        participantLimit: null,
        registeredCount: 0,
        assignmentsGenerated: false,
        completedContributionsCount: 0,
        draftContributionsCount: 0,
        revealAt: null,
        adminTimezone: freshGame.adminTimezone,
        isRevealAvailable: false,
        serverTime: resetAt.toISOString(),
      };

      return {
        previousGameId: locked.id,
        newGameId: freshGame.id,
        status: "SETUP" as const,
        resetAt: resetAt.toISOString(),
        game: gameSummary,
      };
    });

    logger.info("admin.game.reset", {
      previousGameId: result.previousGameId,
      newGameId: result.newGameId,
      resetAt: result.resetAt,
    });

    return result;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError({
      statusCode: 500,
      code: "RESET_FAILED",
      message: "Game reset failed safely and was rolled back.",
      expose: true,
      cause: error,
    });
  }
}
