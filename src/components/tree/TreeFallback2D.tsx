"use client";

import { useMemo } from "react";
import { OrnamentArtwork } from "@/components/ornaments/OrnamentArtwork";
import { computeTreeSlotPosition } from "@/lib/tree/slot-layout";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

export interface TreeFallback2DProps {
  readonly ornaments: readonly PublicTreeOrnamentDto[];
  readonly participantLimit: number | null;
  readonly highlightedOrnamentId?: string | null;
  readonly isRevealAvailable?: boolean;
  readonly reducedMotion?: boolean;
  readonly onSelectOrnament?: (ornament: PublicTreeOrnamentDto) => void;
}

const FAIRY_LIGHT_POINTS: ReadonlyArray<{ readonly cx: number; readonly cy: number }> = [
  { cx: 196, cy: 138 },
  { cx: 222, cy: 155 },
  { cx: 168, cy: 185 },
  { cx: 205, cy: 195 },
  { cx: 240, cy: 208 },
  { cx: 145, cy: 242 },
  { cx: 192, cy: 252 },
  { cx: 248, cy: 262 },
  { cx: 126, cy: 306 },
  { cx: 178, cy: 318 },
  { cx: 230, cy: 314 },
  { cx: 274, cy: 325 },
  { cx: 112, cy: 374 },
  { cx: 168, cy: 382 },
  { cx: 224, cy: 386 },
  { cx: 288, cy: 378 },
];

export function TreeFallback2D({
  ornaments,
  participantLimit,
  highlightedOrnamentId = null,
  isRevealAvailable = false,
  reducedMotion = false,
  onSelectOrnament,
}: TreeFallback2DProps) {
  const totalSlots = Math.max(participantLimit ?? 3, ornaments.length, 3);

  const placedOrnaments = useMemo(
    () =>
      ornaments.map((ornament) => ({
        ornament,
        slot: computeTreeSlotPosition(ornament.treeSlotIndex, totalSlots),
      })),
    [ornaments, totalSlots]
  );

  return (
    <div
      data-testid="tree-fallback-2d"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#04100e] via-[#091f1b] to-[#061412]"
    >
      {/* Subtle Starry Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(212,175,55,0.2),transparent_52%)]"
      />

      {/* Illustrated Luxury Pine Tree Stage */}
      <div className="relative aspect-[4/5] h-full max-h-[540px] w-auto max-w-full">
        <svg
          viewBox="0 0 400 500"
          className="h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Illustrated Christmas Wonderland Tree"
        >
          <defs>
            <linearGradient id="tree-tier-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1c7a58" />
              <stop offset="100%" stopColor="#0a3829" />
            </linearGradient>
            <radialGradient id="star-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#d4af37" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Snow base & crimson velvet skirt */}
          <ellipse cx="200" cy="462" rx="148" ry="22" fill="#d9e7f3" fillOpacity="0.88" />
          <ellipse
            cx="200"
            cy="454"
            rx="88"
            ry="15"
            fill="#7a1220"
            stroke="#d4af37"
            strokeWidth="2.5"
          />
          <rect x="184" y="405" width="32" height="52" rx="4" fill="#4a2e1d" />

          {/* Multi-tier evergreen foliage */}
          <polygon points="200,262 66,422 334,422" fill="url(#tree-tier-grad)" />
          <polygon points="200,204 90,348 310,348" fill="url(#tree-tier-grad)" />
          <polygon points="200,148 118,274 282,274" fill="url(#tree-tier-grad)" />
          <polygon points="200,98 144,202 256,202" fill="url(#tree-tier-grad)" />
          <polygon points="200,58 164,134 236,134" fill="url(#tree-tier-grad)" />

          {/* Warm golden garland curves */}
          <g stroke="#d4af37" strokeWidth="2" strokeOpacity="0.45" fill="none">
            <path d="M150 184 Q200 205 250 184" />
            <path d="M124 258 Q200 284 276 258" />
            <path d="M98 332 Q200 364 302 332" />
            <path d="M76 404 Q200 434 324 404" />
          </g>

          {/* Warm Fairy Lights */}
          {FAIRY_LIGHT_POINTS.map((pt, idx) => (
            <circle
              key={`${pt.cx}-${pt.cy}`}
              cx={pt.cx}
              cy={pt.cy}
              r={idx % 3 === 0 ? 4.2 : 3.2}
              fill="#ffe4a1"
              className={reducedMotion ? "" : "animate-pulse"}
            />
          ))}

          {/* Golden Star Topper */}
          <circle cx="200" cy="48" r="36" fill="url(#star-glow)" />
          <polygon
            points="200,20 207,40 228,40 211,52 217,72 200,60 183,72 189,52 172,40 193,40"
            fill="#f5d77f"
            stroke="#fff4cc"
            strokeWidth="1.5"
          />
        </svg>

        {/* Placed Interactive Ornaments */}
        {placedOrnaments.map(({ ornament, slot }) => {
          const isHighlighted = highlightedOrnamentId === ornament.id;
          const canOpen = isHighlighted && isRevealAvailable;

          return (
            <button
              key={ornament.id}
              type="button"
              data-testid={`tree-ornament-btn-${ornament.id}`}
              onClick={() => onSelectOrnament?.(ornament)}
              style={{
                left: `${slot.x2dPercent}%`,
                top: `${slot.y2dPercent}%`,
              }}
              aria-label={`Ornament for ${ornament.recipientName}${canOpen ? " — Open your Christmas letter" : ""}`}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold ${
                isHighlighted ? "z-20" : "z-10"
              }`}
            >
              <span
                className={`flex flex-col items-center rounded-full p-1 transition ${
                  isHighlighted
                    ? "bg-warm-gold/25 ring-2 ring-warm-gold shadow-[0_0_24px_rgba(243,207,104,0.85)]"
                    : "hover:scale-110"
                }`}
              >
                <OrnamentArtwork
                  materialConfig={ornament.ornamentDesign.materialConfig}
                  size={42}
                />
                <span
                  className={`mt-0.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow ${
                    isHighlighted
                      ? "border-warm-gold bg-christmas-crimson text-gold-shimmer"
                      : "border-warm-gold/50 bg-midnight-pine/90 text-champagne-ivory"
                  }`}
                >
                  {ornament.recipientName}
                  {canOpen ? " ✦" : ""}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
