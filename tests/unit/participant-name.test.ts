import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/errors/app-error";
import {
  normalizeParticipantName,
  sanitizeParticipantDisplayName,
  validateParticipantName,
} from "@/lib/participants/name";

describe("Participant name validation & normalization (Phase 4 F4.1)", () => {
  it("accepts valid names with spaces, apostrophes, hyphens, periods, and Unicode letters", () => {
    expect(validateParticipantName("  Clara  ")).toEqual({
      displayName: "Clara",
      normalizedName: "clara",
    });

    expect(validateParticipantName("  Anne-Marie   O'Connor  Jr. ")).toEqual({
      displayName: "Anne-Marie O'Connor Jr.",
      normalizedName: "anne-marie o'connor jr.",
    });

    expect(validateParticipantName("Élodie 2")).toEqual({
      displayName: "Élodie 2",
      normalizedName: "élodie 2",
    });
  });

  it("sanitizes and normalizes whitespace & casing consistently", () => {
    expect(sanitizeParticipantDisplayName("  Godwin   J.  ")).toBe("Godwin J.");
    expect(normalizeParticipantName("  GODWIN   j. ")).toBe("godwin j.");
  });

  it("rejects blank, too-short, too-long, punctuation-only, and HTML/script names with ValidationError", () => {
    const invalidInputs: unknown[] = [
      "",
      "   ",
      "A",
      "A".repeat(51),
      "---",
      "...",
      "<script>alert(1)</script>",
      "Alice@Home",
      null,
      123,
    ];

    for (const input of invalidInputs) {
      expect(() => validateParticipantName(input)).toThrowError(ValidationError);
    }
  });
});
