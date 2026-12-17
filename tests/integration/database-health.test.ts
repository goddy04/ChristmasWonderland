// @vitest-environment node
import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { GET as getHealthRoute } from "@/app/api/health/route";
import { checkDatabaseHealth } from "@/lib/db/health";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";

const targetDatabaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("PostgreSQL Connectivity & GET /api/health Integration", () => {
  afterAll(async () => {
    await disconnectPrisma();
  });

  it("connects to real PostgreSQL and returns HTTP 200 healthy from GET /api/health", async () => {
    if (!targetDatabaseUrl) {
      throw new Error(
        "Live PostgreSQL integration test requires DATABASE_URL or TEST_DATABASE_URL in .env"
      );
    }

    const client = createPrismaClientForUrl(targetDatabaseUrl);
    try {
      const result = await checkDatabaseHealth({ client, timeoutMs: 8000 });
      expect(result.status).toBe("healthy");
      expect(result.database).toBe("connected");
      expect(result.serverTime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    } finally {
      await client.$disconnect();
    }

    const originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = targetDatabaseUrl;
    try {
      const response = await getHealthRoute();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(true);
      expect(body.data.status).toBe("healthy");
      expect(body.data.database).toBe("connected");
      expect(body.data.serverTime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
      await disconnectPrisma();
    }
  });

  it("returns sanitized HTTP 503 DATABASE_UNAVAILABLE when DATABASE_URL is unreachable", async () => {
    const unreachableUrl =
      "postgresql://fakeuser:SuperSecretDbPass@127.0.0.1:1/nonexistent_db?connect_timeout=1";
    const originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = unreachableUrl;

    try {
      await disconnectPrisma();
      const response = await getHealthRoute();
      const body = await response.json();

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body).toEqual({
        ok: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Service is temporarily unavailable.",
        },
      });
      expect(JSON.stringify(body)).not.toContain("SuperSecretDbPass");
      expect(JSON.stringify(body)).not.toContain("127.0.0.1");
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
      await disconnectPrisma();
    }
  });
});
