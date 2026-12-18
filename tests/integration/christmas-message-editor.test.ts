// @vitest-environment node
import "dotenv/config";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as getMyContributionRoute } from "@/app/api/contributions/me/route";
import { POST as createContributionRoute } from "@/app/api/contributions/route";
import { GET as getGameStatusRoute } from "@/app/api/game/status/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import { configureActiveGame } from "@/services/admin/game-config-service";
import {
  createContribution,
  getMyContribution,
} from "@/services/contributions/contribution-service";
import { registerParticipant } from "@/services/participants/registration-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
let originalDatabaseUrl: string | undefined;

const FUTURE_REVEAL = "2030-12-25T18:30:00.000Z";
const AFTER_REVEAL = new Date("2030-12-25T18:30:01.000Z");

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

async function setupAssignedGame(names: readonly string[]) {
  await seedDatabase(prisma);
  await configureActiveGame(
    {
      participantLimit: names.length,
      revealAt: FUTURE_REVEAL,
      adminTimezone: "UTC",
    },
    { prisma }
  );

  for (const name of names) {
    await registerParticipant({ name }, { prisma });
  }
}

describe("Christmas message creation and strict outgoing privacy (F5.1)", () => {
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

  it("saves and reloads a participant's own outgoing draft and never leaks incoming gifts or public messages", async () => {
    const names = ["Godwin", "Clara", "Mateo", "Priya"];
    await setupAssignedGame(names);

    const initialReq = new NextRequest("http://localhost:3000/api/contributions/me", {
      method: "GET",
      headers: {
        [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader("Godwin"),
      },
    });
    const initialRes = await getMyContributionRoute(initialReq);
    expect(initialRes.status).toBe(200);
    expect(initialRes.headers.get("cache-control")).toBe("no-store");
    const initialBody = await initialRes.json();
    expect(initialBody.ok).toBe(true);
    expect(initialBody.data.contribution).toBeNull();
    expect(initialBody.data.canEdit).toBe(true);

    const godwinChild = initialBody.data.christmasChildName as string;
    expect(godwinChild).not.toBe("Godwin");

    const secretByAuthor = new Map<string, string>();
    for (const author of names) {
      const secret = `Top secret holiday note written by ${author} #${author.length}`;
      secretByAuthor.set(author, secret);

      const postReq = new NextRequest("http://localhost:3000/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: author,
          messageContent: secret,
          alias: `Alias-${author}`,
          submit: false,
        }),
      });
      const postRes = await createContributionRoute(postReq);
      expect(postRes.status).toBe(201);
      expect(postRes.headers.get("cache-control")).toBe("no-store");
      const postBody = await postRes.json();
      expect(postBody.ok).toBe(true);
      expect(postBody.data.contribution.submittedAt).toBeNull();
      expect(postBody.data.contribution.treeSlotIndex).toBeNull();
      expect(postBody.data.contribution.alias).toBe(`Alias-${author}`);
    }

    // Verify each participant ONLY sees their own outgoing note via GET /api/contributions/me
    for (const viewer of names) {
      const meReq = new NextRequest("http://localhost:3000/api/contributions/me", {
        method: "GET",
        headers: {
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader(viewer),
        },
      });
      const meRes = await getMyContributionRoute(meReq);
      expect(meRes.status).toBe(200);
      const rawJson = await meRes.text();
      const parsed = JSON.parse(rawJson);

      expect(parsed.data.contribution.messageContent).toBe(secretByAuthor.get(viewer));
      for (const [otherAuthor, otherSecret] of secretByAuthor.entries()) {
        if (otherAuthor !== viewer) {
          expect(rawJson).not.toContain(otherSecret);
          expect(rawJson).not.toContain(`Alias-${otherAuthor}`);
        }
      }
    }

    // Duplicate POST must fail with 409 CONTRIBUTION_ALREADY_EXISTS
    const dupReq = new NextRequest("http://localhost:3000/api/contributions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        participantName: "Godwin",
        messageContent: "Trying to create a second contribution",
        alias: "Second Santa",
        submit: false,
      }),
    });
    const dupRes = await createContributionRoute(dupReq);
    expect(dupRes.status).toBe(409);
    const dupBody = await dupRes.json();
    expect(dupBody.error.code).toBe("CONTRIBUTION_ALREADY_EXISTS");

    // Public game status must NOT expose any messages or aliases
    const statusRes = await getGameStatusRoute();
    const statusText = await statusRes.text();
    for (const secret of secretByAuthor.values()) {
      expect(statusText).not.toContain(secret);
    }
  });

  it("blocks contribution creation before assignments are ready and after revealAt", async () => {
    await seedDatabase(prisma);
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: FUTURE_REVEAL,
        adminTimezone: "UTC",
      },
      { prisma }
    );
    await registerParticipant({ name: "Godwin" }, { prisma });

    await expect(
      createContribution(
        {
          participantName: "Godwin",
          messageContent: "Too early!",
          alias: "Early Elf",
          submit: false,
        },
        { prisma }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "ASSIGNMENTS_NOT_READY" });

    await registerParticipant({ name: "Clara" }, { prisma });
    await registerParticipant({ name: "Mateo" }, { prisma });

    const postRevealClock = createFixedClock(AFTER_REVEAL);
    await expect(
      createContribution(
        {
          participantName: "Godwin",
          messageContent: "Too late!",
          alias: "Late Elf",
          submit: false,
        },
        { prisma, clock: postRevealClock }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "REVEAL_ALREADY_STARTED" });

    const mine = await getMyContribution("Godwin", { prisma, clock: postRevealClock });
    expect(mine.canEdit).toBe(false);
    expect(mine.effectiveStatus).toBe("REVEAL_AVAILABLE");
  });
});
