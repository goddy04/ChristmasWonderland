"use client";

import { useEffect, useState } from "react";
import type { CountdownParts } from "@/lib/time/countdown";
import { formatDateTimeInZone, getDefaultBrowserTimeZone } from "@/lib/time/timezone";

export interface RevealCountdownHudProps {
  readonly revealAt: string | null;
  readonly countdown: CountdownParts | null;
  readonly isRevealAvailable: boolean;
  readonly effectiveStatus: string;
}

export function RevealCountdownHud({
  revealAt,
  countdown,
  isRevealAvailable,
  effectiveStatus,
}: RevealCountdownHudProps) {
  const [viewerTimezone, setViewerTimezone] = useState("UTC");

  useEffect(() => {
    setViewerTimezone(getDefaultBrowserTimeZone());
  }, []);

  if (!revealAt) {
    return null;
  }

  return (
    <div
      data-testid="reveal-countdown-hud"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warm-gold/45 bg-gradient-to-r from-midnight-pine/95 via-deep-emerald/85 to-midnight-pine/95 px-4 py-3 shadow-lg sm:px-5"
    >
      <div>
        <p className="text-[11px] font-semibold tracking-[0.22em] text-gold-shimmer uppercase">
          {isRevealAvailable ? "✦ Christmas Reveal Is Live ✦" : "Countdown to Christmas Reveal"}
        </p>
        <p className="mt-0.5 text-xs text-muted-ivory">
          {isRevealAvailable
            ? "Find your glowing ornament on the tree to open your secret Christmas letter!"
            : `Scheduled for ${formatDateTimeInZone(revealAt, viewerTimezone)}`}
        </p>
      </div>

      {isRevealAvailable ? (
        <span
          data-testid="reveal-live-badge"
          className="inline-flex items-center rounded-full border border-warm-gold bg-christmas-crimson px-4 py-1.5 text-xs font-bold tracking-wider text-gold-shimmer uppercase shadow-[0_0_20px_rgba(212,175,55,0.45)]"
        >
          Ornaments Unlocked ✦
        </span>
      ) : countdown ? (
        <div
          data-testid="countdown-timer-readout"
          className="flex items-center gap-1.5 font-mono text-xs font-bold text-champagne-ivory sm:text-sm"
          aria-label={`Time remaining until reveal: ${countdown.formatted}`}
        >
          {[
            { label: "d", value: countdown.days },
            { label: "h", value: countdown.hours },
            { label: "m", value: countdown.minutes },
            { label: "s", value: countdown.seconds },
          ].map((unit) => (
            <span
              key={unit.label}
              className="inline-flex items-baseline gap-0.5 rounded-lg border border-warm-gold/40 bg-midnight-pine/90 px-2.5 py-1"
            >
              <span className="text-gold-shimmer">{String(unit.value).padStart(2, "0")}</span>
              <span className="text-[10px] font-normal text-muted-ivory uppercase">
                {unit.label}
              </span>
            </span>
          ))}
        </div>
      ) : (
        <span className="text-xs font-medium text-muted-ivory">
          Status: {effectiveStatus.replace(/_/g, " ")}
        </span>
      )}
    </div>
  );
}
