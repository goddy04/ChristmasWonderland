// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as assignmentRoute } from "@/app/api/participants/assignment/route";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { encodeParticipantIdentityHeader } from "@/lib/participants/identity-header";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { getPrivateParticipantAssignment } from "@/services/assignments/assignment-service";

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

function makeAssignmentRequest(nameHeader?: string): Request {
  const headers: Record<string, string> = {};
  if (nameHeader !== undefined) {
    headers["x-participant-name"] = nameHeader;
  }
  return new Request("http://localhost:3000/api/participants/assignment", {
    method: "GET",
    headers,
  });
}

describe("Phase 4 F4.7 — Private GET /api/participants/assignment Retrieval & Strict Isolation", () => {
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

  it("enforces missing/malformed identity (400), pre-assignment gate (409), and unknown participant (404) without leaking names", async () => {
    // Missing header -> 400 MISSING_PARTICIPANT_IDENTITY
    const missingRes = await assignmentRoute(makeAssignmentRequest());
    const missingBody = await missingRes.json();
    expect(missingRes.status).toBe(400);
    expect(missingBody.error.code).toBe("MISSING_PARTICIPANT_IDENTITY");

    // Malformed header -> 400 MISSING_PARTICIPANT_IDENTITY
    const badRes = await assignmentRoute(makeAssignmentRequest("A"));
    const badBody = await badRes.json();
    expect(badRes.status).toBe(400);
    expect(badBody.error.code).toBe("MISSING_PARTICIPANT_IDENTITY");

    // Game in SETUP -> 409 ASSIGNMENTS_NOT_READY
    const setupRes = await assignmentRoute(makeAssignmentRequest("Godwin"));
    const setupBody = await setupRes.json();
    expect(setupRes.status).toBe(409);
    expect(setupBody.error.code).toBe("ASSIGNMENTS_NOT_READY");

    // Game in REGISTRATION_OPEN -> 409 ASSIGNMENTS_NOT_READY
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Godwin" }),
      })
    );

    const openRes = await assignmentRoute(makeAssignmentRequest("Godwin"));
    const openBody = await openRes.json();
    expect(openRes.status).toBe(409);
    expect(openBody.error.code).toBe("ASSIGNMENTS_NOT_READY");
  });

  it("returns ONLY each requester's own assigned Christmas child across all 5 participants (incl. Unicode) with zero leakage of other pairings and accurate canEditContribution", async () => {
    const clockBeforeReveal = createFixedClock("2026-12-20T12:00:00.000Z");
    const game = await configureActiveGame(
      {
        participantLimit: 5,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma, clock: clockBeforeReveal }
    );

    const names = ["Godwin", "Clara", "David", "Élodie", "Marcus"];
    for (const name of names) {
      const regRes = await registerRoute(
        new Request("http://localhost:3000/api/participants/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        })
      );
      expect(regRes.status).toBe(201);
    }

    // Unknown participant returns 404 PARTICIPANT_NOT_FOUND with zero registered names leaked
    const strangerRes = await assignmentRoute(makeAssignmentRequest("Stranger"));
    const strangerText = await strangerRes.text();
    const strangerBody = JSON.parse(strangerText);
    expect(strangerRes.status).toBe(404);
    expect(strangerBody.error.code).toBe("PARTICIPANT_NOT_FOUND");
    for (const name of names) {
      expect(strangerText).not.toContain(name);
    }

    // Fetch DB ground-truth map to verify every participant gets exact 1-to-1 match
    const dbAssignments = await prisma.assignment.findMany({
      where: { gameId: game.gameId },
      include: {
        santaParticipant: { select: { displayName: true } },
        childParticipant: { select: { displayName: true } },
      },
    });
    const expectedChildBySanta = new Map<string, string>(
      dbAssignments.map((row) => [
        row.santaParticipant.displayName,
        row.childParticipant.displayName,
      ])
    );

    for (const requesterName of names) {
      // Send URI-encoded header (also test case/whitespace insensitivity for Godwin)
      const headerValue =
        requesterName === "Godwin"
          ? encodeParticipantIdentityHeader("  GODWIN  ")
          : encodeParticipantIdentityHeader(requesterName);

      const res = await assignmentRoute(makeAssignmentRequest(headerValue));
      const rawJson = await res.text();
      const body = JSON.parse(rawJson);

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(true);

      const expectedChild = expectedChildBySanta.get(requesterName)!;
      expect(body.data).toEqual({
        gameId: game.gameId,
        participantName: requesterName,
        christmasChildName: expectedChild,
        assignmentStatus: "ASSIGNED",
        contributionStatus: "NOT_STARTED",
        canEditContribution: true,
      });
      expect(body.data.christmasChildName).not.toBe(requesterName);

      // Strict isolation audit: NO other participant names (outside {requester, assignedChild})
      // may appear anywhere in the HTTP payload!
      for (const otherName of names) {
        if (otherName !== requesterName && otherName !== expectedChild) {
          expect(rawJson).not.toContain(otherName);
        }
      }
    }

    // Once server UTC clock reaches revealAt (REVEAL_AVAILABLE), canEditContribution flips to false
    const atReveal = await getPrivateParticipantAssignment("Godwin", {
      prisma,
      clock: createFixedClock("2026-12-25T13:00:00.000Z"),
    });
    expect(atReveal.canEditContribution).toBe(false);
  });
});
