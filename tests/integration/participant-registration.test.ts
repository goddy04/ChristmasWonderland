// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as publicStatusRoute } from "@/app/api/game/status/route";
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

describe("Phase 4 F4.1 — Participant Name Registration API & PostgreSQL Persistence", () => {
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

  it("rejects registration with 409 GAME_NOT_CONFIGURED while game is still in SETUP", async () => {
    const res = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Clara" }),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("GAME_NOT_CONFIGURED");
  });

  it("registers valid participants in PostgreSQL, updates GET /api/game/status count without leaking names, and rejects invalid names", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    await configureActiveGame(
      {
        participantLimit: 4,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "Asia/Kolkata",
      },
      { prisma, clock }
    );

    // Invalid names rejected 400 VALIDATION_ERROR
    for (const badName of ["", "A", "   ", "<script>x</script>", "---"]) {
      const badRes = await registerRoute(
        new Request("http://localhost:3000/api/participants/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: badName }),
        })
      );
      const badBody = await badRes.json();
      expect(badRes.status).toBe(400);
      expect(badBody.error.code).toBe("VALIDATION_ERROR");
    }

    // Register first participant with extra spaces -> sanitized displayName saved
    const reg1 = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "  Godwin   J.  " }),
      })
    );
    const body1 = await reg1.json();

    expect(reg1.status).toBe(201);
    expect(reg1.headers.get("cache-control")).toBe("no-store");
    expect(body1.ok).toBe(true);
    expect(body1.data.participant.displayName).toBe("Godwin J.");
    expect(body1.data.registrationStatus).toBe("REGISTERED");
    expect(body1.data.participantCount).toBe(1);
    expect(body1.data.participantLimit).toBe(4);

    // Register second participant
    const reg2 = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Clara" }),
      })
    );
    const body2 = await reg2.json();

    expect(reg2.status).toBe(201);
    expect(body2.data.participantCount).toBe(2);

    // Verify PostgreSQL persistence directly
    const dbRows = await prisma.participant.findMany({ orderBy: { createdAt: "asc" } });
    expect(dbRows).toHaveLength(2);
    expect(dbRows[0]?.displayName).toBe("Godwin J.");
    expect(dbRows[0]?.normalizedName).toBe("godwin j.");
    expect(dbRows[1]?.displayName).toBe("Clara");

    // Verify public GET /api/game/status reflects count 2 without leaking participant names
    const statusRes = await publicStatusRoute();
    const statusText = await statusRes.text();
    const statusBody = JSON.parse(statusText);

    expect(statusRes.status).toBe(200);
    expect(statusBody.data.participantCount).toBe(2);
    expect(statusBody.data.participantLimit).toBe(4);
    expect(statusText).not.toContain("Godwin");
    expect(statusText).not.toContain("Clara");
  });

  it("rejects duplicate normalized names (409 DUPLICATE_PARTICIPANT_NAME) and prevents exceeding participantLimit (409 REGISTRATION_CLOSED)", async () => {
    const clock = createFixedClock("2026-12-20T12:00:00.000Z");
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2026-12-25T13:00:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma, clock }
    );

    const r1 = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Godwin" }),
      })
    );
    expect(r1.status).toBe(201);

    // Duplicate case-insensitive / padded name rejected 409
    const dup = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "  godwin  " }),
      })
    );
    const dupBody = await dup.json();
    expect(dup.status).toBe(409);
    expect(dupBody.error.code).toBe("DUPLICATE_PARTICIPANT_NAME");

    // Fill remaining 2 slots cleanly
    for (const name of ["Clara", "David"]) {
      const okRes = await registerRoute(
        new Request("http://localhost:3000/api/participants/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        })
      );
      expect(okRes.status).toBe(201);
    }

    // 4th participant exceeds configured limit 3 -> rejected 409 REGISTRATION_CLOSED
    const extraRes = await registerRoute(
      new Request("http://localhost:3000/api/participants/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Emma" }),
      })
    );
    const extraBody = await extraRes.json();
    expect(extraRes.status).toBe(409);
    expect(extraBody.error.code).toBe("REGISTRATION_CLOSED");

    const finalCount = await prisma.participant.count();
    expect(finalCount).toBe(3);
  });
});
