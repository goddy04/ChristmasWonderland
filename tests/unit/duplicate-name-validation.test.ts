import { describe, expect, it } from "vitest";
import {
  areParticipantNamesEquivalent,
  normalizeParticipantName,
  validateParticipantName,
} from "@/lib/participants/name";

describe("Duplicate name normalization edge cases (Phase 4 F4.2)", () => {
  it("treats case variants and surrounding/internal whitespace variants as identical", () => {
    const variants = [
      "Godwin",
      "godwin",
      "  GODWIN  ",
      "\tGodwin\n",
      "Godwin\u00A0",
      "Godwin\u200B",
      "\uFEFFgodwin\u200D",
    ];

    for (const candidate of variants) {
      expect(normalizeParticipantName(candidate)).toBe("godwin");
      expect(areParticipantNamesEquivalent("Godwin", candidate)).toBe(true);
    }

    expect(areParticipantNamesEquivalent("Anne   Marie", "  anne\t\u00A0marie ")).toBe(true);
    expect(areParticipantNamesEquivalent("Godwin", "Godwin K.")).toBe(false);
  });

  it("normalizes smart mobile apostrophes, typographic dashes, and Unicode NFC/NFD accents", () => {
    const straight = validateParticipantName("O'Connor");
    const curly = validateParticipantName("O\u2019Connor");
    expect(straight.displayName).toBe("O'Connor");
    expect(curly.displayName).toBe("O'Connor");
    expect(curly.normalizedName).toBe(straight.normalizedName);

    const hyphen = validateParticipantName("Anne-Marie");
    const enDash = validateParticipantName("Anne\u2013Marie");
    expect(enDash.displayName).toBe("Anne-Marie");
    expect(enDash.normalizedName).toBe(hyphen.normalizedName);

    // NFC vs NFD accented characters collide cleanly
    const nfc = validateParticipantName("\u00C9lodie"); // Élodie
    const nfd = validateParticipantName("E\u0301lodie"); // E + combining acute
    expect(nfd.normalizedName).toBe(nfc.normalizedName);
    expect(areParticipantNamesEquivalent(nfc.displayName, nfd.displayName)).toBe(true);
  });
});
