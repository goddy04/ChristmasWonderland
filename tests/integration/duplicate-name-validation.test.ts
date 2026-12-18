// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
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

function makeRegisterRequest(name: string): Request {
  return new Request("http://localhost:3000/api/participants/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

describe("Phase 4 F4.2 — Case-Insensitive, Whitespace & Unicode Duplicate Name Validation", () => {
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

  it("rejects Godwin, godwin, padded GODWIN, tab/NBSP, zero-width, smart apostrophe, and NFD Unicode duplicates with 409 DUPLICATE_PARTICIPANT_NAME", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    await configureActiveGame(
      {
        participantLimit: 10,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    // Seed canonical participants
    for (const canonical of ["Godwin", "O'Connor", "Anne Marie", "\u00C9lodie"]) {
      const okRes = await registerRoute(makeRegisterRequest(canonical));
      expect(okRes.status).toBe(201);
    }

    // All colliding variants must fail 409 DUPLICATE_PARTICIPANT_NAME
    const collidingVariants = [
      "godwin",
      "  GODWIN  ",
      "\tGodwin\n",
      "Godwin\u00A0",
      "Godwin\u200B",
      "o\u2019connor",
      "  ANNE   MARIE ",
      "anne\u00A0\u00A0marie",
      "e\u0301lodie",
    ];

    for (const variant of collidingVariants) {
      const dupRes = await registerRoute(makeRegisterRequest(variant));
      const dupBody = await dupRes.json();
      expect(dupRes.status).toBe(409);
      expect(dupBody.ok).toBe(false);
      expect(dupBody.error.code).toBe("DUPLICATE_PARTICIPANT_NAME");
    }

    // Distinct disambiguated name succeeds cleanly
    const distinctRes = await registerRoute(makeRegisterRequest("Godwin K."));
    expect(distinctRes.status).toBe(201);

    const total = await prisma.participant.count();
    expect(total).toBe(5);
  });

  it("enforces PostgreSQL UNIQUE(game_id, normalized_name) directly and allows re-registering the same name in a fresh game after RESET", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const game1 = await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    const firstRes = await registerRoute(makeRegisterRequest("Godwin"));
    expect(firstRes.status).toBe(201);

    // Direct PostgreSQL unique constraint blocks raw insert bypassing service pre-check
    await expect(
      prisma.participant.create({
        data: {
          gameId: game1.gameId,
          displayName: "GODWIN",
          normalizedName: "godwin",
        },
      })
    ).rejects.toMatchObject({ code: "P2002" });

    // Mark game1 RESET and open a brand new game -> "Godwin" is permitted again!
    await prisma.game.update({
      where: { id: game1.gameId },
      data: {
        status: GameStatus.RESET,
        resetAt: new Date("2026-12-20T13:00:00.000Z"),
      },
    });

    await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-26T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    const reusedRes = await registerRoute(makeRegisterRequest("Godwin"));
    expect(reusedRes.status).toBe(201);
  });

  it("serializes concurrent duplicate registration attempts so exactly one succeeds (201) and one fails (409 DUPLICATE_PARTICIPANT_NAME)", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    const [resA, resB] = await Promise.all([
      registerRoute(makeRegisterRequest("Godwin")),
      registerRoute(makeRegisterRequest("  GODWIN  ")),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const conflictResponse = resA.status === 409 ? resA : resB;
    const conflictBody = await conflictResponse.json();
    expect(conflictBody.error.code).toBe("DUPLICATE_PARTICIPANT_NAME");

    const count = await prisma.participant.count();
    expect(count).toBe(1);
  });
});
