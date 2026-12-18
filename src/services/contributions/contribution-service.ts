import { GameStatus, Prisma, type PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
import {
  validateCreateContributionInput,
  validatePatchContributionInput,
} from "@/lib/contributions/validation";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { validateParticipantName } from "@/lib/participants/name";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import {
  assertValidGameTransition,
  canSubmitOrEditContribution,
  computeEffectiveGameStatus,
  hasAssignmentsGenerated,
} from "@/services/game/state-machine";

export interface OutgoingContributionSummary {
  readonly id: string;
  readonly messageContent: string;
  readonly alias: string;
  readonly ornamentDesignId: string | null;
  readonly treeSlotIndex: number | null;
  readonly submittedAt: string | null;
  readonly updatedAt: string;
}

export interface MyContributionResponse {
  readonly gameId: string;
  readonly christmasChildName: string;
  readonly contribution: OutgoingContributionSummary | null;
  readonly canEdit: boolean;
  readonly effectiveStatus: GameStatus;
}

export interface CreatedContributionSummary {
  readonly id: string;
  readonly recipientName: string;
  readonly messageContent: string;
  readonly alias: string;
  readonly ornamentDesignId: string | null;
  readonly treeSlotIndex: number | null;
  readonly submittedAt: string | null;
  readonly updatedAt: string;
}

export interface CreateContributionResponse {
  readonly contribution: CreatedContributionSummary;
  readonly gameStatus: GameStatus;
  readonly effectiveStatus: GameStatus;
}

export interface ContributionServiceOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

export async function allocateNextTreeSlotIndex(
  tx: Prisma.TransactionClient,
  gameId: string
): Promise<number> {
  const occupied = await tx.contribution.findMany({
    where: {
      gameId,
      treeSlotIndex: { not: null },
    },
    select: {
      treeSlotIndex: true,
    },
    orderBy: {
      treeSlotIndex: "asc",
    },
  });

  const usedSlots = new Set<number>();
  for (const row of occupied) {
    if (row.treeSlotIndex !== null) {
      usedSlots.add(row.treeSlotIndex);
    }
  }

  let candidate = 0;
  while (usedSlots.has(candidate)) {
    candidate += 1;
  }

  return candidate;
}

export async function syncGameStatusAfterSubmission(
  tx: Prisma.TransactionClient,
  gameId: string,
  currentStatus: GameStatus,
  participantLimit: number | null
): Promise<GameStatus> {
  const submittedCount = await tx.contribution.count({
    where: {
      gameId,
      submittedAt: { not: null },
    },
  });

  let nextStatus = currentStatus;
  if (participantLimit !== null && submittedCount >= participantLimit) {
    nextStatus = GameStatus.READY_FOR_REVEAL;
  } else if (submittedCount > 0 && currentStatus === GameStatus.ASSIGNMENTS_GENERATED) {
    nextStatus = GameStatus.CONTRIBUTIONS_IN_PROGRESS;
  }

  if (nextStatus !== currentStatus) {
    assertValidGameTransition(currentStatus, nextStatus);
    await tx.game.update({
      where: { id: gameId },
      data: { status: nextStatus },
    });
  }

  return nextStatus;
}

/**
 * Retrieves ONLY the requesting participant's OWN outgoing contribution.
 *
 * Strict privacy guarantees (API_SPECIFICATION.md Section 3.5):
 * - Queries exclusively via `assignmentAsSanta` (`santaParticipantId === requester.id`).
 * - NEVER touches `assignmentAsChild` (never returns the incoming gift written for the requester).
 */
export async function getMyContribution(
  rawParticipantName: string,
  options: ContributionServiceOptions = {}
): Promise<MyContributionResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const { normalizedName } = validateParticipantName(rawParticipantName);
  const game = await getOrCreateActiveGame(prisma);

  if (!hasAssignmentsGenerated(game.status)) {
    throw new ConflictError(
      "Secret Santa assignments are not ready yet. Waiting for all participants to join.",
      "ASSIGNMENTS_NOT_READY"
    );
  }

  const participant = await prisma.participant.findUnique({
    where: {
      gameId_normalizedName: {
        gameId: game.id,
        normalizedName,
      },
    },
    select: {
      id: true,
      assignmentAsSanta: {
        select: {
          childParticipant: {
            select: {
              displayName: true,
            },
          },
          contribution: {
            select: {
              id: true,
              messageContent: true,
              alias: true,
              ornamentDesignId: true,
              treeSlotIndex: true,
              submittedAt: true,
              updatedAt: true,
            },
          },
        },
      },
    },
  });

  if (!participant) {
    throw new NotFoundError(
      "We couldn't find your registration in the current Christmas Wonderland event.",
      "PARTICIPANT_NOT_FOUND"
    );
  }

  if (!participant.assignmentAsSanta) {
    throw new ConflictError(
      "Your Secret Santa assignment is not ready yet.",
      "ASSIGNMENTS_NOT_READY"
    );
  }

  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);
  const existing = participant.assignmentAsSanta.contribution;

  return {
    gameId: game.id,
    christmasChildName: participant.assignmentAsSanta.childParticipant.displayName,
    contribution: existing
      ? {
          id: existing.id,
          messageContent: existing.messageContent,
          alias: existing.alias,
          ornamentDesignId: existing.ornamentDesignId,
          treeSlotIndex: existing.treeSlotIndex,
          submittedAt: existing.submittedAt ? existing.submittedAt.toISOString() : null,
          updatedAt: existing.updatedAt.toISOString(),
        }
      : null,
    canEdit: canSubmitOrEditContribution(effectiveStatus),
    effectiveStatus,
  };
}

