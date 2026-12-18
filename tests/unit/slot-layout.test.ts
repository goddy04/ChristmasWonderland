import { describe, expect, it } from "vitest";
import {
  computeAllTreeSlots,
  computeMinimumSlotDistance,
  computeTreeSlotPosition,
} from "@/lib/tree/slot-layout";

describe("Deterministic 3D Christmas tree branch slot layout (F6.1)", () => {
  it("produces strictly deterministic coordinates and valid bounds across arbitrary participant counts", () => {
    for (const totalSlots of [3, 5, 12, 25, 50, 100]) {
      const slots = computeAllTreeSlots(totalSlots);
      expect(slots).toHaveLength(totalSlots);

      for (let i = 0; i < totalSlots; i += 1) {
        const slot = slots[i]!;
        expect(slot).toEqual(computeTreeSlotPosition(i, totalSlots));
        expect(slot.y).toBeGreaterThanOrEqual(0.8);
        expect(slot.y).toBeLessThanOrEqual(4.4);
        expect(slot.radius).toBeGreaterThan(0.35);
        expect(slot.x2dPercent).toBeGreaterThanOrEqual(10);
        expect(slot.x2dPercent).toBeLessThanOrEqual(90);
        expect(slot.y2dPercent).toBeGreaterThanOrEqual(15);
        expect(slot.y2dPercent).toBeLessThanOrEqual(86);
      }

      // Every pair of ornaments must remain spatially separated (no overlapping placements!)
      const minDistance = computeMinimumSlotDistance(slots);
      const expectedMinSeparation = totalSlots <= 15 ? 0.55 : totalSlots <= 50 ? 0.28 : 0.18;
      expect(minDistance).toBeGreaterThan(expectedMinSeparation);
    }
  });
});
