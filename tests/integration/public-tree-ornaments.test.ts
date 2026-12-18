// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as getTreeOrnamentsRoute } from "@/app/api/tree/ornaments/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { configureActiveGame } from "@/services/admin/game-config-service";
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

const REVEAL_ISO = "2030-12-25T18:30:00.000Z";
const AFTER_REVEAL = new Date("2030-12-25T18:35:00.000Z");

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

describe("Public tree ornaments API, privacy guarantees, and game progression (F5.4)", () => {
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

  it("excludes drafts, exposes only submitted ornaments with recipient names, leaks zero messages/aliases/santas, and transitions to READY_FOR_REVEAL", async () => {
    await seedDatabase(prisma);
    const names = ["Godwin", "Clara", "Mateo"];
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: REVEAL_ISO,
        adminTimezone: "UTC",
      },
      { prisma }
    );
    for (const name of names) {
      await registerParticipant({ name }, { prisma });
    }

    // Godwin saves a draft ONLY (must NOT appear on tree)
    await createContribution(
      {
        participantName: "Godwin",
        messageContent: "PRIVATE_DRAFT_SECRET_111",
        alias: "SECRET_ALIAS_GODWIN",
        submit: false,
      },
      { prisma }
    );

    const draftOnlyRes = await getTreeOrnamentsRoute();
    expect(draftOnlyRes.status).toBe(200);
    expect(draftOnlyRes.headers.get("cache-control")).toBe("no-store");
    const draftOnlyText = await draftOnlyRes.text();
    const draftOnlyBody = JSON.parse(draftOnlyText);
    expect(draftOnlyBody.data.ornaments).toHaveLength(0);
    expect(draftOnlyBody.data.effectiveStatus).toBe("ASSIGNMENTS_GENERATED");
    expect(draftOnlyText).not.toContain("PRIVATE_DRAFT_SECRET_111");
    expect(draftOnlyText).not.toContain("SECRET_ALIAS_GODWIN");

    // Clara submits -> tree shows 1 ornament, game moves to CONTRIBUTIONS_IN_PROGRESS
    await createContribution(
      {
        participantName: "Clara",
        messageContent: "PRIVATE_CLARA_LETTER_222",
        alias: "SECRET_ALIAS_CLARA",
        ornamentDesignId: "emerald-velvet-sphere",
        submit: true,
      },
      { prisma }
    );

    const oneSubmittedRes = await getTreeOrnamentsRoute();
    const oneSubmittedText = await oneSubmittedRes.text();
    const oneSubmittedBody = JSON.parse(oneSubmittedText);
    expect(oneSubmittedBody.data.effectiveStatus).toBe("CONTRIBUTIONS_IN_PROGRESS");
    expect(oneSubmittedBody.data.isRevealAvailable).toBe(false);
    expect(oneSubmittedBody.data.ornaments).toHaveLength(1);
    expect(oneSubmittedBody.data.ornaments[0]).toMatchObject({
      ornamentDesignId: "emerald-velvet-sphere",
      treeSlotIndex: 0,
      completionState: "PLACED",
    });
    expect(oneSubmittedBody.data.ornaments[0].recipientName).not.toBe("Clara");
    // Strict field absence checks
    expect(oneSubmittedBody.data.ornaments[0].messageContent).toBeUndefined();
    expect(oneSubmittedBody.data.ornaments[0].alias).toBeUndefined();
    expect(oneSubmittedBody.data.ornaments[0].santaParticipantId).toBeUndefined();
    expect(oneSubmittedBody.data.ornaments[0].assignmentId).toBeUndefined();
    expect(oneSubmittedText).not.toContain("PRIVATE_CLARA_LETTER_222");
    expect(oneSubmittedText).not.toContain("SECRET_ALIAS_CLARA");

    // Mateo submits and Godwin upgrades draft to submitted -> game moves to READY_FOR_REVEAL
    await createContribution(
      {
        participantName: "Mateo",
        messageContent: "PRIVATE_MATEO_LETTER_333",
        alias: "SECRET_ALIAS_MATEO",
        ornamentDesignId: "frost-crystal-teardrop",
        submit: true,
      },
      { prisma }
    );
    const godwinRecord = await prisma.participant.findFirstOrThrow({
      where: { displayName: "Godwin" },
      include: { assignmentAsSanta: { include: { contribution: true } } },
    });
    expect(godwinRecord.assignmentAsSanta?.contribution?.submittedAt).toBeNull();

    // Update Godwin's draft to submitted via service
    const { updateContribution } = await import("@/services/contributions/contribution-service");
    const finalSubmit = await updateContribution(
      {
        participantName: "Godwin",
        ornamentDesignId: "crimson-gold-bauble",
        submit: true,
      },
      { prisma }
    );
    expect(finalSubmit.gameStatus).toBe("READY_FOR_REVEAL");

    const allPlaced = await getPublicTreeOrnaments({ prisma });
    expect(allPlaced.effectiveStatus).toBe("READY_FOR_REVEAL");
    expect(allPlaced.isRevealAvailable).toBe(false);
    expect(allPlaced.ornaments).toHaveLength(3);
    expect(allPlaced.ornaments.map((o) => o.treeSlotIndex)).toEqual([0, 1, 2]);
    expect(new Set(allPlaced.ornaments.map((o) => o.recipientName))).toEqual(new Set(names));

    // After revealAt, isRevealAvailable becomes true yet messages/aliases STILL never appear here!
    const postReveal = await getPublicTreeOrnaments({
      prisma,
      clock: createFixedClock(AFTER_REVEAL),
    });
    const postRevealJson = JSON.stringify(postReveal);
    expect(postReveal.effectiveStatus).toBe("REVEAL_AVAILABLE");
    expect(postReveal.isRevealAvailable).toBe(true);
    expect(postRevealJson).not.toContain("PRIVATE_DRAFT_SECRET_111");
    expect(postRevealJson).not.toContain("PRIVATE_CLARA_LETTER_222");
    expect(postRevealJson).not.toContain("PRIVATE_MATEO_LETTER_333");
    expect(postRevealJson).not.toContain("SECRET_ALIAS_");
  });
});
