import { describe, expect, it } from "vitest";
import {
  ALIAS_MAX_LENGTH,
  MESSAGE_MAX_LENGTH,
  sanitizeAlias,
  sanitizeMessageContent,
  validateCreateContributionInput,
} from "@/lib/contributions/validation";
import { ValidationError } from "@/lib/errors/app-error";

describe("Contribution message and alias validation (F5.1)", () => {
  it("normalizes line endings and trims valid message and alias inputs", () => {
    expect(sanitizeMessageContent("  Merry\r\nChristmas!\u0000  ")).toBe("Merry\nChristmas!");
    expect(sanitizeAlias("  Midnight   Reindeer\u200B  ")).toBe("Midnight Reindeer");

    const draft = validateCreateContributionInput({
      participantName: "Godwin",
      messageContent: "  Wishing you joy\r\nand warmth!  ",
      alias: "  Starlight   Elf ",
    });

    expect(draft).toEqual({
      participantName: "Godwin",
      messageContent: "Wishing you joy\nand warmth!",
      alias: "Starlight Elf",
      ornamentDesignId: null,
      submit: false,
    });
  });

  it("defaults submit to true when ornamentDesignId is provided and rejects submit=true without ornament", () => {
    const submitted = validateCreateContributionInput({
      participantName: "Godwin",
      messageContent: "Happy Holidays!",
      alias: "Cocoa Santa",
      ornamentDesignId: "crimson-gold-bauble",
    });
    expect(submitted.submit).toBe(true);
    expect(submitted.ornamentDesignId).toBe("crimson-gold-bauble");

    expect(() =>
      validateCreateContributionInput({
        participantName: "Godwin",
        messageContent: "Happy Holidays!",
        alias: "Cocoa Santa",
        submit: true,
      })
    ).toThrow(ValidationError);
  });

  it("enforces message and alias length boundaries strictly", () => {
    expect(() =>
      validateCreateContributionInput({
        participantName: "Godwin",
        messageContent: "   \n\t  ",
        alias: "Snowy Owl",
      })
    ).toThrow(ValidationError);

    expect(() =>
      validateCreateContributionInput({
        participantName: "Godwin",
        messageContent: "A".repeat(MESSAGE_MAX_LENGTH + 1),
        alias: "Snowy Owl",
      })
    ).toThrow(ValidationError);

    expect(() =>
      validateCreateContributionInput({
        participantName: "Godwin",
        messageContent: "Merry Christmas!",
        alias: "   ",
      })
    ).toThrow(ValidationError);

    expect(() =>
      validateCreateContributionInput({
        participantName: "Godwin",
        messageContent: "Merry Christmas!",
        alias: "X".repeat(ALIAS_MAX_LENGTH + 1),
      })
    ).toThrow(ValidationError);
  });
});
