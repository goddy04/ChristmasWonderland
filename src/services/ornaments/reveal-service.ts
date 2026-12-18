import type { PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { ForbiddenError, ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { validateParticipantName } from "@/lib/participants/name";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import {
  canOpenOwnOrnament,
  computeEffectiveGameStatus,
  hasAssignmentsGenerated,
} from "@/services/game/state-machine";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OpenedOrnamentLetterResponse {
  readonly ornamentId: string;
  readonly recipientName: string;
  readonly alias: string;
  readonly messageContent: string;
  readonly ornamentDesignId: string;
  readonly revealAt: string;
}

export interface OpenOrnamentOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

/**
 * Authorizes and unveils the private Christmas letter inside a placed ornament
 * STRICTLY to its intended recipient once the server UTC clock reaches `revealAt`.
 *
 * Security invariants (API_SPECIFICATION.md Section 3.10):
 * 1. Validates ornament UUID format (`400 INVALID_ORNAMENT_ID`).
 * 2. Enforces authoritative server UTC reveal time (`403 REVEAL_NOT_AVAILABLE`);
 *    client clocks are ignored completely.
 * 3. Verifies requester exists in active game AND `contribution.assignment.childParticipantId === requester.id`.
 * 4. Returns uniform generic `403 ORNAMENT_ACCESS_DENIED` for any unauthorized or missing ornament.
 * 5. NEVER queries or returns `santaParticipantId` or Secret Santa's real name.
 * 6. Supports repeated opens across browser refreshes.
 */
export async function openPersonalOrnament(
  ornamentId: string,
  rawParticipantName: string,
  options: OpenOrnamentOptions = {}
): Promise<OpenedOrnamentLetterResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const trimmedId = ornamentId.trim();
  if (!UUID_REGEX.test(trimmedId)) {
    throw new ValidationError(
      "The requested ornament identifier is invalid.",
      { ornamentId: "INVALID_UUID" },
      "INVALID_ORNAMENT_ID"
    );
  }

  const { normalizedName } = validateParticipantName(rawParticipantName);
  const game = await getOrCreateActiveGame(prisma);
  const serverNow = clock.now();
  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);

  if (
    !hasAssignmentsGenerated(game.status) ||
    !canOpenOwnOrnament(effectiveStatus) ||
    !game.revealAt
  ) {
    throw new ForbiddenError(
      "Christmas ornaments remain warmly sealed until the scheduled reveal time.",
      "REVEAL_NOT_AVAILABLE",
      {
        revealAt: game.revealAt ? game.revealAt.toISOString() : null,
        serverTime: serverNow.toISOString(),
      }
    );
  }

  const requester = await prisma.participant.findUnique({
    where: {
      gameId_normalizedName: {
        gameId: game.id,
        normalizedName,
      },
    },
    select: {
      id: true,
    },
  });

  if (!requester) {
    throw new ForbiddenError(
      "You can only open your own personal Christmas ornament.",
      "ORNAMENT_ACCESS_DENIED"
    );
  }

  const contribution = await prisma.contribution.findFirst({
    where: {
      id: trimmedId,
      gameId: game.id,
      submittedAt: { not: null },
    },
    select: {
      id: true,
      messageContent: true,
      alias: true,
      ornamentDesignId: true,
      assignment: {
        select: {
          childParticipantId: true,
          childParticipant: {
            select: {
              displayName: true,
            },
          },
        },
      },
    },
  });

  if (
    !contribution ||
    !contribution.ornamentDesignId ||
    contribution.assignment.childParticipantId !== requester.id
  ) {
    throw new ForbiddenError(
      "You can only open your own personal Christmas ornament.",
      "ORNAMENT_ACCESS_DENIED"
    );
  }

  logger.info("ornaments.opened", {
    gameId: game.id,
    ornamentId: contribution.id,
  });

  return {
    ornamentId: contribution.id,
    recipientName: contribution.assignment.childParticipant.displayName,
    alias: contribution.alias,
    messageContent: contribution.messageContent,
    ornamentDesignId: contribution.ornamentDesignId,
    revealAt: game.revealAt.toISOString(),
  };
}
