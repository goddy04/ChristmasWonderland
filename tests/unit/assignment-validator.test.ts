import { describe, expect, it } from "vitest";
import { generateSecretSantaDerangement } from "@/services/assignments/derangement";
import {
  assertValidSecretSantaAssignments,
  validateSecretSantaAssignments,
} from "@/services/assignments/validator";

describe("Secret Santa Assignment Invariant Validator & Property Stress Suite (Phase 4 F4.6)", () => {
  it("passes 1,000+ property stress runs across group sizes 3..100 with zero self-assignments and exact 1-to-1 bijection", () => {
    const plan: readonly { readonly size: number; readonly iterations: number }[] = [
      { size: 3, iterations: 200 },
      { size: 4, iterations: 200 },
      { size: 5, iterations: 200 },
      { size: 6, iterations: 150 },
      { size: 10, iterations: 150 },
      { size: 25, iterations: 80 },
      { size: 50, iterations: 40 },
      { size: 100, iterations: 20 },
    ];

    let totalVerifiedRuns = 0;

    for (const { size, iterations } of plan) {
      const ids = Array.from({ length: size }, (_, i) => `p-${size}-${i}`);
      for (let run = 0; run < iterations; run += 1) {
        const pairs = generateSecretSantaDerangement(ids);
        const result = validateSecretSantaAssignments(ids, pairs);
        expect(result.valid).toBe(true);
        expect(() => assertValidSecretSantaAssignments(ids, pairs)).not.toThrow();
        totalVerifiedRuns += 1;
      }
    }

    expect(totalVerifiedRuns).toBe(1040);
  });

  it("detects self-assignments, duplicate Santas, duplicate Children, missing participants, count mismatches, and foreign IDs", () => {
    const ids = ["A", "B", "C", "D"];

    // 1. Self-assignment (A -> A)
    const selfAssigned = validateSecretSantaAssignments(ids, [
      { santaParticipantId: "A", childParticipantId: "A" },
      { santaParticipantId: "B", childParticipantId: "C" },
      { santaParticipantId: "C", childParticipantId: "D" },
      { santaParticipantId: "D", childParticipantId: "B" },
    ]);
    expect(selfAssigned.valid).toBe(false);
    expect(selfAssigned.violations.map((v) => v.code)).toContain("SELF_ASSIGNMENT");

    // 2. Duplicate Santa + missing Santa
    const dupSanta = validateSecretSantaAssignments(ids, [
      { santaParticipantId: "A", childParticipantId: "B" },
      { santaParticipantId: "A", childParticipantId: "C" },
      { santaParticipantId: "C", childParticipantId: "D" },
      { santaParticipantId: "D", childParticipantId: "A" },
    ]);
    expect(dupSanta.valid).toBe(false);
    expect(dupSanta.violations.map((v) => v.code)).toEqual(
      expect.arrayContaining(["DUPLICATE_SANTA", "MISSING_SANTA"])
    );

    // 3. Duplicate Child + missing Child
    const dupChild = validateSecretSantaAssignments(ids, [
      { santaParticipantId: "A", childParticipantId: "B" },
      { santaParticipantId: "B", childParticipantId: "C" },
      { santaParticipantId: "C", childParticipantId: "B" },
      { santaParticipantId: "D", childParticipantId: "A" },
    ]);
    expect(dupChild.valid).toBe(false);
    expect(dupChild.violations.map((v) => v.code)).toEqual(
      expect.arrayContaining(["DUPLICATE_CHILD", "MISSING_CHILD"])
    );

    // 4. Count mismatch
    const wrongCount = validateSecretSantaAssignments(ids, [
      { santaParticipantId: "A", childParticipantId: "B" },
      { santaParticipantId: "B", childParticipantId: "C" },
      { santaParticipantId: "C", childParticipantId: "A" },
    ]);
    expect(wrongCount.valid).toBe(false);
    expect(wrongCount.violations.map((v) => v.code)).toContain("COUNT_MISMATCH");

    // 5. Foreign/cross-game participant ID injection
    const foreign = validateSecretSantaAssignments(ids, [
      { santaParticipantId: "FOREIGN_SANTA", childParticipantId: "B" },
      { santaParticipantId: "B", childParticipantId: "FOREIGN_CHILD" },
      { santaParticipantId: "C", childParticipantId: "D" },
      { santaParticipantId: "D", childParticipantId: "A" },
    ]);
    expect(foreign.valid).toBe(false);
    expect(foreign.violations.map((v) => v.code)).toEqual(
      expect.arrayContaining(["UNKNOWN_SANTA", "UNKNOWN_CHILD"])
    );

    // 6. Insufficient participants & duplicate input list
    const tooSmall = validateSecretSantaAssignments(
      ["A", "B"],
      [
        { santaParticipantId: "A", childParticipantId: "B" },
        { santaParticipantId: "B", childParticipantId: "A" },
      ]
    );
    expect(tooSmall.valid).toBe(false);
    expect(tooSmall.violations.map((v) => v.code)).toContain("INSUFFICIENT_PARTICIPANTS");

    const dupInput = validateSecretSantaAssignments(
      ["A", "A", "B"],
      [
        { santaParticipantId: "A", childParticipantId: "B" },
        { santaParticipantId: "B", childParticipantId: "A" },
      ]
    );
    expect(dupInput.valid).toBe(false);
    expect(dupInput.violations.map((v) => v.code)).toContain("DUPLICATE_INPUT_PARTICIPANT");

    // assertValidSecretSantaAssignments throws non-exposed 500 AppError without leaking IDs
    expect(() =>
      assertValidSecretSantaAssignments(ids, [
        { santaParticipantId: "A", childParticipantId: "A" },
        { santaParticipantId: "B", childParticipantId: "C" },
        { santaParticipantId: "C", childParticipantId: "D" },
        { santaParticipantId: "D", childParticipantId: "B" },
      ])
    ).toThrow(/SELF_ASSIGNMENT/);
  });
});
