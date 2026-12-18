import { GameStatus, type PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
import { ConflictError, ValidationError } from "@/lib/errors/app-error";
import { isValidIanaTimeZone } from "@/lib/time/timezone";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import {
  assertValidGameTransition,
  computeEffectiveGameStatus,
  hasAssignmentsGenerated,
  isValidParticipantLimit,
  MAX_PARTICIPANT_LIMIT,
  MIN_PARTICIPANT_LIMIT,
} from "@/services/game/state-machine";

export interface AdminGameSummary {
  readonly gameId: string;
  readonly status: GameStatus;
  readonly effectiveStatus: GameStatus;
  readonly participantLimit: number | null;
  readonly registeredCount: number;
  readonly assignmentsGenerated: boolean;
  readonly completedContributionsCount: number;
  readonly draftContributionsCount: number;
  readonly revealAt: string | null;
  readonly adminTimezone: string;
  readonly isRevealAvailable: boolean;
  readonly serverTime: string;
}

export interface AdminGameServiceOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

export interface ConfigureGameInput {
  readonly participantLimit: number;
  readonly revealAt: string;
  readonly adminTimezone: string;
}

/**
 * Returns administrator-visible aggregate game configuration and progress.
 * Strictly excludes participant names, Secret Santa assignments, aliases, and private messages.
 */
export async function getAdminGameSummary(
  options: AdminGameServiceOptions = {}
): Promise<AdminGameSummary> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const game = await getOrCreateActiveGame(prisma);

  const [registeredCount, completedContributionsCount, draftContributionsCount] = await Promise.all(
    [
      prisma.participant.count({ where: { gameId: game.id } }),
      prisma.contribution.count({
        where: { gameId: game.id, submittedAt: { not: null } },
      }),
      prisma.contribution.count({
        where: { gameId: game.id, submittedAt: null },
      }),
    ]
  );

  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);

  return {
    gameId: game.id,
    status: game.status,
    effectiveStatus,
    participantLimit: game.participantLimit,
    registeredCount,
    assignmentsGenerated: hasAssignmentsGenerated(game.status),
    completedContributionsCount,
    draftContributionsCount,
    revealAt: game.revealAt ? game.revealAt.toISOString() : null,
    adminTimezone: game.adminTimezone,
    isRevealAvailable: effectiveStatus === GameStatus.REVEAL_AVAILABLE,
    serverTime: clock.nowIso(),
  };
}

/**
 * Validates and persists dynamic game configuration inside a Serializable
 * PostgreSQL transaction holding an exclusive row lock on the active game.
 *
 * State rules:
 * - SETUP -> REGISTRATION_OPEN (requires valid participantLimit 3..100 & future UTC revealAt)
 * - REGISTRATION_OPEN -> REGISTRATION_OPEN (participantLimit must be strictly greater than
 *   already-registered count when participants exist; revealAt must be in the future)
 * - Post-assignment pre-reveal states -> participantLimit locked (409 PARTICIPANT_LIMIT_LOCKED);
 *   revealAt & adminTimezone may be updated prior to reveal activation
 * - REVEAL_AVAILABLE -> configuration locked (409 REVEAL_ALREADY_STARTED)
 */
