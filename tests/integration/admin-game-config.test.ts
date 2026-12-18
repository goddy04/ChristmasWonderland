// @vitest-environment node
import "dotenv/config";
import { GameStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as configureRoute } from "@/app/api/admin/game/configure/route";
import { POST as loginRoute } from "@/app/api/admin/login/route";
import { GET as publicStatusRoute } from "@/app/api/game/status/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/security/password";
import { ADMIN_SESSION_COOKIE_NAME } from "@/lib/security/session";
import { configureActiveGame } from "@/services/admin/game-config-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
const TEST_ADMIN_USERNAME = "config_test_admin";
const TEST_ADMIN_PASSWORD = "ConfigAdminPassword#2026";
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

async function seedAdminAndLoginCookie(): Promise<string> {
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

describe("Phase 3 F3.2 — Dynamic Game Configuration API & State Invariants", () => {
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

  it("blocks unauthenticated requests (401) and cross-origin CSRF requests (403)", async () => {
    const unauthRes = await configureRoute(
      new Request("http://localhost:3000/api/admin/game/configure", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          participantLimit: 5,
          revealAt: "2099-12-25T18:30:00.000Z",
          adminTimezone: "UTC",
        }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const adminCookie = await seedAdminAndLoginCookie();

    const csrfRes = await configureRoute(
      new Request("http://localhost:3000/api/admin/game/configure", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example.com",
          cookie: adminCookie,
        },
        body: JSON.stringify({
          participantLimit: 5,
          revealAt: "2099-12-25T18:30:00.000Z",
          adminTimezone: "UTC",
        }),
      })
    );
    expect(csrfRes.status).toBe(403);
  });

  it("configures SETUP -> REGISTRATION_OPEN with arbitrary participant limits (7, 3, 100) and persists UTC revealAt reflected in GET /api/game/status", async () => {
    const adminCookie = await seedAdminAndLoginCookie();
    const futureRevealIso = "2099-12-25T13:00:00.000Z";

    const firstRes = await configureRoute(
      new Request("http://localhost:3000/api/admin/game/configure", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          cookie: adminCookie,
        },
        body: JSON.stringify({
          participantLimit: 7,
          revealAt: futureRevealIso,
          adminTimezone: "Asia/Kolkata",
        }),
      })
    );
    const firstBody = await firstRes.json();

    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get("cache-control")).toBe("no-store");
    expect(firstBody.ok).toBe(true);
    expect(firstBody.data.status).toBe("REGISTRATION_OPEN");
    expect(firstBody.data.effectiveStatus).toBe("REGISTRATION_OPEN");
    expect(firstBody.data.participantLimit).toBe(7);
    expect(firstBody.data.revealAt).toBe(futureRevealIso);
    expect(firstBody.data.adminTimezone).toBe("Asia/Kolkata");

    // Verify dynamic boundary updates (3 and 100) succeed cleanly with 0 registered
    for (const dynamicLimit of [3, 100]) {
      const updateRes = await configureRoute(
        new Request("http://localhost:3000/api/admin/game/configure", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
            cookie: adminCookie,
          },
          body: JSON.stringify({
            participantLimit: dynamicLimit,
            revealAt: futureRevealIso,
            adminTimezone: "America/New_York",
          }),
        })
      );
      const updateBody = await updateRes.json();
      expect(updateRes.status).toBe(200);
      expect(updateBody.data.participantLimit).toBe(dynamicLimit);
    }

    // Verify public GET /api/game/status reflects persisted configuration
    const statusRes = await publicStatusRoute();
    const statusBody = await statusRes.json();

    expect(statusRes.status).toBe(200);
    expect(statusBody.data.status).toBe("REGISTRATION_OPEN");
    expect(statusBody.data.participantLimit).toBe(100);
    expect(statusBody.data.revealAt).toBe(futureRevealIso);
    expect(statusBody.data.ornamentsSummary.totalExpected).toBe(100);
  });

  it("rejects out-of-range participant limits, past reveal timestamps, and invalid IANA timezones with 400 VALIDATION_ERROR", async () => {
    const adminCookie = await seedAdminAndLoginCookie();

    const invalidPayloads = [
      { participantLimit: 2, revealAt: "2099-12-25T13:00:00.000Z", adminTimezone: "UTC" },
      { participantLimit: 101, revealAt: "2099-12-25T13:00:00.000Z", adminTimezone: "UTC" },
      { participantLimit: 4.5, revealAt: "2099-12-25T13:00:00.000Z", adminTimezone: "UTC" },
      { participantLimit: 5, revealAt: "2020-12-25T13:00:00.000Z", adminTimezone: "UTC" },
      { participantLimit: 5, revealAt: "2099-12-25T13:00:00.000Z", adminTimezone: "Mars/Olympus" },
    ];

    for (const payload of invalidPayloads) {
      const res = await configureRoute(
        new Request("http://localhost:3000/api/admin/game/configure", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
            cookie: adminCookie,
          },
          body: JSON.stringify(payload),
        })
      );
      const body = await res.json();
      expect(res.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("prevents lowering participantLimit to or below registeredCount during REGISTRATION_OPEN, locks limit after ASSIGNMENTS_GENERATED, and locks all edits once REVEAL_AVAILABLE", async () => {
    const clockBeforeReveal = createFixedClock("2026-12-20T12:00:00.000Z");

    // 1. Configure open game with limit 5
    const configured = await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-25T18:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock: clockBeforeReveal }
    );

    // Seed 4 registered participants in REGISTRATION_OPEN
    await prisma.participant.createMany({
      data: [
        { gameId: configured.gameId, displayName: "Alice", normalizedName: "alice" },
        { gameId: configured.gameId, displayName: "Bob", normalizedName: "bob" },
        { gameId: configured.gameId, displayName: "Clara", normalizedName: "clara" },
        { gameId: configured.gameId, displayName: "David", normalizedName: "david" },
      ],
    });

    // Reject setting limit <= 4 while 4 are registered
    await expect(
      configureActiveGame(
        {
          participantLimit: 4,
          revealAt: "2026-12-25T18:00:00.000Z",
          adminTimezone: "UTC",
        },
        { prisma, clock: clockBeforeReveal }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "INVALID_PARTICIPANT_LIMIT" });

    // Allow increasing limit to 6
    const expanded = await configureActiveGame(
      {
        participantLimit: 6,
        revealAt: "2026-12-25T18:00:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma, clock: clockBeforeReveal }
    );
    expect(expanded.participantLimit).toBe(6);

    // 2. Simulate ASSIGNMENTS_GENERATED -> participantLimit must be locked (409 PARTICIPANT_LIMIT_LOCKED)
    await prisma.game.update({
      where: { id: configured.gameId },
      data: { status: GameStatus.ASSIGNMENTS_GENERATED },
    });

    await expect(
      configureActiveGame(
        {
          participantLimit: 8,
          revealAt: "2026-12-26T18:00:00.000Z",
          adminTimezone: "Asia/Kolkata",
        },
        { prisma, clock: clockBeforeReveal }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "PARTICIPANT_LIMIT_LOCKED" });

    // Keeping same participantLimit (6) allows updating revealAt pre-reveal
    const rescheduled = await configureActiveGame(
      {
        participantLimit: 6,
        revealAt: "2026-12-26T18:00:00.000Z",
        adminTimezone: "Europe/London",
      },
      { prisma, clock: clockBeforeReveal }
    );
    expect(rescheduled.revealAt).toBe("2026-12-26T18:00:00.000Z");
    expect(rescheduled.adminTimezone).toBe("Europe/London");

    // 3. Once server UTC clock reaches revealAt (REVEAL_AVAILABLE), lock all configuration edits
    const clockAtReveal = createFixedClock("2026-12-26T18:00:00.000Z");
    await expect(
      configureActiveGame(
        {
          participantLimit: 6,
          revealAt: "2026-12-27T18:00:00.000Z",
          adminTimezone: "Europe/London",
        },
        { prisma, clock: clockAtReveal }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "REVEAL_ALREADY_STARTED" });
  });
});