/**
 * Creates a participant's Secret Santa Christmas letter draft or submits their
 * complete letter + ornament onto the shared Christmas tree.
 */
export async function createContribution(
  rawInput: unknown,
  options: ContributionServiceOptions = {}
): Promise<CreateContributionResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const validated = validateCreateContributionInput(rawInput);
  const { normalizedName } = validateParticipantName(validated.participantName);

  await getOrCreateActiveGame(prisma);

  const result = await withSerializableRetry(prisma, async (tx) => {
    const locked = await lockActiveGameRow(tx);
    if (!locked) {
      throw new ConflictError(
        "The Christmas Wonderland event is not ready yet.",
        "GAME_NOT_CONFIGURED"
      );
    }

    if (!hasAssignmentsGenerated(locked.status)) {
      throw new ConflictError(
        "Secret Santa assignments are not ready yet. Waiting for all participants to join.",
        "ASSIGNMENTS_NOT_READY"
      );
    }

    const effectiveBefore = computeEffectiveGameStatus(locked.status, locked.revealAt, clock);
    if (!canSubmitOrEditContribution(effectiveBefore)) {
      throw new ConflictError(
        "The Christmas reveal has already begun. Messages and ornaments are now locked.",
        "REVEAL_ALREADY_STARTED"
      );
    }

    const participant = await tx.participant.findUnique({
      where: {
        gameId_normalizedName: {
          gameId: locked.id,
          normalizedName,
        },
      },
      select: {
        id: true,
        assignmentAsSanta: {
          select: {
            id: true,
            childParticipant: {
              select: {
                displayName: true,
              },
            },
            contribution: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    if (!participant) {
      throw new NotFoundError(
        "We couldn't find your registration in the current Christmas Wonderland event.",
        "PARTICIPANT_NOT_FOUND"
      );
    }

    if (!participant.assignmentAsSanta) {
      throw new ConflictError(
        "Your Secret Santa assignment is not ready yet.",
        "ASSIGNMENTS_NOT_READY"
      );
    }

    if (participant.assignmentAsSanta.contribution) {
      throw new ConflictError(
        "You have already created a Christmas contribution. Please edit your existing letter instead.",
        "CONTRIBUTION_ALREADY_EXISTS"
      );
    }

    if (validated.ornamentDesignId !== null) {
      const design = await tx.ornamentDesign.findFirst({
        where: {
          id: validated.ornamentDesignId,
          active: true,
        },
        select: { id: true },
      });

      if (!design) {
        throw new NotFoundError(
          "The chosen ornament design is not available in our collection.",
          "ORNAMENT_DESIGN_NOT_FOUND"
        );
      }
    }

    const submittedAt = validated.submit ? clock.now() : null;
    const treeSlotIndex = validated.submit ? await allocateNextTreeSlotIndex(tx, locked.id) : null;

    let created;
    try {
      created = await tx.contribution.create({
        data: {
          gameId: locked.id,
          assignmentId: participant.assignmentAsSanta.id,
          messageContent: validated.messageContent,
          alias: validated.alias,
          ornamentDesignId: validated.ornamentDesignId,
          treeSlotIndex,
          submittedAt,
        },
        select: {
          id: true,
          messageContent: true,
          alias: true,
          ornamentDesignId: true,
          treeSlotIndex: true,
          submittedAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictError(
          "You have already created a Christmas contribution. Please edit your existing letter instead.",
          "CONTRIBUTION_ALREADY_EXISTS"
        );
      }
      throw error;
    }

    const nextGameStatus = validated.submit
      ? await syncGameStatusAfterSubmission(tx, locked.id, locked.status, locked.participantLimit)
      : locked.status;

    const effectiveAfter = computeEffectiveGameStatus(nextGameStatus, locked.revealAt, clock);

    return {
      gameId: locked.id,
      contribution: {
        id: created.id,
        recipientName: participant.assignmentAsSanta.childParticipant.displayName,
        messageContent: created.messageContent,
        alias: created.alias,
        ornamentDesignId: created.ornamentDesignId,
        treeSlotIndex: created.treeSlotIndex,
        submittedAt: created.submittedAt ? created.submittedAt.toISOString() : null,
        updatedAt: created.updatedAt.toISOString(),
      },
      gameStatus: nextGameStatus,
      effectiveStatus: effectiveAfter,
    };
  });

  // Never log message content, alias, or participant names
  logger.info("contributions.created", {
    gameId: result.gameId,
    submitted: result.contribution.submittedAt !== null,
    treeSlotIndex: result.contribution.treeSlotIndex,
    gameStatus: result.gameStatus,
  });

  return {
    contribution: result.contribution,
    gameStatus: result.gameStatus,
    effectiveStatus: result.effectiveStatus,
  };
}

/**
 * Updates the requesting participant's OWN existing draft or submitted contribution
 * strictly BEFORE server UTC reveal time (`revealAt`).
 *
 * Enforces:
 * - Strict ownership (`assignment.santaParticipantId === requester.id`).
 * - Server UTC reveal-time edit lock (`409 REVEAL_ALREADY_STARTED`).
 * - Submitted contributions cannot revert to draft and preserve their `treeSlotIndex`.
 * - Transitioning a draft to submitted allocates a unique `treeSlotIndex` and syncs game status.
 */
export async function updateContribution(
  rawInput: unknown,
  options: ContributionServiceOptions = {}
): Promise<CreateContributionResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const validated = validatePatchContributionInput(rawInput);
  const { normalizedName } = validateParticipantName(validated.participantName);

  await getOrCreateActiveGame(prisma);

  const result = await withSerializableRetry(prisma, async (tx) => {
    const locked = await lockActiveGameRow(tx);
    if (!locked) {
      throw new ConflictError(
        "The Christmas Wonderland event is not ready yet.",
        "GAME_NOT_CONFIGURED"
      );
    }

    if (!hasAssignmentsGenerated(locked.status)) {
      throw new ConflictError(
        "Secret Santa assignments are not ready yet. Waiting for all participants to join.",
        "ASSIGNMENTS_NOT_READY"
      );
    }

    const effectiveBefore = computeEffectiveGameStatus(locked.status, locked.revealAt, clock);
    if (!canSubmitOrEditContribution(effectiveBefore)) {
      throw new ConflictError(
        "The Christmas reveal has already begun. Messages and ornaments are now locked.",
        "REVEAL_ALREADY_STARTED"
      );
    }

    const participant = await tx.participant.findUnique({
      where: {
        gameId_normalizedName: {
          gameId: locked.id,
          normalizedName,
        },
      },
      select: {
        id: true,
        assignmentAsSanta: {
          select: {
            id: true,
            childParticipant: {
              select: {
                displayName: true,
              },
            },
            contribution: {
              select: {
                id: true,
                messageContent: true,
                alias: true,
                ornamentDesignId: true,
                treeSlotIndex: true,
                submittedAt: true,
              },
            },
          },
        },
      },
    });

    if (!participant) {
      throw new NotFoundError(
        "We couldn't find your registration in the current Christmas Wonderland event.",
        "PARTICIPANT_NOT_FOUND"
      );
    }

    if (!participant.assignmentAsSanta) {
      throw new ConflictError(
        "Your Secret Santa assignment is not ready yet.",
        "ASSIGNMENTS_NOT_READY"
      );
    }

    const existing = participant.assignmentAsSanta.contribution;
    if (!existing) {
      throw new NotFoundError(
        "No existing Christmas letter was found to update. Save your first letter draft first.",
        "CONTRIBUTION_NOT_FOUND"
      );
    }

    const wasSubmitted = existing.submittedAt !== null;

    if (wasSubmitted && validated.submit === false) {
      throw new ValidationError(
        "Once your ornament is placed on the Christmas tree, it cannot be reverted to an unsubmitted draft.",
        { field: "submit", reason: "CANNOT_UNSUBMIT" }
      );
    }

    const nextOrnamentDesignId = validated.hasOrnamentDesignIdField
      ? validated.ornamentDesignId
      : existing.ornamentDesignId;

    if (wasSubmitted && !nextOrnamentDesignId) {
      throw new ValidationError("A placed ornament must keep a valid ornament design.", {
        field: "ornamentDesignId",
        reason: "REQUIRED_FOR_SUBMIT",
      });
    }

    const willSubmitNow = !wasSubmitted && validated.submit === true;

    if (willSubmitNow && !nextOrnamentDesignId) {
      throw new ValidationError(
        "Please choose a Christmas ornament before placing it on the tree.",
        { field: "ornamentDesignId", reason: "REQUIRED_FOR_SUBMIT" }
      );
    }

    if (validated.hasOrnamentDesignIdField && nextOrnamentDesignId !== null) {
      const design = await tx.ornamentDesign.findFirst({
        where: {
          id: nextOrnamentDesignId,
          active: true,
        },
        select: { id: true },
      });

      if (!design) {
        throw new NotFoundError(
          "The chosen ornament design is not available in our collection.",
          "ORNAMENT_DESIGN_NOT_FOUND"
        );
      }
    }

    const nextTreeSlotIndex = willSubmitNow
      ? await allocateNextTreeSlotIndex(tx, locked.id)
      : existing.treeSlotIndex;
    const nextSubmittedAt = willSubmitNow ? clock.now() : existing.submittedAt;

    const updated = await tx.contribution.update({
      where: {
        id: existing.id,
      },
      data: {
        messageContent: validated.messageContent ?? existing.messageContent,
        alias: validated.alias ?? existing.alias,
        ornamentDesignId: nextOrnamentDesignId,
        treeSlotIndex: nextTreeSlotIndex,
        submittedAt: nextSubmittedAt,
      },
      select: {
        id: true,
        messageContent: true,
        alias: true,
        ornamentDesignId: true,
        treeSlotIndex: true,
        submittedAt: true,
        updatedAt: true,
      },
    });

    const nextGameStatus =
      willSubmitNow || wasSubmitted
        ? await syncGameStatusAfterSubmission(tx, locked.id, locked.status, locked.participantLimit)
        : locked.status;

    const effectiveAfter = computeEffectiveGameStatus(nextGameStatus, locked.revealAt, clock);

    return {
      gameId: locked.id,
      contribution: {
        id: updated.id,
        recipientName: participant.assignmentAsSanta.childParticipant.displayName,
        messageContent: updated.messageContent,
        alias: updated.alias,
        ornamentDesignId: updated.ornamentDesignId,
        treeSlotIndex: updated.treeSlotIndex,
        submittedAt: updated.submittedAt ? updated.submittedAt.toISOString() : null,
        updatedAt: updated.updatedAt.toISOString(),
      },
      gameStatus: nextGameStatus,
      effectiveStatus: effectiveAfter,
    };
  });

  logger.info("contributions.updated", {
    gameId: result.gameId,
    submitted: result.contribution.submittedAt !== null,
    treeSlotIndex: result.contribution.treeSlotIndex,
    gameStatus: result.gameStatus,
  });

  return {
    contribution: result.contribution,
    gameStatus: result.gameStatus,
    effectiveStatus: result.effectiveStatus,
  };
}
