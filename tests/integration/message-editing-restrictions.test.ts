// @vitest-environment node
import "dotenv/config";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  PATCH as patchContributionRoute,
  POST as createContributionRoute,
} from "@/app/api/contributions/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { configureActiveGame } from "@/services/admin/game-config-service";
import {
  createContribution,
  getMyContribution,
  updateContribution,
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

const REVEAL_ISO = "2030-12-25T18:30:00.000Z";
const BEFORE_REVEAL = new Date("2030-12-25T18:29:59.000Z");
const AT_REVEAL = new Date("2030-12-25T18:30:00.000Z");

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

async function setupThreePlayerGame() {
  await seedDatabase(prisma);
  await configureActiveGame(
    {
      participantLimit: 3,
      revealAt: REVEAL_ISO,
      adminTimezone: "UTC",
    },
    { prisma }
  );
  await registerParticipant({ name: "Godwin" }, { prisma });
  await registerParticipant({ name: "Clara" }, { prisma });
  await registerParticipant({ name: "Mateo" }, { prisma });
}

describe("Message editing restrictions and pre-reveal lock (F5.2)", () => {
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

  it("allows editing own draft and submitted ornament pre-reveal, preserves treeSlotIndex, and blocks unsubmitting or cross-editing", async () => {
    await setupThreePlayerGame();

    // PATCH before creating any contribution -> 404 CONTRIBUTION_NOT_FOUND
    const missingPatch = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          messageContent: "Update before create",
        }),
      })
    );
    expect(missingPatch.status).toBe(404);
    expect((await missingPatch.json()).error.code).toBe("CONTRIBUTION_NOT_FOUND");

    // Create draft for Godwin & Clara
    await createContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          messageContent: "Initial Godwin draft",
          alias: "Draft Santa",
          submit: false,
        }),
      })
    );
    await createContribution(
      {
        participantName: "Clara",
        messageContent: "Clara original untouched message",
        alias: "Clara Alias",
        submit: false,
      },
      { prisma }
    );

    // Edit Godwin's draft via PATCH -> 200 OK
    const editDraftRes = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          messageContent: "Polished Godwin letter!",
          alias: "Starlight Elf",
        }),
      })
    );
    expect(editDraftRes.status).toBe(200);
    expect(editDraftRes.headers.get("cache-control")).toBe("no-store");
    const editDraftBody = await editDraftRes.json();
    expect(editDraftBody.data.contribution.messageContent).toBe("Polished Godwin letter!");
    expect(editDraftBody.data.contribution.alias).toBe("Starlight Elf");
    expect(editDraftBody.data.contribution.submittedAt).toBeNull();

    // Submit Godwin's draft with an ornament via PATCH
    const submitRes = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          ornamentDesignId: "crimson-gold-bauble",
          submit: true,
        }),
      })
    );
    expect(submitRes.status).toBe(200);
    const submitBody = await submitRes.json();
    const assignedSlot = submitBody.data.contribution.treeSlotIndex as number;
    const initialSubmittedAt = submitBody.data.contribution.submittedAt as string;
    expect(assignedSlot).toBe(0);
    expect(initialSubmittedAt).toBeTruthy();
    expect(submitBody.data.gameStatus).toBe("CONTRIBUTIONS_IN_PROGRESS");

    // Edit submitted letter & swap ornament design pre-reveal -> preserves treeSlotIndex & submittedAt
    const swapRes = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          messageContent: "Final heartfelt pre-reveal message!",
          ornamentDesignId: "golden-filigree-orb",
        }),
      })
    );
    expect(swapRes.status).toBe(200);
    const swapBody = await swapRes.json();
    expect(swapBody.data.contribution.ornamentDesignId).toBe("golden-filigree-orb");
    expect(swapBody.data.contribution.treeSlotIndex).toBe(assignedSlot);
    expect(swapBody.data.contribution.submittedAt).toBe(initialSubmittedAt);

    // Reverting submitted contribution back to draft or nulling ornament design must be rejected (400)
    const unsubmitRes = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          submit: false,
        }),
      })
    );
    expect(unsubmitRes.status).toBe(400);

    const clearOrnamentRes = await patchContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          ornamentDesignId: null,
        }),
      })
    );
    expect(clearOrnamentRes.status).toBe(400);

    // Verify Clara's contribution was NEVER affected
    const claraMine = await getMyContribution("Clara", { prisma });
    expect(claraMine.contribution?.messageContent).toBe("Clara original untouched message");
  });

  it("enforces exact server-UTC revealAt edit lock boundary (succeeds at T-1s, rejects at T=0)", async () => {
    await setupThreePlayerGame();
    const beforeClock = createFixedClock(BEFORE_REVEAL);
    const atRevealClock = createFixedClock(AT_REVEAL);

    await createContribution(
      {
        participantName: "Godwin",
        messageContent: "Before reveal",
        alias: "Clock Elf",
        ornamentDesignId: "crimson-gold-bauble",
        submit: true,
      },
      { prisma, clock: beforeClock }
    );

    // 1 second before revealAt -> edit succeeds
    const allowed = await updateContribution(
      {
        participantName: "Godwin",
        messageContent: "Updated 1 second before reveal!",
      },
      { prisma, clock: beforeClock }
    );
    expect(allowed.contribution.messageContent).toBe("Updated 1 second before reveal!");

    // Exactly at revealAt -> 409 REVEAL_ALREADY_STARTED
    await expect(
      updateContribution(
        {
          participantName: "Godwin",
          messageContent: "Attempted edit after reveal!",
        },
        { prisma, clock: atRevealClock }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: "REVEAL_ALREADY_STARTED" });

    // Stored message remains untouched
    const reloaded = await getMyContribution("Godwin", { prisma, clock: atRevealClock });
    expect(reloaded.contribution?.messageContent).toBe("Updated 1 second before reveal!");
    expect(reloaded.canEdit).toBe(false);
  });
});
