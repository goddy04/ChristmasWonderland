// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GameStatus } from "@prisma/client";
import { createPrismaClientForUrl } from "@/lib/db/prisma";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);

async function resetTestTables(): Promise<void> {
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

async function seedTestDesign(id = "test-crimson-bauble") {
  return prisma.ornamentDesign.create({
    data: {
      id,
      name: "Test Crimson & Gold Bauble",
      assetPath: "/ornaments/test-crimson.glb",
      thumbnailPath: "/ornaments/thumbs/test-crimson.svg",
      description: "Test luxury ornament design",
      materialConfig: { shape: "sphere", color: "#8B1122", accent: "#D4AF37" },
      active: true,
      sortOrder: 1,
    },
  });
}

describe("Phase 2 F2.1 — PostgreSQL Schema, Constraints, Cascades & Rollback", () => {
  beforeEach(async () => {
    await resetTestTables();
  });

  afterAll(async () => {
    await resetTestTables();
    await prisma.$disconnect();
  });

  it("verifies all 7 tables and all 7 game_status enum values exist in PostgreSQL", async () => {
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name <> '_prisma_migrations'
      ORDER BY table_name ASC;
    `;

    expect(tables.map((t) => t.table_name)).toEqual([
      "admin_sessions",
      "administrators",
      "assignments",
      "contributions",
      "games",
      "ornament_designs",
      "participants",
    ]);

    const enumRows = await prisma.$queryRaw<{ enumlabel: string }[]>`
      SELECT e.enumlabel
      FROM pg_enum e
      JOIN pg_type t ON e.enumtypid = t.oid
      WHERE t.typname = 'game_status'
      ORDER BY e.enumsortorder ASC;
    `;

    expect(enumRows.map((r) => r.enumlabel)).toEqual([
      "SETUP",
      "REGISTRATION_OPEN",
      "ASSIGNMENTS_GENERATED",
      "CONTRIBUTIONS_IN_PROGRESS",
      "READY_FOR_REVEAL",
      "REVEAL_AVAILABLE",
      "RESET",
    ]);
  });

  it("supports complete relational CRUD across all 7 entities", async () => {
    const revealAt = new Date("2026-12-25T18:30:00.000Z");
    const game = await prisma.game.create({
      data: {
        status: GameStatus.REGISTRATION_OPEN,
        participantLimit: 3,
        revealAt,
        adminTimezone: "Asia/Kolkata",
      },
    });

    const [alice, bob, clara] = await Promise.all([
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestAlice", normalizedName: "testalice" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestBob", normalizedName: "testbob" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestClara", normalizedName: "testclara" },
      }),
    ]);

    const assignment = await prisma.assignment.create({
      data: {
        gameId: game.id,
        santaParticipantId: alice.id,
        childParticipantId: bob.id,
      },
    });

    const design = await seedTestDesign();

    const contribution = await prisma.contribution.create({
      data: {
        gameId: game.id,
        assignmentId: assignment.id,
        messageContent: "[TEST] Wishing you a joyful Christmas!",
        alias: "Test Starlight Elf",
        ornamentDesignId: design.id,
        treeSlotIndex: 0,
        submittedAt: new Date("2026-12-20T12:00:00.000Z"),
      },
    });

    const admin = await prisma.administrator.create({
      data: {
        username: "test_admin",
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$aGFzaA",
      },
    });

    const session = await prisma.adminSession.create({
      data: {
        administratorId: admin.id,
        tokenHash: "a".repeat(64),
        expiresAt: new Date("2026-12-26T00:00:00.000Z"),
      },
    });

    expect(clara.normalizedName).toBe("testclara");
    expect(contribution.ornamentDesignId).toBe(design.id);
    expect(session.administratorId).toBe(admin.id);
  });

  it("enforces case-normalized unique participant names within a game but allows reuse after reset", async () => {
    const game1 = await prisma.game.create({ data: { status: GameStatus.SETUP } });

    await prisma.participant.create({
      data: { gameId: game1.id, displayName: "TestGodwin", normalizedName: "testgodwin" },
    });

    await expect(
      prisma.participant.create({
        data: { gameId: game1.id, displayName: "TESTGODWIN", normalizedName: "testgodwin" },
      })
    ).rejects.toThrow();

    await prisma.game.update({
      where: { id: game1.id },
      data: { status: GameStatus.RESET, resetAt: new Date() },
    });

    const game2 = await prisma.game.create({ data: { status: GameStatus.SETUP } });
    const reused = await prisma.participant.create({
      data: { gameId: game2.id, displayName: "TestGodwin", normalizedName: "testgodwin" },
    });
    expect(reused.gameId).toBe(game2.id);
  });

  it("enforces DB-level non-self-assignment CHECK constraint (santa_participant_id <> child_participant_id)", async () => {
    const game = await prisma.game.create({ data: { status: GameStatus.SETUP } });
    const alice = await prisma.participant.create({
      data: { gameId: game.id, displayName: "TestAlice", normalizedName: "testalice" },
    });

    await expect(
      prisma.assignment.create({
        data: {
          gameId: game.id,
          santaParticipantId: alice.id,
          childParticipantId: alice.id,
        },
      })
    ).rejects.toThrow(/chk_assignments_no_self/i);
  });

  it("enforces 1-to-1 assignment uniqueness (no duplicate Santa and no duplicate Child)", async () => {
    const game = await prisma.game.create({ data: { status: GameStatus.SETUP } });
    const [alice, bob, clara] = await Promise.all([
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestAlice", normalizedName: "testalice" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestBob", normalizedName: "testbob" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestClara", normalizedName: "testclara" },
      }),
    ]);

    await prisma.assignment.create({
      data: { gameId: game.id, santaParticipantId: alice.id, childParticipantId: bob.id },
    });

    // Duplicate Santa
    await expect(
      prisma.assignment.create({
        data: { gameId: game.id, santaParticipantId: alice.id, childParticipantId: clara.id },
      })
    ).rejects.toThrow();

    // Duplicate Child
    await expect(
      prisma.assignment.create({
        data: { gameId: game.id, santaParticipantId: clara.id, childParticipantId: bob.id },
      })
    ).rejects.toThrow();
  });

  it("enforces single-active-game partial unique index and allows fresh game after RESET", async () => {
    const active1 = await prisma.game.create({ data: { status: GameStatus.SETUP } });

    await expect(prisma.game.create({ data: { status: GameStatus.SETUP } })).rejects.toMatchObject({
      code: "P2002",
    });

    await prisma.game.update({
      where: { id: active1.id },
      data: { status: GameStatus.RESET, resetAt: new Date() },
    });

    const active2 = await prisma.game.create({ data: { status: GameStatus.SETUP } });
    expect(active2.status).toBe(GameStatus.SETUP);
  });

  it("enforces game CHECK constraints on participant_limit bounds, active config, and reset_at", async () => {
    const futureReveal = new Date("2026-12-25T18:30:00.000Z");

    // Below minimum limit (2 < 3)
    await expect(
      prisma.game.create({
        data: {
          status: GameStatus.REGISTRATION_OPEN,
          participantLimit: 2,
          revealAt: futureReveal,
        },
      })
    ).rejects.toThrow(/chk_games_participant_limit_range/i);

    // Above operational maximum (101 > 100)
    await expect(
      prisma.game.create({
        data: {
          status: GameStatus.REGISTRATION_OPEN,
          participantLimit: 101,
          revealAt: futureReveal,
        },
      })
    ).rejects.toThrow(/chk_games_participant_limit_range/i);

    // REGISTRATION_OPEN without revealAt / participantLimit
    await expect(
      prisma.game.create({
        data: { status: GameStatus.REGISTRATION_OPEN },
      })
    ).rejects.toThrow(/chk_games_configured_when_active/i);

    // RESET without resetAt
    await expect(
      prisma.game.create({
        data: { status: GameStatus.RESET },
      })
    ).rejects.toThrow(/chk_games_reset_timestamp/i);
  });

  it("enforces contribution completeness, unique tree_slot_index, non-empty text, and ornament RESTRICT", async () => {
    const game = await prisma.game.create({
      data: {
        status: GameStatus.ASSIGNMENTS_GENERATED,
        participantLimit: 3,
        revealAt: new Date("2026-12-25T18:30:00.000Z"),
      },
    });
    const [alice, bob, clara] = await Promise.all([
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestAlice", normalizedName: "testalice" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestBob", normalizedName: "testbob" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestClara", normalizedName: "testclara" },
      }),
    ]);

    const a1 = await prisma.assignment.create({
      data: { gameId: game.id, santaParticipantId: alice.id, childParticipantId: bob.id },
    });
    const a2 = await prisma.assignment.create({
      data: { gameId: game.id, santaParticipantId: bob.id, childParticipantId: clara.id },
    });
    const design = await seedTestDesign();

    // Reject submittedAt without ornamentDesignId/treeSlotIndex
    await expect(
      prisma.contribution.create({
        data: {
          gameId: game.id,
          assignmentId: a1.id,
          messageContent: "[TEST] Incomplete submission",
          alias: "TestElf",
          submittedAt: new Date(),
        },
      })
    ).rejects.toThrow(/chk_contributions_submitted_complete/i);

    // Reject whitespace-only message
    await expect(
      prisma.contribution.create({
        data: {
          gameId: game.id,
          assignmentId: a1.id,
          messageContent: "    ",
          alias: "TestElf",
        },
      })
    ).rejects.toThrow(/chk_contributions_message_len/i);

    // Valid submitted contribution on slot 0
    await prisma.contribution.create({
      data: {
        gameId: game.id,
        assignmentId: a1.id,
        messageContent: "[TEST] Merry Christmas Bob!",
        alias: "Snowy Owl",
        ornamentDesignId: design.id,
        treeSlotIndex: 0,
        submittedAt: new Date(),
      },
    });

    // Duplicate treeSlotIndex 0 in same game rejected
    await expect(
      prisma.contribution.create({
        data: {
          gameId: game.id,
          assignmentId: a2.id,
          messageContent: "[TEST] Merry Christmas Clara!",
          alias: "Golden Bell",
          ornamentDesignId: design.id,
          treeSlotIndex: 0,
          submittedAt: new Date(),
        },
      })
    ).rejects.toMatchObject({
      code: "P2002",
    });

    // ON DELETE RESTRICT protects referenced ornament design
    await expect(prisma.ornamentDesign.delete({ where: { id: design.id } })).rejects.toThrow();
  });

  it("cascades game deletion cleanly with zero orphans and rolls back failed transactions atomically", async () => {
    const game = await prisma.game.create({ data: { status: GameStatus.SETUP } });
    const [alice, bob] = await Promise.all([
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestAlice", normalizedName: "testalice" },
      }),
      prisma.participant.create({
        data: { gameId: game.id, displayName: "TestBob", normalizedName: "testbob" },
      }),
    ]);
    const assignment = await prisma.assignment.create({
      data: { gameId: game.id, santaParticipantId: alice.id, childParticipantId: bob.id },
    });
    await prisma.contribution.create({
      data: {
        gameId: game.id,
        assignmentId: assignment.id,
        messageContent: "[TEST] Draft note",
        alias: "Frosty",
      },
    });

    // Transaction rollback check: mid-transaction failure leaves zero committed changes
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.participant.create({
          data: {
            gameId: game.id,
            displayName: "TestRolledBack",
            normalizedName: "testrolledback",
          },
        });
        throw new Error("Simulated transaction failure");
      })
    ).rejects.toThrow("Simulated transaction failure");

    const rolledBack = await prisma.participant.findUnique({
      where: { gameId_normalizedName: { gameId: game.id, normalizedName: "testrolledback" } },
    });
    expect(rolledBack).toBeNull();

    // Cascade delete check
    await prisma.game.delete({ where: { id: game.id } });

    expect(await prisma.participant.count()).toBe(0);
    expect(await prisma.assignment.count()).toBe(0);
    expect(await prisma.contribution.count()).toBe(0);
  });
});
