import { describe, expect, it } from "vitest";
import { GameStatus } from "@prisma/client";
import { createFixedClock } from "@/lib/clock/clock";
import { ConflictError } from "@/lib/errors/app-error";
import {
  assertValidGameTransition,
  canOpenOwnOrnament,
  canRegisterParticipants,
  canSubmitOrEditContribution,
  canTransitionGameStatus,
  computeEffectiveGameStatus,
  isValidParticipantLimit,
} from "@/services/game/state-machine";

describe("Core Game State Machine (src/services/game/state-machine.ts)", () => {
  const revealAt = new Date("2026-12-25T18:30:00.000Z");

  it("derives REVEAL_AVAILABLE automatically at or after revealAt once assignments exist", () => {
    const beforeClock = createFixedClock("2026-12-25T18:29:59.999Z");
    const exactClock = createFixedClock("2026-12-25T18:30:00.000Z");
    const afterClock = createFixedClock("2026-12-26T00:00:00.000Z");

    for (const status of [
      GameStatus.ASSIGNMENTS_GENERATED,
      GameStatus.CONTRIBUTIONS_IN_PROGRESS,
      GameStatus.READY_FOR_REVEAL,
    ]) {
      expect(computeEffectiveGameStatus(status, revealAt, beforeClock)).toBe(status);
      expect(computeEffectiveGameStatus(status, revealAt, exactClock)).toBe(
        GameStatus.REVEAL_AVAILABLE
      );
      expect(computeEffectiveGameStatus(status, revealAt, afterClock)).toBe(
        GameStatus.REVEAL_AVAILABLE
      );
    }
  });

  it("never derives REVEAL_AVAILABLE during SETUP, REGISTRATION_OPEN, or RESET even after revealAt", () => {
    const pastRevealClock = createFixedClock("2026-12-27T00:00:00.000Z");

    expect(computeEffectiveGameStatus(GameStatus.SETUP, revealAt, pastRevealClock)).toBe(
      GameStatus.SETUP
    );
    expect(
      computeEffectiveGameStatus(GameStatus.REGISTRATION_OPEN, revealAt, pastRevealClock)
    ).toBe(GameStatus.REGISTRATION_OPEN);
    expect(computeEffectiveGameStatus(GameStatus.RESET, revealAt, pastRevealClock)).toBe(
      GameStatus.RESET
    );
  });

  it("allows valid forward lifecycle transitions and RESET from any active state", () => {
    expect(canTransitionGameStatus(GameStatus.SETUP, GameStatus.REGISTRATION_OPEN)).toBe(true);
    expect(
      canTransitionGameStatus(GameStatus.REGISTRATION_OPEN, GameStatus.ASSIGNMENTS_GENERATED)
    ).toBe(true);
    expect(
      canTransitionGameStatus(
        GameStatus.ASSIGNMENTS_GENERATED,
        GameStatus.CONTRIBUTIONS_IN_PROGRESS
      )
    ).toBe(true);
    expect(
      canTransitionGameStatus(GameStatus.CONTRIBUTIONS_IN_PROGRESS, GameStatus.READY_FOR_REVEAL)
    ).toBe(true);
    expect(canTransitionGameStatus(GameStatus.READY_FOR_REVEAL, GameStatus.REVEAL_AVAILABLE)).toBe(
      true
    );

    for (const active of [
      GameStatus.SETUP,
      GameStatus.REGISTRATION_OPEN,
      GameStatus.ASSIGNMENTS_GENERATED,
      GameStatus.CONTRIBUTIONS_IN_PROGRESS,
      GameStatus.READY_FOR_REVEAL,
      GameStatus.REVEAL_AVAILABLE,
    ]) {
      expect(canTransitionGameStatus(active, GameStatus.RESET)).toBe(true);
      expect(() => assertValidGameTransition(active, GameStatus.RESET)).not.toThrow();
    }
  });

  it("rejects illegal backward, skipped, or post-RESET state transitions with ConflictError", () => {
    const illegalPairs: readonly [GameStatus, GameStatus][] = [
      [GameStatus.SETUP, GameStatus.ASSIGNMENTS_GENERATED],
      [GameStatus.SETUP, GameStatus.READY_FOR_REVEAL],
      [GameStatus.REGISTRATION_OPEN, GameStatus.READY_FOR_REVEAL],
      [GameStatus.ASSIGNMENTS_GENERATED, GameStatus.REGISTRATION_OPEN],
      [GameStatus.READY_FOR_REVEAL, GameStatus.CONTRIBUTIONS_IN_PROGRESS],
      [GameStatus.REVEAL_AVAILABLE, GameStatus.READY_FOR_REVEAL],
      [GameStatus.RESET, GameStatus.SETUP],
      [GameStatus.RESET, GameStatus.REGISTRATION_OPEN],
    ];

    for (const [from, to] of illegalPairs) {
      expect(canTransitionGameStatus(from, to)).toBe(false);
      expect(() => assertValidGameTransition(from, to)).toThrowError(ConflictError);
    }
  });

  it("enforces operation permission guards and participant limit bounds (3..100)", () => {
    expect(canRegisterParticipants(GameStatus.REGISTRATION_OPEN)).toBe(true);
    expect(canRegisterParticipants(GameStatus.SETUP)).toBe(false);
    expect(canRegisterParticipants(GameStatus.ASSIGNMENTS_GENERATED)).toBe(false);

    expect(canSubmitOrEditContribution(GameStatus.ASSIGNMENTS_GENERATED)).toBe(true);
    expect(canSubmitOrEditContribution(GameStatus.CONTRIBUTIONS_IN_PROGRESS)).toBe(true);
    expect(canSubmitOrEditContribution(GameStatus.READY_FOR_REVEAL)).toBe(true);
    expect(canSubmitOrEditContribution(GameStatus.REVEAL_AVAILABLE)).toBe(false);
    expect(canSubmitOrEditContribution(GameStatus.REGISTRATION_OPEN)).toBe(false);

    expect(canOpenOwnOrnament(GameStatus.REVEAL_AVAILABLE)).toBe(true);
    expect(canOpenOwnOrnament(GameStatus.READY_FOR_REVEAL)).toBe(false);

    expect(isValidParticipantLimit(2)).toBe(false);
    expect(isValidParticipantLimit(3)).toBe(true);
    expect(isValidParticipantLimit(12)).toBe(true);
    expect(isValidParticipantLimit(100)).toBe(true);
    expect(isValidParticipantLimit(101)).toBe(false);
    expect(isValidParticipantLimit(5.5)).toBe(false);
  });
});
