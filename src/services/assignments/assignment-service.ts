import type { PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { ConflictError, NotFoundError } from "@/lib/errors/app-error";
import { validateParticipantName } from "@/lib/participants/name";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import {
  canSubmitOrEditContribution,
  computeEffectiveGameStatus,
  hasAssignmentsGenerated,
} from "@/services/game/state-machine";
import type { ContributionProgressStatus } from "@/services/participants/registration-service";

export interface PrivateAssignmentResponse {
  readonly gameId: string;
  readonly participantName: string;
  readonly christmasChildName: string;
  readonly assignmentStatus: "ASSIGNED";
  readonly contributionStatus: ContributionProgressStatus;
  readonly canEditContribution: boolean;
}

export interface GetPrivateAssignmentOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

/**
 * Retrieves ONLY the requesting participant's own assigned Christmas child.
 *
 * Strict privacy guarantees (API_SPECIFICATION.md Section 3.4):
 * - Queries exclusively by `santaParticipantId === requester.id` (`assignmentAsSanta`).
 * - NEVER queries `assignmentAsChild` (never exposes who is assigned to the requester).
 * - NEVER returns any other participant's pairing or the complete assignment map.
 * - NEVER returns private message content or aliases.
 */
export async function getPrivateParticipantAssignment(
  rawParticipantName: string,
  options: GetPrivateAssignmentOptions = {}
): Promise<PrivateAssignmentResponse> {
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
      displayName: true,
      assignmentAsSanta: {
        select: {
          childParticipant: {
            select: {
              displayName: true,
            },
          },
          contribution: {
            select: {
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

  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);

  let contributionStatus: ContributionProgressStatus = "NOT_STARTED";
  if (participant.assignmentAsSanta.contribution) {
    contributionStatus =
      participant.assignmentAsSanta.contribution.submittedAt !== null ? "SUBMITTED" : "DRAFT";
  }

  return {
    gameId: game.id,
    participantName: participant.displayName,
    christmasChildName: participant.assignmentAsSanta.childParticipant.displayName,
    assignmentStatus: "ASSIGNED",
    contributionStatus,
    canEditContribution: canSubmitOrEditContribution(effectiveStatus),
  };
}
