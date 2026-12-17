import { GameStatus, Prisma, type PrismaClient } from "@prisma/client";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getPrismaClient } from "@/lib/db/prisma";
import { computeEffectiveGameStatus } from "@/services/game/state-machine";

export interface PublicGameStatusResponse {
  readonly gameId: string;
  readonly status: GameStatus;
  readonly effectiveStatus: GameStatus;
  readonly participantCount: number;
  readonly participantLimit: number | null;
  readonly revealAt: string | null;
  readonly isRevealAvailable: boolean;
  readonly completedContributionsCount: number;
  readonly serverTime: string;
  readonly ornamentsSummary: {
    readonly totalPlaced: number;
    readonly totalExpected: number | null;
  };
}

export interface ActiveGameRecord {
  readonly id: string;
  readonly status: GameStatus;
  readonly participantLimit: number | null;
  readonly revealAt: Date | null;
  readonly adminTimezone: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

const ACTIVE_GAME_SELECT = {
  id: true,
  status: true,
  participantLimit: true,
  revealAt: true,
  adminTimezone: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function getOrCreateActiveGame(prisma: PrismaClient): Promise<ActiveGameRecord> {
  const existing = await prisma.game.findFirst({
    where: {
      status: { not: GameStatus.RESET },
    },
    select: ACTIVE_GAME_SELECT,
  });

  if (existing) {
    return existing;
  }

  try {
    return await prisma.game.create({
      data: {
        status: GameStatus.SETUP,
        adminTimezone: "UTC",
      },
      select: ACTIVE_GAME_SELECT,
    });
  } catch (error) {
    // Handle rare concurrent bootstrap collision on uq_games_single_active
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const winner = await prisma.game.findFirst({
        where: { status: { not: GameStatus.RESET } },
        select: ACTIVE_GAME_SELECT,
      });
      if (winner) {
        return winner;
      }
    }
    throw error;
  }
}

export interface GetPublicGameStatusOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

/**
 * Returns authoritative public game status matching API_SPECIFICATION.md Section 3.1.
 * Strict allow-list queries ensure participant names, assignments, aliases, and private
 * messages are never read or serialized.
 */
export async function getPublicGameStatus(
  options: GetPublicGameStatusOptions = {}
): Promise<PublicGameStatusResponse> {
  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;

  const game = await getOrCreateActiveGame(prisma);

  const [participantCount, completedContributionsCount] = await Promise.all([
    prisma.participant.count({
      where: { gameId: game.id },
    }),
    prisma.contribution.count({
      where: {
        gameId: game.id,
        submittedAt: { not: null },
      },
    }),
  ]);

  const effectiveStatus = computeEffectiveGameStatus(game.status, game.revealAt, clock);

  return {
    gameId: game.id,
    status: game.status,
    effectiveStatus,
    participantCount,
    participantLimit: game.participantLimit,
    revealAt: game.revealAt ? game.revealAt.toISOString() : null,
    isRevealAvailable: effectiveStatus === GameStatus.REVEAL_AVAILABLE,
    completedContributionsCount,
    serverTime: clock.nowIso(),
    ornamentsSummary: {
      totalPlaced: completedContributionsCount,
      totalExpected: game.participantLimit,
    },
  };
}