export async function configureActiveGame(
  input: ConfigureGameInput,
  options: AdminGameServiceOptions = {}
): Promise<AdminGameSummary> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  if (!isValidParticipantLimit(input.participantLimit)) {
    throw new ValidationError(
      `Participant count must be a whole number between ${MIN_PARTICIPANT_LIMIT} and ${MAX_PARTICIPANT_LIMIT}.`,
      {
        field: "participantLimit",
        min: MIN_PARTICIPANT_LIMIT,
        max: MAX_PARTICIPANT_LIMIT,
      }
    );
  }

  const trimmedTimezone = input.adminTimezone.trim();
  if (!isValidIanaTimeZone(trimmedTimezone)) {
    throw new ValidationError(
      "Please select a valid IANA timezone (for example, UTC or Asia/Kolkata).",
      {
        field: "adminTimezone",
      }
    );
  }

  const revealDate = new Date(input.revealAt);
  if (Number.isNaN(revealDate.getTime())) {
    throw new ValidationError("Reveal date and time must be a valid ISO 8601 UTC timestamp.", {
      field: "revealAt",
    });
  }

  // Ensure an active game row exists before acquiring FOR UPDATE lock
  await getOrCreateActiveGame(prisma);

  return withSerializableRetry(prisma, async (tx) => {
    const locked = await lockActiveGameRow(tx);
    if (!locked) {
      throw new ConflictError("No active game is available to configure.");
    }

    const currentEffectiveStatus = computeEffectiveGameStatus(
      locked.status,
      locked.revealAt,
      clock
    );

    if (currentEffectiveStatus === GameStatus.REVEAL_AVAILABLE) {
      throw new ConflictError(
        "Game configuration cannot be modified after Christmas reveal has started. Reset the game to configure a new event.",
        "REVEAL_ALREADY_STARTED"
      );
    }

    const [registeredCount, completedContributionsCount, draftContributionsCount] =
      await Promise.all([
        tx.participant.count({ where: { gameId: locked.id } }),
        tx.contribution.count({
          where: { gameId: locked.id, submittedAt: { not: null } },
        }),
        tx.contribution.count({
          where: { gameId: locked.id, submittedAt: null },
        }),
      ]);

    const nowMs = clock.nowMs();
    let nextStatus = locked.status;

    if (locked.status === GameStatus.SETUP) {
      if (revealDate.getTime() <= nowMs) {
        throw new ValidationError("Reveal date and time must be set in the future.", {
          field: "revealAt",
          serverTime: clock.nowIso(),
        });
      }

      assertValidGameTransition(locked.status, GameStatus.REGISTRATION_OPEN);
      nextStatus = GameStatus.REGISTRATION_OPEN;
    } else if (locked.status === GameStatus.REGISTRATION_OPEN) {
      if (revealDate.getTime() <= nowMs) {
        throw new ValidationError("Reveal date and time must be set in the future.", {
          field: "revealAt",
          serverTime: clock.nowIso(),
        });
      }

      if (registeredCount > 0 && input.participantLimit <= registeredCount) {
        throw new ConflictError(
          `Participant limit must be greater than the ${registeredCount} participant(s) already registered while registration is open.`,
          "INVALID_PARTICIPANT_LIMIT",
          {
            registeredCount,
            requestedLimit: input.participantLimit,
          }
        );
      }
    } else if (hasAssignmentsGenerated(locked.status)) {
      if (locked.participantLimit !== input.participantLimit) {
        throw new ConflictError(
          "Participant count is locked once Secret Santa assignments have been generated.",
          "PARTICIPANT_LIMIT_LOCKED",
          {
            lockedParticipantLimit: locked.participantLimit,
            requestedLimit: input.participantLimit,
          }
        );
      }
    } else {
      throw new ConflictError(`Game cannot be configured while in status ${locked.status}.`);
    }

    const updated = await tx.game.update({
      where: { id: locked.id },
      data: {
        participantLimit: input.participantLimit,
        revealAt: revealDate,
        adminTimezone: trimmedTimezone,
        status: nextStatus,
      },
      select: {
        id: true,
        status: true,
        participantLimit: true,
        revealAt: true,
        adminTimezone: true,
      },
    });

    const nextEffectiveStatus = computeEffectiveGameStatus(updated.status, updated.revealAt, clock);

    return {
      gameId: updated.id,
      status: updated.status,
      effectiveStatus: nextEffectiveStatus,
      participantLimit: updated.participantLimit,
      registeredCount,
      assignmentsGenerated: hasAssignmentsGenerated(updated.status),
      completedContributionsCount,
      draftContributionsCount,
      revealAt: updated.revealAt ? updated.revealAt.toISOString() : null,
      adminTimezone: updated.adminTimezone,
      isRevealAvailable: nextEffectiveStatus === GameStatus.REVEAL_AVAILABLE,
      serverTime: clock.nowIso(),
    };
  });
}
