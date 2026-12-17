import { describe, expect, it } from "vitest";
import { createFixedClock, isRevealTimeReached, systemClock } from "@/lib/clock/clock";

describe("Injectable UTC Clock (src/lib/clock/clock.ts)", () => {
  it("returns valid UTC ISO timestamps from systemClock", () => {
    const iso = systemClock.nowIso();
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Math.abs(systemClock.nowMs() - Date.now())).toBeLessThan(1000);
  });

  it("preserves immutability on createFixedClock even if returned Date is mutated", () => {
    const clock = createFixedClock("2026-12-25T18:30:00.000Z");
    const first = clock.now();
    first.setUTCFullYear(1999);

    expect(clock.nowIso()).toBe("2026-12-25T18:30:00.000Z");
    expect(clock.now().getUTCFullYear()).toBe(2026);
  });

  it("throws on invalid fixed clock timestamp", () => {
    expect(() => createFixedClock("not-a-date")).toThrow();
  });

  it("evaluates reveal-time boundaries accurately using server UTC clock", () => {
    const revealAt = "2026-12-25T18:30:00.000Z";

    const oneMsBefore = createFixedClock("2026-12-25T18:29:59.999Z");
    const exactInstant = createFixedClock("2026-12-25T18:30:00.000Z");
    const oneMsAfter = createFixedClock("2026-12-25T18:30:00.001Z");

    expect(isRevealTimeReached(revealAt, oneMsBefore)).toBe(false);
    expect(isRevealTimeReached(revealAt, exactInstant)).toBe(true);
    expect(isRevealTimeReached(revealAt, oneMsAfter)).toBe(true);
    expect(isRevealTimeReached(null, exactInstant)).toBe(false);
    expect(isRevealTimeReached("invalid-date", exactInstant)).toBe(false);
  });
});
