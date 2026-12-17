import { describe, expect, it } from "vitest";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";

describe("Luxury ornament catalogue definition (src/lib/ornaments/catalog.ts)", () => {
  it("defines 8 distinct luxury ornament designs with unique slugs, ordering, and valid PBR ranges", () => {
    expect(LUXURY_ORNAMENT_CATALOG).toHaveLength(8);

    const ids = new Set(LUXURY_ORNAMENT_CATALOG.map((d) => d.id));
    const orders = LUXURY_ORNAMENT_CATALOG.map((d) => d.sortOrder);

    expect(ids.size).toBe(8);
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    for (const design of LUXURY_ORNAMENT_CATALOG) {
      expect(design.id).toMatch(/^[a-z0-9-]+$/);
      expect(design.name.trim().length).toBeGreaterThan(5);
      expect(design.description.trim().length).toBeGreaterThan(15);
      expect(design.materialConfig.color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(design.materialConfig.accent).toMatch(/^#[0-9A-F]{6}$/i);
      expect(design.materialConfig.roughness).toBeGreaterThanOrEqual(0);
      expect(design.materialConfig.roughness).toBeLessThanOrEqual(1);
      expect(design.materialConfig.metalness).toBeGreaterThanOrEqual(0);
      expect(design.materialConfig.metalness).toBeLessThanOrEqual(1);
      expect(design.materialConfig.clearcoat).toBeGreaterThanOrEqual(0);
      expect(design.materialConfig.clearcoat).toBeLessThanOrEqual(1);
      expect(design.materialConfig.transmission).toBeGreaterThanOrEqual(0);
      expect(design.materialConfig.transmission).toBeLessThanOrEqual(1);
    }
  });
});
