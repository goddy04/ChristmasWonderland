import { GameStatus, Prisma, type PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
import { ConflictError, NotFoundError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { validateParticipantName } from "@/lib/participants/name";
import { generateSecretSantaDerangement } from "@/services/assignments/derangement";
import { assertValidSecretSantaAssignments } from "@/services/assignments/validator";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import {
  assertValidGameTransition,
  computeEffectiveGameStatus,
  hasAssignmentsGenerated,
} from "@/services/game/state-machine";

export interface RegisterParticipantInput {
  readonly name: string;
}

export interface RegisterParticipantResult {
  readonly participant: {
    readonly id: string;
    readonly displayName: string;
  };
  readonly gameId: string;
  readonly registrationStatus: "REGISTERED";
  readonly participantCount: number;
  readonly participantLimit: number;
  readonly gameStatus: GameStatus;
  readonly effectiveStatus: GameStatus;
  readonly registrationClosed: boolean;
  readonly assignmentsGenerated: boolean;
}

export type ContributionProgressStatus = "NOT_STARTED" | "DRAFT" | "SUBMITTED";

export interface IdentifyParticipantResult {
  readonly gameId: string;
  readonly participant: {
    readonly id: string;
    readonly displayName: string;
  };
  readonly gameStatus: GameStatus;
  readonly effectiveStatus: GameStatus;
  readonly participantCount: number;
  readonly participantLimit: number | null;
  readonly hasAssignment: boolean;
  readonly contributionStatus: ContributionProgressStatus;
}

export interface RegisterParticipantOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

/**
 * Registers a unique participant by name inside a Serializable PostgreSQL
 * transaction holding an exclusive row lock on the active game.
 *
 * Enforces:
 * - Valid trimmed display name & normalized uniqueness key
 * - Active game configured and in REGISTRATION_OPEN
 * - Never exceeds configured participantLimit
 * - Rejects duplicate normalized names cleanly (service check + PostgreSQL unique constraint)
 */
export async function registerParticipant(
  input: RegisterParticipantInput,
  options: RegisterParticipantOptions = {}
): Promise<RegisterParticipantResult> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const { displayName, normalizedName } = validateParticipantName(input.name);

  // Ensure an active game row exists before acquiring FOR UPDATE lock
  await getOrCreateActiveGame(prisma);

  return withSerializableRetry(prisma, async (tx) => {
    const locked = await lockActiveGameRow(tx);
    if (!locked) {
      throw new ConflictError(
        "No active Christmas Wonderland game is currently available.",
        "GAME_NOT_CONFIGURED"
      );
    }

    if (locked.status === GameStatus.SETUP || locked.participantLimit === null) {
      throw new ConflictError(
        "This Christmas Wonderland event has not been configured by the host yet. Please check back soon.",
        "GAME_NOT_CONFIGURED"
      );
    }

    if (locked.status !== GameStatus.REGISTRATION_OPEN) {
      throw new ConflictError(
        "Registration is now closed for this Christmas Wonderland event.",
        "REGISTRATION_CLOSED"
      );
    }

    const existingDuplicate = await tx.participant.findUnique({
      where: {
        gameId_normalizedName: {
          gameId: locked.id,
          normalizedName,
        },
      },
      select: { id: true },
    });

    if (existingDuplicate) {
      throw new ConflictError(
        "That name is already registered in this Christmas Wonderland event. Please enter a unique name.",
        "DUPLICATE_PARTICIPANT_NAME",
        { field: "name" }
      );
    }

    const currentCount = await tx.participant.count({
      where: { gameId: locked.id },
    });

    if (currentCount >= locked.participantLimit) {
      throw new ConflictError(
        "Registration is now closed because all participant spots have been filled.",
        "REGISTRATION_CLOSED"
      );
    }

    let created: { readonly id: string; readonly displayName: string };
    try {
      created = await tx.participant.create({
        data: {
          gameId: locked.id,
          displayName,
          normalizedName,
        },
        select: {
          id: true,
          displayName: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictError(
          "That name is already registered in this Christmas Wonderland event. Please enter a unique name.",
          "DUPLICATE_PARTICIPANT_NAME",
          { field: "name" }
        );
      }
      throw error;
    }

    const nextCount = currentCount + 1;
    let nextStatus: GameStatus = locked.status;

    // F4.4 + F4.5 + F4.6: Automatically close registration, generate uniform CSPRNG
    // derangement pairings, formally assert all non-self & 1-to-1 bijection invariants,
    // and persist atomically inside the same FOR UPDATE transaction on the N-th slot.
    if (nextCount >= locked.participantLimit) {
      assertValidGameTransition(locked.status, GameStatus.ASSIGNMENTS_GENERATED);

      const existingAssignmentsCount = await tx.assignment.count({
        where: { gameId: locked.id },
      });
      if (existingAssignmentsCount > 0) {
        throw new ConflictError(
          "Secret Santa assignments have already been generated for this game.",
          "REGISTRATION_CLOSED"
        );
      }

      const allParticipants = await tx.participant.findMany({
        where: { gameId: locked.id },
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });

      const participantIds = allParticipants.map((p) => p.id);
      const pairs = generateSecretSantaDerangement(participantIds);
      assertValidSecretSantaAssignments(participantIds, pairs);

      await tx.assignment.createMany({
        data: pairs.map((pair) => ({
          gameId: locked.id,
          santaParticipantId: pair.santaParticipantId,
          childParticipantId: pair.childParticipantId,
        })),
      });

      await tx.game.update({
        where: { id: locked.id },
        data: { status: GameStatus.ASSIGNMENTS_GENERATED },
      });

      nextStatus = GameStatus.ASSIGNMENTS_GENERATED;

      logger.info("assignments.generated", {
        gameId: locked.id,
        assignmentCount: pairs.length,
      });
    }

    const effectiveStatus = computeEffectiveGameStatus(nextStatus, locked.revealAt, clock);

    return {
      participant: {
        id: created.id,
        displayName: created.displayName,
      },
      gameId: locked.id,
      registrationStatus: "REGISTERED",
      participantCount: nextCount,
      participantLimit: locked.participantLimit,
      gameStatus: nextStatus,
      effectiveStatus,
      registrationClosed: nextStatus !== GameStatus.REGISTRATION_OPEN,
      assignmentsGenerated: hasAssignmentsGenerated(nextStatus),
    };
  });
}

/**
 * Identifies an already-registered participant by canonical normalized name
 * so they can resume across browser refreshes, new devices, or post-registration
 * stages without creating a duplicate row.
 *
 * Privacy guarantee: never enumerates registered names; returns a uniform 404
 * PARTICIPANT_NOT_FOUND when no match exists in the active game.
 */
export async function identifyParticipant(
  input: RegisterParticipantInput,
  options: RegisterParticipantOptions = {}
): Promise<IdentifyParticipantResult> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const { normalizedName } = validateParticipantName(input.name);
  const game = await getOrCreateActiveGame(prisma);

  const [participant, participantCount] = await Promise.all([
    prisma.participant.findUnique({
      where: {
        gameId_normalizedName: {
          gameId: game.id,
          normalizedName,
        },
      },
      select: {
        id: true,
        displayName: true,
        assignmentAsSanta: {
          select: {
            id: true,
            contribution: {
              select: {
                submittedAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.participant.count({
      where: { gameId: game.id },
    }),
  ]);

  if (!participant) {
    throw new NotFoundError(
      "We couldn't find that name in the current Christmas Wonderland event. Please check your spelling or register as a new participant.",
      "PARTICIPANT_NOT_FOUND",
      { field: "name" }
    );
  }

  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);
  const hasAssignment =
    hasAssignmentsGenerated(game.status) && Boolean(participant.assignmentAsSanta);

  let contributionStatus: ContributionProgressStatus = "NOT_STARTED";
  if (participant.assignmentAsSanta?.contribution) {
    contributionStatus =
      participant.assignmentAsSanta.contribution.submittedAt !== null ? "SUBMITTED" : "DRAFT";
  }

  return {
    gameId: game.id,
    participant: {
      id: participant.id,
      displayName: participant.displayName,
    },
    gameStatus: game.status,
    effectiveStatus,
    participantCount,
    participantLimit: game.participantLimit,
    hasAssignment,
    contributionStatus,
  };
}
