"use client";

import { useId } from "react";
import type { OrnamentMaterialConfig } from "@/lib/ornaments/catalog";

export interface OrnamentArtworkProps {
  readonly materialConfig: OrnamentMaterialConfig;
  readonly size?: number;
  readonly className?: string;
}

export function OrnamentArtwork({
  materialConfig,
  size = 76,
  className = "",
}: OrnamentArtworkProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `orn-grad-${uid}`;
  const sheenId = `orn-sheen-${uid}`;
  const { shape, color, accent, pattern } = materialConfig;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 116"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.6" />
          <stop offset="32%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor="#070d0c" stopOpacity="0.88" />
        </radialGradient>
        <linearGradient id={sheenId} x1="20%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.58" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.28" />
        </linearGradient>
      </defs>

      {/* Gold hanging loop & crown cap */}
      <circle cx="50" cy="11" r="6" stroke="#D4AF37" strokeWidth="2.5" fill="none" />
      <rect
        x="40"
        y="16"
        width="20"
        height="11"
        rx="3"
        fill="#D4AF37"
        stroke="#F6E2A5"
        strokeWidth="1.2"
      />
      <line x1="42" y1="21.5" x2="58" y2="21.5" stroke="#8C6B14" strokeWidth="1.2" />

      {/* Main luxury ornament silhouette */}
      {shape === "teardrop" ? (
        <path
          d="M50 26 C64 38, 78 58, 74 79 C71 95, 59 108, 50 110 C41 108, 29 95, 26 79 C22 58, 36 38, 50 26 Z"
          fill={`url(#${gradId})`}
          stroke={accent}
          strokeWidth="1.6"
        />
      ) : shape === "finial" ? (
        <path
          d="M50 26 C63 32, 66 44, 59 54 C72 62, 74 79, 59 89 C55 96, 53 105, 50 112 C47 105, 45 96, 41 89 C26 79, 28 62, 41 54 C34 44, 37 32, 50 26 Z"
          fill={`url(#${gradId})`}
          stroke={accent}
          strokeWidth="1.6"
        />
      ) : shape === "medallion" ? (
        <g>
          <polygon
            points="50,26 61,35 76,37 78,52 87,64 78,76 76,91 61,93 50,102 39,93 24,91 22,76 13,64 22,52 24,37 39,35"
            fill={`url(#${gradId})`}
            stroke={accent}
            strokeWidth="1.6"
          />
          <circle cx="50" cy="64" r="24" stroke={accent} strokeWidth="1.2" strokeOpacity="0.6" />
        </g>
      ) : (
        <circle cx="50" cy="66" r="38" fill={`url(#${gradId})`} stroke={accent} strokeWidth="1.5" />
      )}

      {/* Pattern overlays */}
      {pattern === "gold-bands" && (
        <g stroke={accent} strokeWidth="2.2" strokeOpacity="0.88">
          <path d="M16 56 Q50 48 84 56" fill="none" />
          <path d="M16 76 Q50 84 84 76" fill="none" />
          <circle cx="50" cy="66" r="4" fill={accent} />
        </g>
      )}
      {pattern === "velvet-ribbon" && (
        <g stroke={accent} strokeWidth="2.4" strokeOpacity="0.85" fill="none">
          <path d="M21 44 C40 60, 60 72, 79 88" />
          <path d="M79 44 C60 60, 40 72, 21 88" />
        </g>
      )}
      {pattern === "filigree-lattice" && (
        <g stroke={accent} strokeWidth="1.4" strokeOpacity="0.82" fill="none">
          <circle cx="50" cy="66" r="28" strokeDasharray="4 3" />
          <ellipse cx="50" cy="66" rx="14" ry="34" />
          <ellipse cx="50" cy="66" rx="34" ry="14" />
        </g>
      )}
      {pattern === "crystal-facets" && (
        <g stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.78" fill="none">
          <path d="M50 30 L64 66 L50 105 L36 66 Z" />
          <path d="M32 66 L68 66" />
        </g>
      )}
      {pattern === "snowflake-emboss" && (
        <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.92">
          <line x1="50" y1="44" x2="50" y2="84" />
          <line x1="30" y1="64" x2="70" y2="64" />
          <line x1="36" y1="50" x2="64" y2="78" />
          <line x1="64" y1="50" x2="36" y2="78" />
        </g>
      )}
      {pattern === "pearl-lustre" && (
        <g>
          <circle cx="50" cy="66" r="30" stroke={accent} strokeWidth="1.3" strokeOpacity="0.7" />
          <circle cx="38" cy="52" r="9" fill="#ffffff" fillOpacity="0.34" />
        </g>
      )}
      {pattern === "starlight-flutes" && (
        <g stroke={accent} strokeWidth="1.5" strokeOpacity="0.82" fill="none">
          <path d="M50 30 L50 108" />
          <path d="M40 56 Q50 66 60 56" />
          <path d="M36 74 Q50 84 64 74" />
        </g>
      )}
      {pattern === "constellation-dots" && (
        <g fill={accent} fillOpacity="0.92">
          <circle cx="34" cy="54" r="2.2" />
          <circle cx="52" cy="48" r="2.6" />
          <circle cx="67" cy="60" r="2" />
          <circle cx="44" cy="74" r="2.3" />
          <circle cx="62" cy="79" r="2.4" />
          <path
            d="M34 54 L52 48 L67 60 L62 79 L44 74 Z"
            stroke={accent}
            strokeWidth="0.9"
            strokeOpacity="0.45"
            fill="none"
          />
        </g>
      )}

      {/* Glass specular highlight */}
      <ellipse
        cx="38"
        cy="50"
        rx="10"
        ry="16"
        transform="rotate(-24 38 50)"
        fill={`url(#${sheenId})`}
      />
    </svg>
  );
}
