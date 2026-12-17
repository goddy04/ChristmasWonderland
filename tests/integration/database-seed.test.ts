// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GameStatus } from "@prisma/client";
import { createPrismaClientForUrl } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import { hashPassword, verifyPassword } from "@/lib/security/password";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);

async function clearTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
    prisma.ornamentDesign.deleteMany(),
  ]);
}

describe("Phase 2 F2.2 — Idempotent PostgreSQL Seed Verification", () => {
  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await clearTestDatabase();
    await prisma.$disconnect();
  });

  it("seeds 8 luxury ornament designs and initial SETUP game, skipping admin when hash is unset", async () => {
    const summary = await seedDatabase(prisma);

    expect(summary.ornamentDesignsUpserted).toBe(8);
    expect(summary.activeGameCreated).toBe(true);
    expect(summary.adminSeeded).toBe(false);

    const [designsCount, gamesCount, adminsCount] = await Promise.all([
      prisma.ornamentDesign.count(),
      prisma.game.count(),
      prisma.administrator.count(),
    ]);

    expect(designsCount).toBe(8);
    expect(gamesCount).toBe(1);
    expect(adminsCount).toBe(0);
  });

  it("is strictly idempotent across repeated executions and preserves an existing active game untouched", async () => {
    const first = await seedDatabase(prisma);
    const revealAt = new Date("2026-12-25T18:30:00.000Z");

    await prisma.game.update({
      where: { id: first.activeGameId },
      data: {
        status: GameStatus.REGISTRATION_OPEN,
        participantLimit: 5,
        revealAt,
      },
    });

    const second = await seedDatabase(prisma);

    expect(second.ornamentDesignsUpserted).toBe(8);
    expect(second.activeGameCreated).toBe(false);
    expect(second.activeGameId).toBe(first.activeGameId);

    const activeGame = await prisma.game.findUnique({ where: { id: first.activeGameId } });
    expect(activeGame?.status).toBe(GameStatus.REGISTRATION_OPEN);
    expect(activeGame?.participantLimit).toBe(5);
    expect(await prisma.ornamentDesign.count()).toBe(8);
    expect(await prisma.game.count()).toBe(1);
  });

  it("securely upserts administrator from Argon2id hash and rejects invalid non-Argon2id hashes", async () => {
    const devPassword = "TestSantaAdminPassword#2026";
    const passwordHash = await hashPassword(devPassword);

    const first = await seedDatabase(prisma, {
      adminUsername: "  SantaAdmin  ",
      adminPasswordHash: passwordHash,
    });
    expect(first.adminSeeded).toBe(true);
    expect(first.adminUsername).toBe("santaadmin");

    // Re-running seed must remain idempotent
    const second = await seedDatabase(prisma, {
      adminUsername: "santaadmin",
      adminPasswordHash: passwordHash,
    });
    expect(second.adminSeeded).toBe(true);
    expect(await prisma.administrator.count()).toBe(1);

    const storedAdmin = await prisma.administrator.findUnique({
      where: { username: "santaadmin" },
    });
    expect(storedAdmin).not.toBeNull();
    expect(await verifyPassword(storedAdmin!.passwordHash, devPassword)).toBe(true);
    expect(await verifyPassword(storedAdmin!.passwordHash, "WrongPassword#2026")).toBe(false);

    // Invalid plaintext hash must be rejected
    await expect(
      seedDatabase(prisma, {
        adminUsername: "admin",
        adminPasswordHash: "insecure-plaintext-password",
      })
    ).rejects.toThrow(/Argon2id/i);
  });
});
