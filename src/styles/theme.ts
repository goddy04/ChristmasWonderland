export interface ThemeColorToken {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly role: string;
  readonly cssVariable: string;
}

export const CHRISTMAS_THEME_COLORS: readonly ThemeColorToken[] = [
  {
    id: "midnight-pine",
    name: "Midnight Pine",
    hex: "#03140F",
    role: "Primary night sky & atmospheric depth canvas",
    cssVariable: "--color-midnight-pine",
  },
  {
    id: "deep-emerald",
    name: "Deep Emerald",
    hex: "#0A3327",
    role: "Evergreen surface cards & glassmorphic backdrops",
    cssVariable: "--color-deep-emerald",
  },
  {
    id: "christmas-crimson",
    name: "Christmas Crimson",
    hex: "#8B1122",
    role: "Festive royal accents, seals & ornament highlights",
    cssVariable: "--color-christmas-crimson",
  },
  {
    id: "warm-gold",
    name: "Warm Gold",
    hex: "#D4AF37",
    role: "Candlelight trim, starlight borders & interactive focus",
    cssVariable: "--color-warm-gold",
  },
  {
    id: "champagne-ivory",
    name: "Champagne Ivory",
    hex: "#F9F3E5",
    role: "High-contrast primary display & UI text on emerald",
    cssVariable: "--color-champagne-ivory",
  },
  {
    id: "letter-parchment",
    name: "Letter Parchment",
    hex: "#FBF6EC",
    role: "Handwritten Christmas letter paper surface",
    cssVariable: "--color-letter-parchment",
  },
] as const;

export const CHRISTMAS_TYPOGRAPHY = {
  display: {
    name: "Playfair Display",
    role: "Festive Christmas headings & reveal titles",
    cssVariable: "--font-display",
  },
  letter: {
    name: "Lora",
    role: "Warm editorial serif for Secret Santa Christmas letters",
    cssVariable: "--font-letter",
  },
  ui: {
    name: "Inter",
    role: "Clean sans-serif for controls, forms & status indicators",
    cssVariable: "--font-ui",
  },
} as const;
