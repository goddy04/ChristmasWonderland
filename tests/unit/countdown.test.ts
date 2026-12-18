import { describe, expect, it } from "vitest";
import { computeCountdownParts } from "@/lib/time/countdown";

describe("Server-calibrated reveal countdown helper (Phase 3 F3.3)", () => {
  it("computes multi-day countdown components accurately", () => {
    const nowMs = Date.parse("2026-12-20T12:00:00.000Z");
    const targetIso = "2026-12-25T15:30:45.000Z";

    const result = computeCountdownParts(targetIso, nowMs);
    expect(result).not.toBeNull();
    expect(result?.isReached).toBe(false);
    expect(result?.days).toBe(5);
    expect(result?.hours).toBe(3);
    expect(result?.minutes).toBe(30);
    expect(result?.seconds).toBe(45);
    expect(result?.formatted).toBe("05d 03h 30m 45s");
  });

  it("handles 1-second boundary, exact reveal instant, and past targets cleanly", () => {
    const targetIso = "2026-12-25T13:00:00.000Z";
    const targetMs = Date.parse(targetIso);

    const oneSecondBefore = computeCountdownParts(targetIso, targetMs - 1000);
    expect(oneSecondBefore?.isReached).toBe(false);
    expect(oneSecondBefore?.formatted).toBe("00d 00h 00m 01s");

    const exact = computeCountdownParts(targetIso, targetMs);
    expect(exact?.isReached).toBe(true);
    expect(exact?.totalMs).toBe(0);
    expect(exact?.formatted).toBe("00d 00h 00m 00s");

    const after = computeCountdownParts(targetIso, targetMs + 60_000);
    expect(after?.isReached).toBe(true);
    expect(after?.totalMs).toBe(0);
  });

  it("returns null for unset or malformed target timestamps", () => {
    expect(computeCountdownParts(null, Date.now())).toBeNull();
    expect(computeCountdownParts(undefined, Date.now())).toBeNull();
    expect(computeCountdownParts("not-a-timestamp", Date.now())).toBeNull();
  });
});
