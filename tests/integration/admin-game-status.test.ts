// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as adminGameRoute } from "@/app/api/admin/game/route";
import { POST as loginRoute } from "@/app/api/admin/login/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { hashPassword } from "@/lib/security/password";
import { ADMIN_SESSION_COOKIE_NAME } from "@/lib/security/session";
import { getAdminGameSummary } from "@/services/admin/game-config-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
const TEST_ADMIN_USERNAME = "status_test_admin";
const TEST_ADMIN_PASSWORD = "StatusAdminPassword#2026";
let originalDatabaseUrl: string | undefined;

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
  ]);
}

async function seedAdminAndGetCookie(): Promise<string> {
  const passwordHash = await hashPassword(TEST_ADMIN_PASSWORD);
  await prisma.administrator.create({
    data: {
      username: TEST_ADMIN_USERNAME,
      passwordHash,
    },
  });

  const loginRes = await loginRoute(
    new Request("http://localhost:3000/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        username: TEST_ADMIN_USERNAME,
        password: TEST_ADMIN_PASSWORD,
      }),
    })
  );

  const setCookie = loginRes.headers.get("set-cookie");
  const match = setCookie?.match(new RegExp(`${ADMIN_SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match?.[1]) {
    throw new Error("Expected admin login cookie to be issued.");
  }

  return `${ADMIN_SESSION_COOKIE_NAME}=${match[1]}`;
}

describe("Phase 3 F3.3 — Protected GET /api/admin/game & Privacy-Safe Aggregate Progress", () => {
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

  it("blocks unauthenticated GET /api/admin/game with 401 ADMIN_UNAUTHORIZED", async () => {
    const res = await adminGameRoute(new Request("http://localhost:3000/api/admin/game"));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("ADMIN_UNAUTHORIZED");
  });

  it("returns exact aggregate counts, respects server UTC reveal derivation, and exposes ZERO participant names, assignments, aliases, or private letters", async () => {
    const adminCookie = await seedAdminAndGetCookie();

    // Update active seeded game into CONTRIBUTIONS_IN_PROGRESS with 3 participants,
    // 3 assignments, 2 submitted contributions, and 1 draft contribution
    const activeGame = await prisma.game.findFirstOrThrow({
      where: { status: { not: GameStatus.RESET } },
    });

    const revealAt = new Date("2026-12-25T13:00:00.000Z");
    await prisma.game.update({
      where: { id: activeGame.id },
      data: {
        status: GameStatus.CONTRIBUTIONS_IN_PROGRESS,
        participantLimit: 3,
        revealAt,
        adminTimezone: "Asia/Kolkata",
      },
    });

    const p1 = await prisma.participant.create({
      data: { gameId: activeGame.id, displayName: "SecretAlice", normalizedName: "secretalice" },
    });
    const p2 = await prisma.participant.create({
      data: { gameId: activeGame.id, displayName: "SecretBob", normalizedName: "secretbob" },
    });
    const p3 = await prisma.participant.create({
      data: { gameId: activeGame.id, displayName: "SecretClara", normalizedName: "secretclara" },
    });

    const a1 = await prisma.assignment.create({
      data: { gameId: activeGame.id, santaParticipantId: p1.id, childParticipantId: p2.id },
    });
    const a2 = await prisma.assignment.create({
      data: { gameId: activeGame.id, santaParticipantId: p2.id, childParticipantId: p3.id },
    });
    const a3 = await prisma.assignment.create({
      data: { gameId: activeGame.id, santaParticipantId: p3.id, childParticipantId: p1.id },
    });

    const design = await prisma.ornamentDesign.findFirstOrThrow();

    await prisma.contribution.createMany({
      data: [
        {
          gameId: activeGame.id,
          assignmentId: a1.id,
          messageContent: "TOP_SECRET_CHRISTMAS_LETTER_ALPHA",
          alias: "FrostyAliasOne",
          ornamentDesignId: design.id,
          treeSlotIndex: 0,
          submittedAt: new Date("2026-12-20T10:00:00.000Z"),
        },
        {
          gameId: activeGame.id,
          assignmentId: a2.id,
          messageContent: "TOP_SECRET_CHRISTMAS_LETTER_BETA",
          alias: "StarlightAliasTwo",
          ornamentDesignId: design.id,
          treeSlotIndex: 1,
          submittedAt: new Date("2026-12-20T11:00:00.000Z"),
        },
        {
          gameId: activeGame.id,
          assignmentId: a3.id,
          messageContent: "TOP_SECRET_DRAFT_LETTER_GAMMA",
          alias: "MidnightDraftThree",
          ornamentDesignId: null,
          treeSlotIndex: null,
          submittedAt: null,
        },
      ],
    });

    // Authorized GET /api/admin/game HTTP check
    const res = await adminGameRoute(
      new Request("http://localhost:3000/api/admin/game", {
        headers: { cookie: adminCookie },
      })
    );
    const rawJson = await res.text();
    const body = JSON.parse(rawJson);

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.ok).toBe(true);
    expect(body.data).toMatchObject({
      gameId: activeGame.id,
      status: "CONTRIBUTIONS_IN_PROGRESS",
      participantLimit: 3,
      registeredCount: 3,
      assignmentsGenerated: true,
      completedContributionsCount: 2,
      draftContributionsCount: 1,
      revealAt: revealAt.toISOString(),
      adminTimezone: "Asia/Kolkata",
    });

    // Strict privacy check: ZERO private names, letters, aliases, or assignment IDs leaked!
    const forbiddenSubstrings = [
      "SecretAlice",
      "SecretBob",
      "SecretClara",
      "TOP_SECRET_CHRISTMAS_LETTER_ALPHA",
      "TOP_SECRET_CHRISTMAS_LETTER_BETA",
      "TOP_SECRET_DRAFT_LETTER_GAMMA",
      "FrostyAliasOne",
      "StarlightAliasTwo",
      "MidnightDraftThree",
      a1.id,
      a2.id,
      a3.id,
    ];
    for (const secret of forbiddenSubstrings) {
      expect(rawJson).not.toContain(secret);
    }

    // Verify server-UTC reveal transition derivation before and at revealAt
    const beforeReveal = await getAdminGameSummary({
      prisma,
      clock: createFixedClock("2026-12-25T12:59:59.000Z"),
    });
    expect(beforeReveal.effectiveStatus).toBe(GameStatus.CONTRIBUTIONS_IN_PROGRESS);
    expect(beforeReveal.isRevealAvailable).toBe(false);

    const atReveal = await getAdminGameSummary({
      prisma,
      clock: createFixedClock("2026-12-25T13:00:00.000Z"),
    });
    expect(atReveal.effectiveStatus).toBe(GameStatus.REVEAL_AVAILABLE);
    expect(atReveal.isRevealAvailable).toBe(true);
  });
});
