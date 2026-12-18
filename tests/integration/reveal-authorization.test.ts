// @vitest-environment node
import "dotenv/config";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as openOrnamentRoute } from "@/app/api/ornaments/[id]/open/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { createContribution } from "@/services/contributions/contribution-service";
import { openPersonalOrnament } from "@/services/ornaments/reveal-service";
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
const ONE_SECOND_BEFORE = new Date("2030-12-25T18:29:59.000Z");
const AT_REVEAL = new Date("2030-12-25T18:30:00.000Z");
const AFTER_REVEAL = new Date("2030-12-25T18:35:00.000Z");

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

describe("Server-side reveal timing gate and strict recipient authorization (F8.1)", () => {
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

  it("enforces UUID validation, missing identity, pre-reveal server UTC lock, recipient-only access, repeat opens, and zero Santa name leaks", async () => {
    await seedDatabase(prisma);
    const names = ["Godwin", "Clara", "Mateo", "Priya"];
    await configureActiveGame(
      {
        participantLimit: names.length,
        revealAt: REVEAL_ISO,
        adminTimezone: "UTC",
      },
      { prisma }
    );
    for (const name of names) {
      await registerParticipant({ name }, { prisma });
    }

    // Each participant hangs an ornament with a unique secret note
    const santaByRecipient = new Map<string, string>();
    const secretByRecipient = new Map<string, { message: string; alias: string }>();

    for (const santa of names) {
      const created = await createContribution(
        {
          participantName: santa,
          messageContent: `Warm secret wishes from Santa ${santa}`,
          alias: `Festive-${santa}-Alias`,
          ornamentDesignId: "crimson-gold-bauble",
          submit: true,
        },
        { prisma }
      );
      santaByRecipient.set(created.contribution.recipientName, santa);
      secretByRecipient.set(created.contribution.recipientName, {
        message: created.contribution.messageContent,
        alias: created.contribution.alias,
      });
    }

    const tree = await getPublicTreeOrnaments({ prisma });
    expect(tree.ornaments).toHaveLength(names.length);

    // 1. Missing X-Participant-Name header -> 400 MISSING_PARTICIPANT_IDENTITY
    const missingHeaderRes = await openOrnamentRoute(
      new NextRequest(`http://localhost:3000/api/ornaments/${tree.ornaments[0]!.id}/open`, {
        method: "GET",
      }),
      { params: Promise.resolve({ id: tree.ornaments[0]!.id }) }
    );
    expect(missingHeaderRes.status).toBe(400);
    expect((await missingHeaderRes.json()).error.code).toBe("MISSING_PARTICIPANT_IDENTITY");

    // 2. Invalid ornament UUID -> 400 INVALID_ORNAMENT_ID
    const invalidIdRes = await openOrnamentRoute(
      new NextRequest("http://localhost:3000/api/ornaments/not-a-uuid/open", {
        method: "GET",
        headers: {
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader("Godwin"),
        },
      }),
      { params: Promise.resolve({ id: "not-a-uuid" }) }
    );
    expect(invalidIdRes.status).toBe(400);
    expect((await invalidIdRes.json()).error.code).toBe("INVALID_ORNAMENT_ID");

    // 3. Even 1 second before revealAt, EVERY recipient is blocked with 403 REVEAL_NOT_AVAILABLE
    const beforeClock = createFixedClock(ONE_SECOND_BEFORE);
    for (const ornament of tree.ornaments) {
      await expect(
        openPersonalOrnament(ornament.id, ornament.recipientName, { prisma, clock: beforeClock })
      ).rejects.toMatchObject({ statusCode: 403, code: "REVEAL_NOT_AVAILABLE" });
    }

    // 4. At exact revealAt, ONLY the intended recipient can open their own ornament (repeatably)
    const atRevealClock = createFixedClock(AT_REVEAL);
    const afterRevealClock = createFixedClock(AFTER_REVEAL);

    for (const ornament of tree.ornaments) {
      const expected = secretByRecipient.get(ornament.recipientName)!;
      const realSantaName = santaByRecipient.get(ornament.recipientName)!;

      // Intended recipient opens successfully
      const opened1 = await openPersonalOrnament(ornament.id, ornament.recipientName, {
        prisma,
        clock: atRevealClock,
      });
      expect(opened1.recipientName).toBe(ornament.recipientName);
      expect(opened1.messageContent).toBe(expected.message);
      expect(opened1.alias).toBe(expected.alias);
      expect(opened1.ornamentId).toBe(ornament.id);
      // Confirm response object shape NEVER includes Santa identity fields
      expect("santaParticipantId" in opened1).toBe(false);
      expect("santaName" in opened1).toBe(false);
      expect(realSantaName).not.toBe(ornament.recipientName);

      // Repeat open works cleanly
      const opened2 = await openPersonalOrnament(
        ornament.id,
        ornament.recipientName.toLowerCase(),
        {
          prisma,
          clock: afterRevealClock,
        }
      );
      expect(opened2.messageContent).toBe(expected.message);

      // Every OTHER participant is blocked with uniform 403 ORNAMENT_ACCESS_DENIED
      for (const otherName of names) {
        if (otherName === ornament.recipientName) {
          continue;
        }
        await expect(
          openPersonalOrnament(ornament.id, otherName, { prisma, clock: afterRevealClock })
        ).rejects.toMatchObject({ statusCode: 403, code: "ORNAMENT_ACCESS_DENIED" });
      }
    }

    // 5. Unknown UUID and unknown participant both get uniform 403 ORNAMENT_ACCESS_DENIED
    await expect(
      openPersonalOrnament("11111111-1111-4111-8111-111111111111", "Godwin", {
        prisma,
        clock: afterRevealClock,
      })
    ).rejects.toMatchObject({ statusCode: 403, code: "ORNAMENT_ACCESS_DENIED" });

    await expect(
      openPersonalOrnament(tree.ornaments[0]!.id, "Unregistered Intruder", {
        prisma,
        clock: afterRevealClock,
      })
    ).rejects.toMatchObject({ statusCode: 403, code: "ORNAMENT_ACCESS_DENIED" });
  });
});
