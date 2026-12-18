"use client";

import { useEffect, useRef, useState } from "react";
import { computeCountdownParts, type CountdownParts } from "@/lib/time/countdown";

export interface UseServerCountdownOptions {
  readonly revealAt: string | null;
  readonly serverOffsetMs: number;
  readonly onRevealReached?: () => void;
}

export function useServerCountdown({
  revealAt,
  serverOffsetMs,
  onRevealReached,
}: UseServerCountdownOptions): CountdownParts | null {
  const [parts, setParts] = useState<CountdownParts | null>(() =>
    computeCountdownParts(revealAt, Date.now() + serverOffsetMs)
  );
  const firedForRevealAtRef = useRef<string | null>(null);
  const onRevealReachedRef = useRef(onRevealReached);

  useEffect(() => {
    onRevealReachedRef.current = onRevealReached;
  }, [onRevealReached]);

  useEffect(() => {
    firedForRevealAtRef.current = null;

    if (!revealAt) {
      setParts(null);
      return;
    }

    const tick = () => {
      const next = computeCountdownParts(revealAt, Date.now() + serverOffsetMs);
      setParts(next);

      if (next?.isReached && firedForRevealAtRef.current !== revealAt) {
        firedForRevealAtRef.current = revealAt;
        onRevealReachedRef.current?.();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [revealAt, serverOffsetMs]);

  return parts;
}
