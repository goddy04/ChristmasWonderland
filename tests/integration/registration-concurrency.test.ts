// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { lockActiveGameRow, withSerializableRetry } from "@/lib/db/transactions";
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

function makeRegisterRequest(name: string): Request {
  return new Request("http://localhost:3000/api/participants/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

describe("Phase 4 F4.8 — Concurrent Final-Slot Registration & Atomic Assignment Persistence", () => {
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

  it("handles 8 simultaneous final-slot contenders cleanly: exact 1 wins (201), 7 receive 409 REGISTRATION_CLOSED, zero 500s, and exact N valid assignments persist", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const game = await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    // Pre-fill 4 of 5 slots
    for (const name of ["Alpha", "Bravo", "Charlie", "Delta"]) {
      const res = await registerRoute(makeRegisterRequest(name));
      expect(res.status).toBe(201);
    }

    // Fire 8 simultaneous contenders for the single remaining 5th slot
    const contenders = [
      "Contender 1",
      "Contender 2",
      "Contender 3",
      "Contender 4",
      "Contender 5",
      "Contender 6",
      "Contender 7",
      "Contender 8",
    ];
    const responses = await Promise.all(
      contenders.map((name) => registerRoute(makeRegisterRequest(name)))
    );
    const results = await Promise.all(
      responses.map(async (res) => ({ status: res.status, body: await res.json() }))
    );

    const winners = results.filter((r) => r.status === 201);
    const closed = results.filter(
      (r) => r.status === 409 && r.body.error?.code === "REGISTRATION_CLOSED"
    );
    const serverErrors = results.filter((r) => r.status >= 500);

    expect(serverErrors).toHaveLength(0);
    expect(winners).toHaveLength(1);
    expect(closed).toHaveLength(7);
    expect(winners[0]?.body.data.gameStatus).toBe(GameStatus.ASSIGNMENTS_GENERATED);
    expect(winners[0]?.body.data.assignmentsGenerated).toBe(true);

    // Verify exact DB consistency: 5 participants, 5 valid bijective assignments, ASSIGNMENTS_GENERATED
    const [dbGame, participants, assignments] = await Promise.all([
      prisma.game.findUniqueOrThrow({ where: { id: game.gameId } }),
      prisma.participant.findMany({ where: { gameId: game.gameId }, select: { id: true } }),
      prisma.assignment.findMany({
        where: { gameId: game.gameId },
        select: { santaParticipantId: true, childParticipantId: true },
      }),
    ]);

    expect(dbGame.status).toBe(GameStatus.ASSIGNMENTS_GENERATED);
    expect(participants).toHaveLength(5);
    expect(assignments).toHaveLength(5);
    expect(() =>
      assertValidSecretSantaAssignments(
        participants.map((p) => p.id),
        assignments
      )
    ).not.toThrow();
  });

  it("handles a 10-user simultaneous stampede from an empty N=4 game with exact 4 winners, 6 closures, and zero partial assignment sets", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const game = await configureActiveGame(
      {
        participantLimit: 4,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    const stampedeNames = Array.from({ length: 10 }, (_, i) => `Runner ${i + 1}`);
    const responses = await Promise.all(
      stampedeNames.map((name) => registerRoute(makeRegisterRequest(name)))
    );
    const results = await Promise.all(
      responses.map(async (res) => ({ status: res.status, body: await res.json() }))
    );

    const winners = results.filter((r) => r.status === 201);
    const closed = results.filter(
      (r) => r.status === 409 && r.body.error?.code === "REGISTRATION_CLOSED"
    );

    expect(results.filter((r) => r.status >= 500)).toHaveLength(0);
    expect(winners).toHaveLength(4);
    expect(closed).toHaveLength(6);

    const [participants, assignments] = await Promise.all([
      prisma.participant.findMany({ where: { gameId: game.gameId }, select: { id: true } }),
      prisma.assignment.findMany({
        where: { gameId: game.gameId },
        select: { santaParticipantId: true, childParticipantId: true },
      }),
    ]);

    expect(participants).toHaveLength(4);
    expect(assignments).toHaveLength(4);
    expect(() =>
      assertValidSecretSantaAssignments(
        participants.map((p) => p.id),
        assignments
      )
    ).not.toThrow();
  });

  it("rolls back the entire final-slot registration transaction atomically if assignment write fails, leaving zero partial rows", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const game = await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    for (const name of ["First", "Second"]) {
      expect((await registerRoute(makeRegisterRequest(name))).status).toBe(201);
    }

    // Simulate mid-transaction failure after inserting 3rd participant and updating game status
    await expect(
      withSerializableRetry(prisma, async (tx) => {
        const locked = await lockActiveGameRow(tx);
        expect(locked?.id).toBe(game.gameId);

        const third = await tx.participant.create({
          data: { gameId: game.gameId, displayName: "Third", normalizedName: "third" },
        });

        await tx.game.update({
          where: { id: game.gameId },
          data: { status: GameStatus.ASSIGNMENTS_GENERATED },
        });

        // Deliberately violate chk_assignments_no_self to force PostgreSQL transaction abort
        await tx.assignment.create({
          data: {
            gameId: game.gameId,
            santaParticipantId: third.id,
            childParticipantId: third.id,
          },
        });
      })
    ).rejects.toThrow();

    // Confirm atomic rollback: STILL 2 participants, 0 assignments, and REGISTRATION_OPEN!
    const [dbGame, participantCount, assignmentCount] = await Promise.all([
      prisma.game.findUniqueOrThrow({ where: { id: game.gameId } }),
      prisma.participant.count({ where: { gameId: game.gameId } }),
      prisma.assignment.count({ where: { gameId: game.gameId } }),
    ]);

    expect(dbGame.status).toBe(GameStatus.REGISTRATION_OPEN);
    expect(participantCount).toBe(2);
    expect(assignmentCount).toBe(0);
  });
});
