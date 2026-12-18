// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { assertValidSecretSantaAssignments } from "@/services/assignments/validator";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
let originalDatabaseUrl: string | undefined;

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

describe("Phase 4 F4.6 — Defense-in-Depth PostgreSQL Assignment Invariants & Multi-Game Stress", () => {
  beforeEach(async () => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;
    await disconnectPrisma();
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it("enforces chk_assignments_no_self, uq_assignments_game_santa, uq_assignments_game_child, and cross-game composite FK directly in PostgreSQL", async () => {
    const game1 = await prisma.game.create({
      data: {
        status: GameStatus.RESET,
        participantLimit: 3,
        revealAt: new Date("2026-12-25T13:00:00.000Z"),
        resetAt: new Date("2026-12-20T00:00:00.000Z"),
      },
    });
    const game2 = await prisma.game.create({
      data: {
        status: GameStatus.ASSIGNMENTS_GENERATED,
        participantLimit: 3,
        revealAt: new Date("2026-12-25T13:00:00.000Z"),
      },
    });

    const foreignParticipant = await prisma.participant.create({
      data: { gameId: game1.id, displayName: "Foreign", normalizedName: "foreign" },
    });

    const p1 = await prisma.participant.create({
      data: { gameId: game2.id, displayName: "Alice", normalizedName: "alice" },
    });
    const p2 = await prisma.participant.create({
      data: { gameId: game2.id, displayName: "Bob", normalizedName: "bob" },
    });
    const p3 = await prisma.participant.create({
      data: { gameId: game2.id, displayName: "Clara", normalizedName: "clara" },
    });

    // 1. Self-assignment blocked by chk_assignments_no_self
    await expect(
      prisma.assignment.create({
        data: { gameId: game2.id, santaParticipantId: p1.id, childParticipantId: p1.id },
      })
    ).rejects.toThrow(/chk_assignments_no_self/);

    // 2. Cross-game participant injection blocked by composite FK
    await expect(
      prisma.assignment.create({
        data: {
          gameId: game2.id,
          santaParticipantId: p1.id,
          childParticipantId: foreignParticipant.id,
        },
      })
    ).rejects.toMatchObject({ code: "P2003" });

    // Valid pair p1 -> p2
    await prisma.assignment.create({
      data: { gameId: game2.id, santaParticipantId: p1.id, childParticipantId: p2.id },
    });

    // 3. Duplicate Santa (p1 -> p3) blocked by uq_assignments_game_santa
    await expect(
      prisma.assignment.create({
        data: { gameId: game2.id, santaParticipantId: p1.id, childParticipantId: p3.id },
      })
    ).rejects.toMatchObject({ code: "P2002" });

    // 4. Duplicate Child (p3 -> p2) blocked by uq_assignments_game_child
    await expect(
      prisma.assignment.create({
        data: { gameId: game2.id, santaParticipantId: p3.id, childParticipantId: p2.id },
      })
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("persists strictly valid non-self 1-to-1 bijections across 10 consecutive live PostgreSQL game lifecycles (sizes 3..15)", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const groupSizes = [3, 4, 5, 6, 7, 8, 9, 10, 12, 15];

    for (const size of groupSizes) {
      await prisma.game.updateMany({
        where: { status: { not: GameStatus.RESET } },
        data: { status: GameStatus.RESET, resetAt: clock.now() },
      });

      const game = await configureActiveGame(
        {
          participantLimit: size,
          revealAt: "2026-12-25T13:00:00.000Z",
          adminTimezone: "UTC",
        },
        { prisma, clock }
      );

      for (let i = 1; i <= size; i += 1) {
        const res = await registerRoute(
          new Request("http://localhost:3000/api/participants/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: `Player ${size}-${i}` }),
          })
        );
        expect(res.status).toBe(201);
      }

      const [participants, assignments] = await Promise.all([
        prisma.participant.findMany({
          where: { gameId: game.gameId },
          select: { id: true },
        }),
        prisma.assignment.findMany({
          where: { gameId: game.gameId },
          select: { santaParticipantId: true, childParticipantId: true },
        }),
      ]);

      expect(participants).toHaveLength(size);
      expect(assignments).toHaveLength(size);
      expect(() =>
        assertValidSecretSantaAssignments(
          participants.map((p) => p.id),
          assignments
        )
      ).not.toThrow();
    }
  });
});
