import { describe, expect, it } from "vitest";
import { generateSecretSantaDerangement } from "@/services/assignments/derangement";

describe("CSPRNG Fisher-Yates Secret Santa Derangement Engine (Phase 4 F4.5)", () => {
  it("rejects fewer than 3 participants, duplicate participant IDs, and exhausted pathological RNG", () => {
    expect(() => generateSecretSantaDerangement([])).toThrow();
    expect(() => generateSecretSantaDerangement(["a", "b"])).toThrow();
    expect(() => generateSecretSantaDerangement(["a", "b", "a"])).toThrow();

    // Pathological RNG that always picks identity swap index (i) -> always fixed point -> fails cleanly
    expect(() =>
      generateSecretSantaDerangement(["a", "b", "c"], {
        randomIntFn: (maxExclusive) => maxExclusive - 1,
        maxAttempts: 5,
      })
    ).toThrow(/Failed to generate a valid Secret Santa derangement/i);
  });

  it("generates valid zero-self-assignment 1-to-1 bijections across arbitrary group sizes (3, 4, 5, 7, 12, 25, 100)", () => {
    for (const size of [3, 4, 5, 7, 12, 25, 100]) {
      const ids = Array.from({ length: size }, (_, i) => `participant-${i + 1}`);
      const pairs = generateSecretSantaDerangement(ids);

      expect(pairs).toHaveLength(size);

      const santas = new Set<string>();
      const children = new Set<string>();

      for (const pair of pairs) {
        expect(pair.santaParticipantId).not.toBe(pair.childParticipantId);
        santas.add(pair.santaParticipantId);
        children.add(pair.childParticipantId);
      }

      expect(santas.size).toBe(size);
      expect(children.size).toBe(size);
      for (const id of ids) {
        expect(santas.has(id)).toBe(true);
        expect(children.has(id)).toBe(true);
      }
    }
  });

  it("samples uniformly over all 9 exact derangements for N=4 (including both 4-cycles and disjoint 2+2 cycles)", () => {
    const ids = ["A", "B", "C", "D"];
    const trials = 4500; // Expected ~500 per derangement across !4 = 9 derangements
    const counts = new Map<string, number>();

    for (let t = 0; t < trials; t += 1) {
      const pairs = generateSecretSantaDerangement(ids);
      const signature = pairs.map((pair) => pair.childParticipantId).join("");
      counts.set(signature, (counts.get(signature) ?? 0) + 1);
    }

    // Exact mathematical count of derangements for N=4 is !4 = 9
    expect(counts.size).toBe(9);

    // Explicitly verify disjoint 2+2 cycles are represented (e.g., BADC, CDAB, DCBA)
    expect(counts.get("BADC")).toBeGreaterThan(350);
    expect(counts.get("CDAB")).toBeGreaterThan(350);
    expect(counts.get("DCBA")).toBeGreaterThan(350);

    // Chi-squared goodness-of-fit check (df = 8; p < 0.0001 critical value is 31.83)
    const expected = trials / 9;
    let chiSquared = 0;
    for (const observed of counts.values()) {
      chiSquared += (observed - expected) ** 2 / expected;
    }
    expect(chiSquared).toBeLessThan(35);
  });

  it("produces non-deterministic distinct random derangements across repeated runs for N=10", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const signatures = new Set<string>();

    for (let i = 0; i < 10; i += 1) {
      const pairs = generateSecretSantaDerangement(ids);
      signatures.add(pairs.map((p) => p.childParticipantId).join(","));
    }

    // With !10 = 1,334,961 derangements, 10 runs will produce distinct outputs
    expect(signatures.size).toBeGreaterThanOrEqual(8);
  });
});
