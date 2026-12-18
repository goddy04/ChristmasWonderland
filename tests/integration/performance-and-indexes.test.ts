// @vitest-environment node
import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { getSharedOrnamentGeometry } from "@/components/tree/TreeOrnament3D";
import { createPrismaClientForUrl } from "@/lib/db/prisma";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error("Safety abort: TEST_DATABASE_URL must point to a dedicated test database.");
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);

describe("Phase 12 — GPU Geometry Sharing & PostgreSQL Index Verification (F12.1 & F12.2)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("reuses identical cached GPU BufferGeometry instances for repeated ornament shapes", () => {
    const sphereA = getSharedOrnamentGeometry("sphere");
    const sphereB = getSharedOrnamentGeometry("sphere");
    const teardropA = getSharedOrnamentGeometry("teardrop");
    const teardropB = getSharedOrnamentGeometry("teardrop");

    expect(sphereA).toBe(sphereB);
    expect(teardropA).toBe(teardropB);
    expect(sphereA).not.toBe(teardropA);
  });

  it("verifies all critical PostgreSQL lookup and uniqueness indexes exist in live schema", async () => {
    const rows = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
    `;
    const indexNames = new Set(rows.map((r) => r.indexname));

    const expectedIndexes = [
      "uq_games_single_active",
      "idx_participants_game_id",
      "uq_participants_game_normalized_name",
      "idx_assignments_game_id",
      "uq_assignments_game_santa",
      "uq_assignments_game_child",
      "idx_ornament_designs_active_order",
      "idx_contributions_game_submitted",
      "uq_contributions_game_slot",
      "uq_admin_sessions_token_hash",
    ];

    for (const expected of expectedIndexes) {
      expect(indexNames.has(expected), `Missing PostgreSQL index: ${expected}`).toBe(true);
    }
  });
});
