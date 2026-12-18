// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as resetGameRoute } from "@/app/api/admin/game/reset/route";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { hashPassword } from "@/lib/security/password";
import { ADMIN_SESSION_COOKIE_NAME } from "@/lib/security/session";
import { authenticateAdministrator } from "@/services/admin/auth-service";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { RESET_CONFIRMATION_PHRASE, resetActiveGame } from "@/services/admin/game-reset-service";
import { createContribution } from "@/services/contributions/contribution-service";
import { getPublicTreeOrnaments } from "@/services/ornaments/tree-ornaments-service";
import { registerParticipant } from "@/services/participants/registration-service";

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
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

async function createAdminCookie(): Promise<string> {
  const passwordHash = await hashPassword("SuperSecretResetPass!99");
  await prisma.administrator.create({
    data: { username: "resetadmin", passwordHash },
  });
  const login = await authenticateAdministrator({
    username: "resetadmin",
    password: "SuperSecretResetPass!99",
    prisma,
  });
  return `${ADMIN_SESSION_COOKIE_NAME}=${login.rawToken}`;
}

describe("Confirmation-gated transactional admin game reset (F9.1)", () => {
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

  it("enforces admin auth, CSRF origin, confirmation phrase, atomic purge + fresh SETUP game, and rollback safety", async () => {
    await seedDatabase(prisma);
    const cookie = await createAdminCookie();

    // Populate a full 3-player game with assignments & placed ornaments
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2030-12-25T18:30:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma }
    );
    for (const name of ["Godwin", "Clara", "Mateo"]) {
      await registerParticipant({ name }, { prisma });
    }
    await createContribution(
      {
        participantName: "Godwin",
        messageContent: "Merry Christmas!",
        alias: "Polar Star",
        ornamentDesignId: "crimson-gold-bauble",
        submit: true,
      },
      { prisma }
    );

    // 1. Unauthenticated -> 401 ADMIN_UNAUTHORIZED
    const unauthRes = await resetGameRoute(
      new Request("http://localhost:3000/api/admin/game/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: RESET_CONFIRMATION_PHRASE,
        }),
      })
    );
    expect(unauthRes.status).toBe(401);

    // 2. Cross-origin CSRF -> 403 CSRF_REJECTED
    const csrfRes = await resetGameRoute(
      new Request("http://localhost:3000/api/admin/game/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example.com",
          Cookie: cookie,
        },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: RESET_CONFIRMATION_PHRASE,
        }),
      })
    );
    expect(csrfRes.status).toBe(403);

    // 3. Wrong phrase -> 400 CONFIRMATION_REQUIRED
    const badPhraseRes = await resetGameRoute(
      new Request("http://localhost:3000/api/admin/game/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          Cookie: cookie,
        },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: "reset please",
        }),
      })
    );
    expect(badPhraseRes.status).toBe(400);
    expect((await badPhraseRes.json()).error.code).toBe("CONFIRMATION_REQUIRED");

    // 4. Mid-transaction error rolls back completely (nothing deleted!)
    await expect(
      resetActiveGame(
        { confirmReset: true, confirmationPhrase: RESET_CONFIRMATION_PHRASE },
        {
          prisma,
          beforeCommitHook: () => {
            throw new Error("Simulated mid-reset failure");
          },
        }
      )
    ).rejects.toMatchObject({ statusCode: 500, code: "RESET_FAILED" });

    expect(await prisma.participant.count()).toBe(3);
    expect(await prisma.assignment.count()).toBe(3);
    expect(await prisma.contribution.count()).toBe(1);

    // 5. Valid confirmation resets everything atomically & preserves ornaments + admins
    const okRes = await resetGameRoute(
      new Request("http://localhost:3000/api/admin/game/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          Cookie: cookie,
        },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: RESET_CONFIRMATION_PHRASE,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.ok).toBe(true);
    expect(okBody.data.status).toBe("SETUP");
    expect(okBody.data.previousGameId).not.toBe(okBody.data.newGameId);
    expect(okBody.data.game.adminTimezone).toBe("Asia/Kolkata");

    // All participant data purged, ornament designs & admin intact
    expect(await prisma.participant.count()).toBe(0);
    expect(await prisma.assignment.count()).toBe(0);
    expect(await prisma.contribution.count()).toBe(0);
    expect(await prisma.ornamentDesign.count()).toBe(8);
    expect(await prisma.administrator.count()).toBe(1);

    // Tree is now clean and prior participant name "Godwin" can register cleanly in new game
    const freshTree = await getPublicTreeOrnaments({ prisma });
    expect(freshTree.gameId).toBe(okBody.data.newGameId);
    expect(freshTree.ornaments).toHaveLength(0);

    await configureActiveGame(
      {
        participantLimit: 4,
        revealAt: "2031-12-25T18:30:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma }
    );
    const reReg = await registerParticipant({ name: "Godwin" }, { prisma });
    expect(reReg.gameId).toBe(okBody.data.newGameId);
    expect(reReg.participantCount).toBe(1);
  });
});
