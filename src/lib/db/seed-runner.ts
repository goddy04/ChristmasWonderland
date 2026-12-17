import { GameStatus, Prisma, type PrismaClient } from "@prisma/client";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";
import { isArgon2idHash } from "@/lib/security/password";

export interface SeedDatabaseOptions {
  readonly adminUsername?: string;
  readonly adminPasswordHash?: string;
  readonly defaultAdminTimezone?: string;
}

export interface SeedDatabaseSummary {
  readonly ornamentDesignsUpserted: number;
  readonly activeGameId: string;
  readonly activeGameCreated: boolean;
  readonly adminSeeded: boolean;
  readonly adminUsername?: string;
}

export async function seedDatabase(
  prisma: PrismaClient,
  options: SeedDatabaseOptions = {}
): Promise<SeedDatabaseSummary> {
  // 1. Idempotently upsert all 8 luxury ornament designs
  for (const design of LUXURY_ORNAMENT_CATALOG) {
    await prisma.ornamentDesign.upsert({
      where: { id: design.id },
      create: {
        id: design.id,
        name: design.name,
        assetPath: design.assetPath,
        thumbnailPath: design.thumbnailPath,
        description: design.description,
        materialConfig: design.materialConfig as unknown as Prisma.InputJsonValue,
        active: design.active,
        sortOrder: design.sortOrder,
      },
      update: {
        name: design.name,
        assetPath: design.assetPath,
        thumbnailPath: design.thumbnailPath,
        description: design.description,
        materialConfig: design.materialConfig as unknown as Prisma.InputJsonValue,
        active: design.active,
        sortOrder: design.sortOrder,
      },
    });
  }

  // 2. Ensure one active (non-RESET) game exists without modifying an existing active game
  const existingActiveGame = await prisma.game.findFirst({
    where: {
      status: { not: GameStatus.RESET },
    },
    select: { id: true },
  });

  let activeGameId: string;
  let activeGameCreated = false;

  if (existingActiveGame) {
    activeGameId = existingActiveGame.id;
  } else {
    const createdGame = await prisma.game.create({
      data: {
        status: GameStatus.SETUP,
        adminTimezone: options.defaultAdminTimezone ?? "UTC",
      },
      select: { id: true },
    });
    activeGameId = createdGame.id;
    activeGameCreated = true;
  }

  // 3. Provision administrator ONLY from an explicit Argon2id hash (never hardcode passwords)
  const rawHash = options.adminPasswordHash?.trim();
  const normalizedUsername = (options.adminUsername ?? "admin").trim().toLowerCase();

  let adminSeeded = false;
  if (rawHash) {
    if (!isArgon2idHash(rawHash)) {
      throw new Error("ADMIN_PASSWORD_HASH must be a valid Argon2id PHC hash ($argon2id$v=...).");
    }

    if (normalizedUsername.length < 3 || normalizedUsername.length > 64) {
      throw new Error("ADMIN_USERNAME must be between 3 and 64 characters.");
    }

    await prisma.administrator.upsert({
      where: { username: normalizedUsername },
      create: {
        username: normalizedUsername,
        passwordHash: rawHash,
      },
      update: {
        passwordHash: rawHash,
      },
    });
    adminSeeded = true;
  }

  return {
    ornamentDesignsUpserted: LUXURY_ORNAMENT_CATALOG.length,
    activeGameId,
    activeGameCreated,
    adminSeeded,
    adminUsername: adminSeeded ? normalizedUsername : undefined,
  };
}
