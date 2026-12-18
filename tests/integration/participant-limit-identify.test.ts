// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as identifyRoute } from "@/app/api/participants/identify/route";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { configureActiveGame } from "@/services/admin/game-config-service";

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

describe("Phase 4 F4.3 — Configurable Participant Limits (3, 5, 12) & Returning Participant Identify", () => {
  beforeEach(async () => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;
    await disconnectPrisma();
    await resetTestDatabase();
    await seedDatabase(prisma);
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

  it("dynamically enforces arbitrary configured participant limits (N=3, N=5, N=12) with zero hardcoded group size", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");

    for (const configuredLimit of [3, 5, 12]) {
      // Mark any prior active game as RESET to test fresh configurable limit cleanly
      await prisma.game.updateMany({
        where: { status: { not: GameStatus.RESET } },
        data: {
          status: GameStatus.RESET,
          resetAt: clock.now(),
        },
      });

      const game = await configureActiveGame(
        {
          participantLimit: configuredLimit,
          revealAt: "2026-12-25T13:00:00.000Z",
          adminTimezone: "UTC",
        },
        { prisma, clock }
      );

      // Register exactly N participants -> all 201 Created
      for (let i = 1; i <= configuredLimit; i += 1) {
        const res = await registerRoute(
          makePost("http://localhost:3000/api/participants/register", {
            name: `Guest ${i}`,
          })
        );
        const body = await res.json();
        expect(res.status).toBe(201);
        expect(body.data.participantCount).toBe(i);
        expect(body.data.participantLimit).toBe(configuredLimit);
      }

      // (N+1)-th participant rejected 409 REGISTRATION_CLOSED
      const extraRes = await registerRoute(
        makePost("http://localhost:3000/api/participants/register", {
          name: `Guest ${configuredLimit + 1}`,
        })
      );
      const extraBody = await extraRes.json();
      expect(extraRes.status).toBe(409);
      expect(extraBody.error.code).toBe("REGISTRATION_CLOSED");

      // Exact N participants persisted for this game
      const persistedCount = await prisma.participant.count({
        where: { gameId: game.gameId },
      });
      expect(persistedCount).toBe(configuredLimit);
    }
  });

  it("resumes returning participants case/whitespace-insensitively without duplicates, reports assignment & contribution status, and returns uniform 404 without leaking names", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");

    // In SETUP before any registration, unknown name returns 404 PARTICIPANT_NOT_FOUND
    const setupRes = await identifyRoute(
      makePost("http://localhost:3000/api/participants/identify", { name: "Godwin" })
    );
    expect(setupRes.status).toBe(404);

    // Invalid name returns 400 VALIDATION_ERROR
    const invalidRes = await identifyRoute(
      makePost("http://localhost:3000/api/participants/identify", { name: "A" })
    );
    expect(invalidRes.status).toBe(400);

    const game = await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma, clock }
    );

    // Register first 2 of 3 participants (still REGISTRATION_OPEN -> hasAssignment: false)
    const r1 = await (
      await registerRoute(
        makePost("http://localhost:3000/api/participants/register", { name: "Godwin" })
      )
    ).json();
    const r2 = await (
      await registerRoute(
        makePost("http://localhost:3000/api/participants/register", { name: "Clara" })
      )
    ).json();

    // Returning participant identifies with mixed case + padding while open -> 200 OK, zero duplicate created
    const resumeOpenRes = await identifyRoute(
      makePost("http://localhost:3000/api/participants/identify", { name: "  GODWIN  " })
    );
    const resumeOpenBody = await resumeOpenRes.json();

    expect(resumeOpenRes.status).toBe(200);
    expect(resumeOpenRes.headers.get("cache-control")).toBe("no-store");
    expect(resumeOpenBody.ok).toBe(true);
    expect(resumeOpenBody.data).toMatchObject({
      gameId: game.gameId,
      participant: {
        id: r1.data.participant.id,
        displayName: "Godwin",
      },
      participantCount: 2,
      participantLimit: 3,
      hasAssignment: false,
      contributionStatus: "NOT_STARTED",
    });
    expect(await prisma.participant.count({ where: { gameId: game.gameId } })).toBe(2);

    // Register 3rd (final) participant -> automatically closes & generates all 3 assignments!
    await registerRoute(
      makePost("http://localhost:3000/api/participants/register", { name: "David" })
    );
    expect(await prisma.participant.count({ where: { gameId: game.gameId } })).toBe(3);

    // Unknown name returns uniform 404 and leaks ZERO registered names
    const unknownRes = await identifyRoute(
      makePost("http://localhost:3000/api/participants/identify", { name: "Stranger" })
    );
    const unknownText = await unknownRes.text();
    const unknownBody = JSON.parse(unknownText);
    expect(unknownRes.status).toBe(404);
    expect(unknownBody.error.code).toBe("PARTICIPANT_NOT_FOUND");
    expect(unknownText).not.toContain("Godwin");
    expect(unknownText).not.toContain("Clara");
    expect(unknownText).not.toContain("David");

    // Advance to CONTRIBUTIONS_IN_PROGRESS and attach DRAFT + SUBMITTED contributions
    // onto the real auto-generated Assignment rows for Godwin and Clara
    await prisma.game.update({
      where: { id: game.gameId },
      data: { status: GameStatus.CONTRIBUTIONS_IN_PROGRESS },
    });

    const a1 = await prisma.assignment.findFirstOrThrow({
      where: { gameId: game.gameId, santaParticipantId: r1.data.participant.id },
    });
    const a2 = await prisma.assignment.findFirstOrThrow({
      where: { gameId: game.gameId, santaParticipantId: r2.data.participant.id },
      include: { childParticipant: { select: { displayName: true } } },
    });
    const design = await prisma.ornamentDesign.findFirstOrThrow();

    await prisma.contribution.create({
      data: {
        gameId: game.gameId,
        assignmentId: a1.id,
        messageContent: "Draft note for child",
        alias: "DraftElf",
        submittedAt: null,
      },
    });
    await prisma.contribution.create({
      data: {
        gameId: game.gameId,
        assignmentId: a2.id,
        messageContent: "Submitted letter for child",
        alias: "StarElf",
        ornamentDesignId: design.id,
        treeSlotIndex: 0,
        submittedAt: new Date("2026-12-20T14:00:00.000Z"),
      },
    });

    const draftIdentify = await (
      await identifyRoute(
        makePost("http://localhost:3000/api/participants/identify", { name: "godwin" })
      )
    ).json();
    expect(draftIdentify.data.hasAssignment).toBe(true);
    expect(draftIdentify.data.contributionStatus).toBe("DRAFT");

    const submittedIdentify = await (
      await identifyRoute(
        makePost("http://localhost:3000/api/participants/identify", { name: "clara" })
      )
    ).json();
    expect(submittedIdentify.data.hasAssignment).toBe(true);
    expect(submittedIdentify.data.contributionStatus).toBe("SUBMITTED");
    // Privacy check: identify NEVER leaks child's name, message, or alias!
    expect(JSON.stringify(submittedIdentify)).not.toContain(a2.childParticipant.displayName);
    expect(JSON.stringify(submittedIdentify)).not.toContain("StarElf");
  });
});
