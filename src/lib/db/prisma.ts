import { PrismaClient } from "@prisma/client";
import { requireDatabaseEnv } from "@/lib/config/env";

const globalForPrisma = globalThis as unknown as {
  christmasWonderlandPrisma?: PrismaClient;
  christmasWonderlandPrismaUrl?: string;
};

export function createPrismaClientForUrl(databaseUrl: string): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export function getPrismaClient(): PrismaClient {
  const { databaseUrl } = requireDatabaseEnv();

  if (
    globalForPrisma.christmasWonderlandPrisma &&
    globalForPrisma.christmasWonderlandPrismaUrl === databaseUrl
  ) {
    return globalForPrisma.christmasWonderlandPrisma;
  }

  const client = createPrismaClientForUrl(databaseUrl);

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.christmasWonderlandPrisma = client;
    globalForPrisma.christmasWonderlandPrismaUrl = databaseUrl;
  }

  return client;
}

export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.christmasWonderlandPrisma) {
    await globalForPrisma.christmasWonderlandPrisma.$disconnect();
    globalForPrisma.christmasWonderlandPrisma = undefined;
    globalForPrisma.christmasWonderlandPrismaUrl = undefined;
  }
}
