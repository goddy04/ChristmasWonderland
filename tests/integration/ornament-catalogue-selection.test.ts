// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as getOrnamentDesignsRoute } from "@/app/api/ornaments/designs/route";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { createContribution } from "@/services/contributions/contribution-service";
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
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

describe("Ornament catalogue API and concurrent slot allocation (F5.3)", () => {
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

  it("returns all 8 active luxury ornament designs sorted by sortOrder and rejects unknown designs", async () => {
    await seedDatabase(prisma);

    const res = await getOrnamentDesignsRoute();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.designs).toHaveLength(8);
    expect(body.data.designs.map((d: { sortOrder: number }) => d.sortOrder)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(body.data.designs[0].id).toBe("crimson-gold-bauble");
    expect(body.data.designs[0].materialConfig.shape).toBe("sphere");

    // Configure & register 3 participants
    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2030-12-25T18:30:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma }
    );
    await registerParticipant({ name: "Godwin" }, { prisma });
    await registerParticipant({ name: "Clara" }, { prisma });
    await registerParticipant({ name: "Mateo" }, { prisma });

    // Unknown design ID -> 404 ORNAMENT_DESIGN_NOT_FOUND
    await expect(
      createContribution(
        {
          participantName: "Godwin",
          messageContent: "Warm wishes",
          alias: "Frosty",
          ornamentDesignId: "non-existent-ornament",
          submit: true,
        },
        { prisma }
      )
    ).rejects.toMatchObject({ statusCode: 404, code: "ORNAMENT_DESIGN_NOT_FOUND" });
  });

  it("allows multiple participants to select the same ornament design concurrently with unique treeSlotIndex values", async () => {
    await seedDatabase(prisma);
    const names = ["Godwin", "Clara", "Mateo", "Priya", "Elena"];
    await configureActiveGame(
      {
        participantLimit: names.length,
        revealAt: "2030-12-25T18:30:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma }
    );
    for (const name of names) {
      await registerParticipant({ name }, { prisma });
    }

    // All 5 submit simultaneously choosing the exact same luxury design!
    const results = await Promise.all(
      names.map((name) =>
        createContribution(
          {
            participantName: name,
            messageContent: `Holiday magic from ${name}`,
            alias: `Santa-${name}`,
            ornamentDesignId: "crimson-gold-bauble",
            submit: true,
          },
          { prisma }
        )
      )
    );

    const slots = results
      .map((r) => r.contribution.treeSlotIndex)
      .sort((a, b) => (a ?? -1) - (b ?? -1));
    expect(slots).toEqual([0, 1, 2, 3, 4]);
    expect(results.every((r) => r.contribution.ornamentDesignId === "crimson-gold-bauble")).toBe(
      true
    );
  });
});
