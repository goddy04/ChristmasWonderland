import "dotenv/config";
import { parseServerEnv, requireDatabaseEnv } from "../src/lib/config/env";
import { createPrismaClientForUrl } from "../src/lib/db/prisma";
import { seedDatabase } from "../src/lib/db/seed-runner";
import { logger } from "../src/lib/logging/logger";

async function main(): Promise<void> {
  const env = parseServerEnv();
  const { databaseUrl } = requireDatabaseEnv();
  const prisma = createPrismaClientForUrl(databaseUrl);

  try {
    const summary = await seedDatabase(prisma, {
      adminUsername: env.adminUsername,
      adminPasswordHash: env.adminPasswordHash,
    });

    logger.info("database.seed.completed", {
      ornamentDesignsUpserted: summary.ornamentDesignsUpserted,
      activeGameId: summary.activeGameId,
      activeGameCreated: summary.activeGameCreated,
      adminSeeded: summary.adminSeeded,
      adminUsername: summary.adminUsername ?? null,
    });

    if (!summary.adminSeeded) {
      logger.warn("database.seed.admin_skipped", {
        reason:
          "ADMIN_PASSWORD_HASH is not set. Generate one with `npm run admin:hash-password` and add it to .env before seeding an administrator account.",
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  logger.error("database.seed.failed", { error });
  process.exitCode = 1;
});
