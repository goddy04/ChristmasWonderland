import { GameStatus } from "@prisma/client";
import { isRevealTimeReached, systemClock, type Clock } from "@/lib/clock/clock";
import { ConflictError } from "@/lib/errors/app-error";

export const MIN_PARTICIPANT_LIMIT = 3;
export const MAX_PARTICIPANT_LIMIT = 100;

const REVEAL_ELIGIBLE_PERSISTED_STATES: ReadonlySet<GameStatus> = new Set([
  GameStatus.ASSIGNMENTS_GENERATED,
  GameStatus.CONTRIBUTIONS_IN_PROGRESS,
  GameStatus.READY_FOR_REVEAL,
  GameStatus.REVEAL_AVAILABLE,
]);

const CONTRIBUTION_EDITABLE_EFFECTIVE_STATES: ReadonlySet<GameStatus> = new Set([
  GameStatus.ASSIGNMENTS_GENERATED,
  GameStatus.CONTRIBUTIONS_IN_PROGRESS,
  GameStatus.READY_FOR_REVEAL,
]);

export const ALLOWED_GAME_TRANSITIONS: Readonly<Record<GameStatus, readonly GameStatus[]>> = {
  [GameStatus.SETUP]: [GameStatus.REGISTRATION_OPEN, GameStatus.RESET],
  [GameStatus.REGISTRATION_OPEN]: [GameStatus.ASSIGNMENTS_GENERATED, GameStatus.RESET],
  [GameStatus.ASSIGNMENTS_GENERATED]: [
    GameStatus.CONTRIBUTIONS_IN_PROGRESS,
    GameStatus.READY_FOR_REVEAL,
    GameStatus.REVEAL_AVAILABLE,
    GameStatus.RESET,
  ],
  [GameStatus.CONTRIBUTIONS_IN_PROGRESS]: [
    GameStatus.READY_FOR_REVEAL,
    GameStatus.REVEAL_AVAILABLE,
    GameStatus.RESET,
  ],
  [GameStatus.READY_FOR_REVEAL]: [GameStatus.REVEAL_AVAILABLE, GameStatus.RESET],
  [GameStatus.REVEAL_AVAILABLE]: [GameStatus.RESET],
  [GameStatus.RESET]: [],
};

/**
 * Computes the authoritative effective game state using the server UTC clock.
 * Reveal automatically activates at or after revealAt ONLY once Secret Santa
 * assignments exist (never during SETUP, REGISTRATION_OPEN, or RESET).
 */
export function computeEffectiveGameStatus(
  persistedStatus: GameStatus,
  revealAt: Date | string | null | undefined,
  clock: Clock = systemClock
): GameStatus {
  if (
    REVEAL_ELIGIBLE_PERSISTED_STATES.has(persistedStatus) &&
    isRevealTimeReached(revealAt, clock)
  ) {
    return GameStatus.REVEAL_AVAILABLE;
  }

  return persistedStatus;
}

export function canTransitionGameStatus(from: GameStatus, to: GameStatus): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_GAME_TRANSITIONS[from].includes(to);
}

export function assertValidGameTransition(from: GameStatus, to: GameStatus): void {
  if (!canTransitionGameStatus(from, to)) {
    throw new ConflictError(`Invalid game state transition from ${from} to ${to}.`, "CONFLICT", {
      from,
      to,
    });
  }
}

export function hasAssignmentsGenerated(status: GameStatus): boolean {
  return REVEAL_ELIGIBLE_PERSISTED_STATES.has(status);
}

export function canRegisterParticipants(effectiveStatus: GameStatus): boolean {
  return effectiveStatus === GameStatus.REGISTRATION_OPEN;
}

export function canSubmitOrEditContribution(effectiveStatus: GameStatus): boolean {
  return CONTRIBUTION_EDITABLE_EFFECTIVE_STATES.has(effectiveStatus);
}

export function canOpenOwnOrnament(effectiveStatus: GameStatus): boolean {
  return effectiveStatus === GameStatus.REVEAL_AVAILABLE;
}

export function isValidParticipantLimit(limit: number): boolean {
  return (
    Number.isInteger(limit) && limit >= MIN_PARTICIPANT_LIMIT && limit <= MAX_PARTICIPANT_LIMIT
  );
}
