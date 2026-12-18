// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as publicStatusRoute } from "@/app/api/game/status/route";
import { POST as identifyRoute } from "@/app/api/participants/identify/route";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { configureActiveGame, getAdminGameSummary } from "@/services/admin/game-config-service";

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

function makePost(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Phase 4 F4.5 — Atomic PostgreSQL Secret Santa Derangement Generation", () => {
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

  it("atomically generates and persists valid Secret Santa derangements across N=3, N=5, and N=12 upon final registration with zero privacy leakage", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");

    for (const groupSize of [3, 5, 12]) {
      await prisma.game.updateMany({
        where: { status: { not: GameStatus.RESET } },
        data: { status: GameStatus.RESET, resetAt: clock.now() },
      });

      const game = await configureActiveGame(
        {
          participantLimit: groupSize,
          revealAt: "2026-12-25T13:00:00.000Z",
          adminTimezone: "UTC",
        },
        { prisma, clock }
      );

      const registeredIds: string[] = [];

      // Participants 1..(N-1) create ZERO assignment rows
      for (let i = 1; i < groupSize; i += 1) {
        const res = await registerRoute(
          makePost("http://localhost:3000/api/participants/register", { name: `Santa ${i}` })
        );
        const body = await res.json();
        expect(res.status).toBe(201);
        expect(body.data.assignmentsGenerated).toBe(false);
        registeredIds.push(body.data.participant.id);
      }

      expect(await prisma.assignment.count({ where: { gameId: game.gameId } })).toBe(0);

      // Final N-th participant atomically closes registration AND persists all N assignments
      const finalRes = await registerRoute(
        makePost("http://localhost:3000/api/participants/register", { name: `Santa ${groupSize}` })
      );
      const finalBody = await finalRes.json();

      expect(finalRes.status).toBe(201);
      expect(finalBody.data.gameStatus).toBe(GameStatus.ASSIGNMENTS_GENERATED);
      expect(finalBody.data.registrationClosed).toBe(true);
      expect(finalBody.data.assignmentsGenerated).toBe(true);
      registeredIds.push(finalBody.data.participant.id);

      // Inspect persisted PostgreSQL assignments directly
      const assignments = await prisma.assignment.findMany({
        where: { gameId: game.gameId },
      });
      expect(assignments).toHaveLength(groupSize);

      const santaSet = new Set<string>();
      const childSet = new Set<string>();
      for (const row of assignments) {
        expect(row.santaParticipantId).not.toBe(row.childParticipantId);
        santaSet.add(row.santaParticipantId);
        childSet.add(row.childParticipantId);
      }
      expect(santaSet.size).toBe(groupSize);
      expect(childSet.size).toBe(groupSize);
      for (const id of registeredIds) {
        expect(santaSet.has(id)).toBe(true);
        expect(childSet.has(id)).toBe(true);
      }

      // Every participant identifying now sees hasAssignment: true with ZERO child leaks
      const identifyRes = await identifyRoute(
        makePost("http://localhost:3000/api/participants/identify", { name: "Santa 1" })
      );
      const identifyText = await identifyRes.text();
      const identifyBody = JSON.parse(identifyText);
      expect(identifyRes.status).toBe(200);
      expect(identifyBody.data.hasAssignment).toBe(true);
      expect(identifyText).not.toContain("Santa 2");

      // Public status and admin summary expose ZERO assignments or participant names
      const publicText = await (await publicStatusRoute()).text();
      const adminSummaryText = JSON.stringify(await getAdminGameSummary({ prisma, clock }));
      expect(publicText).not.toContain("Santa 1");
      expect(adminSummaryText).not.toContain("Santa 1");
      expect(adminSummaryText).not.toContain(assignments[0]!.id);
    }
  });

  it("generates distinct non-deterministic assignments across independent fresh games (N=8)", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const signatures = new Set<string>();

    for (let run = 0; run < 4; run += 1) {
      await prisma.game.updateMany({
        where: { status: { not: GameStatus.RESET } },
        data: { status: GameStatus.RESET, resetAt: clock.now() },
      });

      const game = await configureActiveGame(
        {
          participantLimit: 8,
          revealAt: "2026-12-25T13:00:00.000Z",
          adminTimezone: "UTC",
        },
        { prisma, clock }
      );

      for (let i = 1; i <= 8; i += 1) {
        const res = await registerRoute(
          makePost("http://localhost:3000/api/participants/register", { name: `Member ${i}` })
        );
        expect(res.status).toBe(201);
      }

      const assignments = await prisma.assignment.findMany({
        where: { gameId: game.gameId },
        include: {
          santaParticipant: { select: { displayName: true } },
          childParticipant: { select: { displayName: true } },
        },
        orderBy: { santaParticipant: { displayName: "asc" } },
      });

      signatures.add(
        assignments
          .map((row) => `${row.santaParticipant.displayName}->${row.childParticipant.displayName}`)
          .join("|")
      );
    }

    // With !8 = 14,833 derangements, 4 independent runs will produce at least 3 distinct sets
    expect(signatures.size).toBeGreaterThanOrEqual(3);
  });
});
