import { describe, expect, it } from "vitest";
import { CHRISTMAS_THEME_COLORS, CHRISTMAS_TYPOGRAPHY } from "@/styles/theme";

describe("Christmas Wonderland theme tokens", () => {
  it("defines all core luxury Christmas palette colors with valid hex codes", () => {
    const ids = CHRISTMAS_THEME_COLORS.map((c) => c.id);
    expect(ids).toEqual([
      "midnight-pine",
      "deep-emerald",
      "christmas-crimson",
      "warm-gold",
      "champagne-ivory",
      "letter-parchment",
    ]);

    for (const token of CHRISTMAS_THEME_COLORS) {
      expect(token.hex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(token.cssVariable).toMatch(/^--color-/);
      expect(token.role.trim().length).toBeGreaterThan(5);
    }
  });

  it("defines distinct display, letter serif, and UI sans typography families", () => {
    expect(CHRISTMAS_TYPOGRAPHY.display.name).toBe("Playfair Display");
    expect(CHRISTMAS_TYPOGRAPHY.letter.name).toBe("Lora");
    expect(CHRISTMAS_TYPOGRAPHY.ui.name).toBe("Inter");
    expect(CHRISTMAS_TYPOGRAPHY.display.cssVariable).toBe("--font-display");
    expect(CHRISTMAS_TYPOGRAPHY.letter.cssVariable).toBe("--font-letter");
    expect(CHRISTMAS_TYPOGRAPHY.ui.cssVariable).toBe("--font-ui");
  });
});
