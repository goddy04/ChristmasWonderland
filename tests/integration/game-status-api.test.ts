// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GameStatus } from "@prisma/client";
import { GET as getGameStatusRoute } from "@/app/api/game/status/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
import { getPublicGameStatus } from "@/services/game/game-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);

async function clearTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
    prisma.ornamentDesign.deleteMany(),
  ]);
}

describe("Phase 2 F2.3 — Game Status Service, Privacy Projections, Row Locks & GET /api/game/status", () => {
  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await clearTestDatabase();
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it("bootstraps and returns initial SETUP public status matching API_SPECIFICATION.md", async () => {
    const fixedClock = createFixedClock("2026-12-20T12:00:00.000Z");
    const status = await getPublicGameStatus({ prisma, clock: fixedClock });

    expect(status).toEqual({
      gameId: expect.any(String),
      status: GameStatus.SETUP,
      effectiveStatus: GameStatus.SETUP,
      participantCount: 0,
      participantLimit: null,
      revealAt: null,
      isRevealAvailable: false,
      completedContributionsCount: 0,
      serverTime: "2026-12-20T12:00:00.000Z",
      ornamentsSummary: {
        totalPlaced: 0,
        totalExpected: null,
      },
    });
  });

  it("aggregates counts accurately, activates derived REVEAL_AVAILABLE at server revealAt, and leaks ZERO private data", async () => {
    const seed = await seedDatabase(prisma);
    const revealAt = new Date("2026-12-25T18:30:00.000Z");

    await prisma.game.update({
      where: { id: seed.activeGameId },
      data: {
        status: GameStatus.CONTRIBUTIONS_IN_PROGRESS,
        participantLimit: 3,
        revealAt,
      },
    });

    const [alice, bob, clara] = await Promise.all([
      prisma.participant.create({
        data: {
          gameId: seed.activeGameId,
          displayName: "TestAliceSecret",
          normalizedName: "testalicesecret",
        },
      }),
      prisma.participant.create({
        data: {
          gameId: seed.activeGameId,
          displayName: "TestBobSecret",
          normalizedName: "testbobsecret",
        },
      }),
      prisma.participant.create({
        data: {
          gameId: seed.activeGameId,
          displayName: "TestClaraSecret",
          normalizedName: "testclarasecret",
        },
      }),
    ]);

    const [a1, a2, a3] = await Promise.all([
      prisma.assignment.create({
        data: {
          gameId: seed.activeGameId,
          santaParticipantId: alice.id,
          childParticipantId: bob.id,
        },
      }),
      prisma.assignment.create({
        data: {
          gameId: seed.activeGameId,
          santaParticipantId: bob.id,
          childParticipantId: clara.id,
        },
      }),
      prisma.assignment.create({
        data: {
          gameId: seed.activeGameId,
          santaParticipantId: clara.id,
          childParticipantId: alice.id,
        },
      }),
    ]);

    // 2 submitted contributions + 1 unsubmitted draft (draft must NOT count as placed)
    await prisma.contribution.create({
      data: {
        gameId: seed.activeGameId,
        assignmentId: a1.id,
        messageContent: "ULTRA_PRIVATE_SANTA_LETTER_001",
        alias: "SECRET_ALIAS_REINDEER",
        ornamentDesignId: "crimson-gold-bauble",
        treeSlotIndex: 0,
        submittedAt: new Date("2026-12-21T10:00:00.000Z"),
      },
    });
    await prisma.contribution.create({
      data: {
        gameId: seed.activeGameId,
        assignmentId: a2.id,
        messageContent: "ULTRA_PRIVATE_SANTA_LETTER_002",
        alias: "SECRET_ALIAS_ELF",
        ornamentDesignId: "golden-filigree-orb",
        treeSlotIndex: 1,
        submittedAt: new Date("2026-12-21T11:00:00.000Z"),
      },
    });
    await prisma.contribution.create({
      data: {
        gameId: seed.activeGameId,
        assignmentId: a3.id,
        messageContent: "UNSUBMITTED_DRAFT_LETTER_003",
        alias: "SECRET_ALIAS_SNOWMAN",
      },
    });

    // Before reveal time
    const beforeReveal = await getPublicGameStatus({
      prisma,
      clock: createFixedClock("2026-12-25T18:29:59.999Z"),
    });

    expect(beforeReveal.status).toBe(GameStatus.CONTRIBUTIONS_IN_PROGRESS);
    expect(beforeReveal.effectiveStatus).toBe(GameStatus.CONTRIBUTIONS_IN_PROGRESS);
    expect(beforeReveal.isRevealAvailable).toBe(false);
    expect(beforeReveal.participantCount).toBe(3);
    expect(beforeReveal.participantLimit).toBe(3);
    expect(beforeReveal.completedContributionsCount).toBe(2);
    expect(beforeReveal.ornamentsSummary).toEqual({ totalPlaced: 2, totalExpected: 3 });

    // Strict privacy check: zero private data in serialized response
    const serialized = JSON.stringify(beforeReveal);
    expect(serialized).not.toContain("TestAliceSecret");
    expect(serialized).not.toContain("TestBobSecret");
    expect(serialized).not.toContain("TestClaraSecret");
    expect(serialized).not.toContain("ULTRA_PRIVATE_SANTA_LETTER");
    expect(serialized).not.toContain("UNSUBMITTED_DRAFT_LETTER");
    expect(serialized).not.toContain("SECRET_ALIAS_");
    expect(serialized).not.toContain(a1.id);
    expect(serialized).not.toContain(a2.id);
    expect(serialized).not.toContain(a3.id);

    // At exact server UTC reveal instant (without mutating persisted status!)
    const atReveal = await getPublicGameStatus({
      prisma,
      clock: createFixedClock("2026-12-25T18:30:00.000Z"),
    });

    expect(atReveal.status).toBe(GameStatus.CONTRIBUTIONS_IN_PROGRESS);
    expect(atReveal.effectiveStatus).toBe(GameStatus.REVEAL_AVAILABLE);
    expect(atReveal.isRevealAvailable).toBe(true);
  });

  it("acquires FOR UPDATE active game lock cleanly inside Serializable transaction", async () => {
    const seed = await seedDatabase(prisma);

    const lockedId = await withSerializableRetry(prisma, async (tx) => {
      const locked = await lockActiveGameRow(tx);
      expect(locked).not.toBeNull();
      expect(locked?.id).toBe(seed.activeGameId);
      expect(locked?.status).toBe(GameStatus.SETUP);
      return locked?.id;
    });

    expect(lockedId).toBe(seed.activeGameId);
  });

  it("serves HTTP 200 with Cache-Control: no-store from GET /api/game/status route handler", async () => {
    const seed = await seedDatabase(prisma);
    const originalDbUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;

    try {
      await disconnectPrisma();
      const response = await getGameStatusRoute();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(true);
      expect(body.data.gameId).toBe(seed.activeGameId);
      expect(body.data.status).toBe(GameStatus.SETUP);
      expect(body.data.effectiveStatus).toBe(GameStatus.SETUP);
      expect(body.data.isRevealAvailable).toBe(false);
    } finally {
      if (originalDbUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDbUrl;
      }
      await disconnectPrisma();
    }
  });
});
