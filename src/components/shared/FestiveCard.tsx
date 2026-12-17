import type { ReactNode } from "react";

export type FestiveCardVariant = "emerald" | "parchment" | "crimson";

export interface FestiveCardProps {
  readonly children: ReactNode;
  readonly variant?: FestiveCardVariant;
  readonly className?: string;
  readonly as?: "div" | "section" | "article";
  readonly ariaLabelledBy?: string;
}

const VARIANT_CLASSES: Record<FestiveCardVariant, string> = {
  emerald: "wonderland-glass text-champagne-ivory",
  parchment:
    "border border-warm-gold/55 bg-letter-parchment text-letter-ink shadow-[0_20px_50px_rgba(0,0,0,0.4)]",
  crimson:
    "border border-warm-gold/45 bg-gradient-to-br from-christmas-crimson/90 to-midnight-pine/95 text-champagne-ivory shadow-[0_20px_50px_rgba(0,0,0,0.45)]",
};

export function FestiveCard({
  children,
  variant = "emerald",
  className = "",
  as: Component = "div",
  ariaLabelledBy,
}: FestiveCardProps) {
  return (
    <Component
      aria-labelledby={ariaLabelledBy}
      className={`rounded-2xl p-6 sm:p-8 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
