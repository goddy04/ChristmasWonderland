import { describe, expect, it } from "vitest";
import { buildOrnamentGeometry } from "@/components/tree/TreeOrnament3D";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";

describe("3D PBR Ornament geometry builder (F6.2)", () => {
  it("builds valid Three.js BufferGeometries with non-empty vertices for all 8 luxury catalog designs", () => {
    for (const design of LUXURY_ORNAMENT_CATALOG) {
      const geometry = buildOrnamentGeometry(design.materialConfig.shape);
      const posAttr = geometry.getAttribute("position");
      expect(posAttr).toBeDefined();
      expect(posAttr.count).toBeGreaterThan(20);
      geometry.dispose();
    }
  });
});
