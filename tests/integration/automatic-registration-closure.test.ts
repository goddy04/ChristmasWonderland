// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as publicStatusRoute } from "@/app/api/game/status/route";
import { POST as identifyRoute } from "@/app/api/participants/identify/route";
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

function makePost(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Phase 4 F4.4 — Automatic Registration Closure at Configured Participant Limit", () => {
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

  it("keeps REGISTRATION_OPEN for participants 1..(N-1), atomically closes to ASSIGNMENTS_GENERATED on N-th registration, locks admin limit, and rejects (N+1)-th with 409 REGISTRATION_CLOSED", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    const configured = await configureActiveGame(
      {
        participantLimit: 4,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma, clock }
    );

    // Participants 1..3 keep registration open
    for (const [idx, name] of ["Alice", "Bob", "Clara"].entries()) {
      const res = await registerRoute(
        makePost("http://localhost:3000/api/participants/register", { name })
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.data.participantCount).toBe(idx + 1);
      expect(body.data.gameStatus).toBe(GameStatus.REGISTRATION_OPEN);
      expect(body.data.registrationClosed).toBe(false);
    }

    // 4th (final) participant triggers atomic automatic closure -> ASSIGNMENTS_GENERATED
    const finalRes = await registerRoute(
      makePost("http://localhost:3000/api/participants/register", { name: "David" })
    );
    const finalBody = await finalRes.json();

    expect(finalRes.status).toBe(201);
    expect(finalBody.data.participantCount).toBe(4);
    expect(finalBody.data.gameStatus).toBe(GameStatus.ASSIGNMENTS_GENERATED);
    expect(finalBody.data.effectiveStatus).toBe(GameStatus.ASSIGNMENTS_GENERATED);
    expect(finalBody.data.registrationClosed).toBe(true);

    // Verify PostgreSQL game row and public /api/game/status reflect closed status
    const dbGame = await prisma.game.findUniqueOrThrow({ where: { id: configured.gameId } });
    expect(dbGame.status).toBe(GameStatus.ASSIGNMENTS_GENERATED);

    const statusRes = await publicStatusRoute();
    const statusBody = await statusRes.json();
    expect(statusBody.data.status).toBe(GameStatus.ASSIGNMENTS_GENERATED);
    expect(statusBody.data.participantCount).toBe(4);

    // 5th (N+1) participant rejected 409 REGISTRATION_CLOSED — even if trying an existing name
    // (guarantees zero name enumeration after registration closes)
    for (const lateName of ["Emma", "Alice"]) {
      const lateRes = await registerRoute(
        makePost("http://localhost:3000/api/participants/register", { name: lateName })
      );
      const lateBody = await lateRes.json();
      expect(lateRes.status).toBe(409);
      expect(lateBody.error.code).toBe("REGISTRATION_CLOSED");
    }

    // Admin participantLimit is now automatically locked (409 PARTICIPANT_LIMIT_LOCKED)
    await expect(
      configureActiveGame(
        {
          participantLimit: 6,
          revealAt: "2026-12-25T13:00:00.000Z",
          adminTimezone: "Asia/Kolkata",
        },
        { prisma, clock }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "PARTICIPANT_LIMIT_LOCKED" });

    // Returning participant identify still works seamlessly after automatic closure
    const identifyRes = await identifyRoute(
      makePost("http://localhost:3000/api/participants/identify", { name: "  clara " })
    );
    const identifyBody = await identifyRes.json();
    expect(identifyRes.status).toBe(200);
    expect(identifyBody.data.participant.displayName).toBe("Clara");
    expect(identifyBody.data.gameStatus).toBe(GameStatus.ASSIGNMENTS_GENERATED);

    expect(await prisma.participant.count({ where: { gameId: configured.gameId } })).toBe(4);
  });
});
