import type { GameStatus, PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import type { OrnamentMaterialConfig } from "@/lib/ornaments/catalog";
import { getOrCreateActiveGame } from "@/services/game/game-service";
import { canOpenOwnOrnament, computeEffectiveGameStatus } from "@/services/game/state-machine";

export interface PublicTreeOrnamentDesign {
  readonly id: string;
  readonly name: string;
  readonly assetPath: string;
  readonly thumbnailPath: string;
  readonly materialConfig: OrnamentMaterialConfig;
}

export interface PublicTreeOrnamentDto {
  readonly id: string;
  readonly recipientName: string;
  readonly ornamentDesignId: string;
  readonly ornamentDesign: PublicTreeOrnamentDesign;
  readonly treeSlotIndex: number;
  readonly completionState: "PLACED";
  readonly submittedAt: string;
}

export interface PublicTreeOrnamentsResponse {
  readonly gameId: string;
  readonly participantLimit: number | null;
  readonly effectiveStatus: GameStatus;
  readonly isRevealAvailable: boolean;
  readonly revealAt: string | null;
  readonly serverTime: string;
  readonly ornaments: readonly PublicTreeOrnamentDto[];
}

export interface GetPublicTreeOrnamentsOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

/**
 * Returns ONLY submitted ornaments currently placed on the shared Christmas tree.
 *
 * Strict privacy guarantees (API_SPECIFICATION.md Section 3.9):
 * - Excludes unsubmitted drafts (`submittedAt === null`).
 * - NEVER selects or returns `messageContent`, `alias`, `santaParticipantId`, or `assignmentId`.
 * - Remains privacy-safe both before and after `revealAt`.
 */
export async function getPublicTreeOrnaments(
  options: GetPublicTreeOrnamentsOptions = {}
): Promise<PublicTreeOrnamentsResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const game = await getOrCreateActiveGame(prisma);
  const now = clock.now();
  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);

  const submittedRows = await prisma.contribution.findMany({
    where: {
      gameId: game.id,
      submittedAt: { not: null },
      ornamentDesignId: { not: null },
      treeSlotIndex: { not: null },
    },
    orderBy: [{ treeSlotIndex: "asc" }, { submittedAt: "asc" }],
    select: {
      id: true,
      ornamentDesignId: true,
      treeSlotIndex: true,
      submittedAt: true,
      ornamentDesign: {
        select: {
          id: true,
          name: true,
          assetPath: true,
          thumbnailPath: true,
          materialConfig: true,
        },
      },
      assignment: {
        select: {
          childParticipant: {
            select: {
              displayName: true,
            },
          },
        },
      },
    },
  });

  const ornaments: PublicTreeOrnamentDto[] = [];
  for (const row of submittedRows) {
    if (
      row.ornamentDesignId === null ||
      row.treeSlotIndex === null ||
      row.submittedAt === null ||
      row.ornamentDesign === null
    ) {
      continue;
    }

    ornaments.push({
      id: row.id,
      recipientName: row.assignment.childParticipant.displayName,
      ornamentDesignId: row.ornamentDesignId,
      ornamentDesign: {
        id: row.ornamentDesign.id,
        name: row.ornamentDesign.name,
        assetPath: row.ornamentDesign.assetPath,
        thumbnailPath: row.ornamentDesign.thumbnailPath,
        materialConfig: row.ornamentDesign.materialConfig as unknown as OrnamentMaterialConfig,
      },
      treeSlotIndex: row.treeSlotIndex,
      completionState: "PLACED",
      submittedAt: row.submittedAt.toISOString(),
    });
  }

  return {
    gameId: game.id,
    participantLimit: game.participantLimit,
    effectiveStatus,
    isRevealAvailable: canOpenOwnOrnament(effectiveStatus),
    revealAt: game.revealAt ? game.revealAt.toISOString() : null,
    serverTime: now.toISOString(),
    ornaments,
  };
}
