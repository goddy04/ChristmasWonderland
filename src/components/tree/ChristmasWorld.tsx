"use client";

import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { TreeFallback2D } from "@/components/tree/TreeFallback2D";
import {
  detectWebGLSupport,
  useIsCompactViewport,
  usePrefersReducedMotion,
} from "@/lib/tree/webgl";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

const LazyChristmasWorld3DScene = dynamic(() => import("@/components/tree/ChristmasWorld3DScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#04100e] via-[#091f1b] to-[#061412]">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-warm-gold/30 border-t-warm-gold" />
        <p className="mt-3 text-xs font-semibold tracking-[0.2em] text-gold-shimmer uppercase">
          Illuminating 3D Tree...
        </p>
      </div>
    </div>
  ),
});

interface WebGLErrorBoundaryProps {
  readonly fallback: ReactNode;
  readonly children: ReactNode;
}

interface WebGLErrorBoundaryState {
  readonly hasError: boolean;
}

class WebGLErrorBoundary extends Component<WebGLErrorBoundaryProps, WebGLErrorBoundaryState> {
  public override state: WebGLErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Gracefully downgrade to 2D illustrated Christmas tree fallback
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface ChristmasWorldProps {
  readonly ornaments: readonly PublicTreeOrnamentDto[];
  readonly participantLimit: number | null;
  readonly highlightedOrnamentId?: string | null;
  readonly openingOrnamentId?: string | null;
  readonly isRevealAvailable?: boolean;
  readonly forceFallback2D?: boolean;
  readonly onSelectOrnament?: (ornament: PublicTreeOrnamentDto) => void;
  readonly className?: string;
}

export function ChristmasWorld({
  ornaments,
  participantLimit,
  highlightedOrnamentId = null,
  openingOrnamentId = null,
  isRevealAvailable = false,
  forceFallback2D = false,
  onSelectOrnament,
  className = "h-[460px] sm:h-[540px]",
}: ChristmasWorldProps) {
  const [webglReady, setWebglReady] = useState<boolean | null>(forceFallback2D ? false : null);
  const [contextLost, setContextLost] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const isCompact = useIsCompactViewport(768);

  useEffect(() => {
    if (forceFallback2D) {
      setWebglReady(false);
      return;
    }
    setWebglReady(detectWebGLSupport());
  }, [forceFallback2D]);

  const fallback2D = (
    <TreeFallback2D
      ornaments={ornaments}
      participantLimit={participantLimit}
      highlightedOrnamentId={highlightedOrnamentId}
      isRevealAvailable={isRevealAvailable}
      reducedMotion={reducedMotion}
      onSelectOrnament={onSelectOrnament}
    />
  );

  const shouldRender3D = webglReady === true && !contextLost && !forceFallback2D;

  return (
    <div
      data-testid="christmas-world-stage"
      className={`relative w-full overflow-hidden rounded-3xl border border-warm-gold/35 bg-midnight-pine shadow-[0_24px_64px_rgba(0,0,0,0.55)] ${className}`}
    >
      {shouldRender3D ? (
        <WebGLErrorBoundary fallback={fallback2D}>
          <LazyChristmasWorld3DScene
            ornaments={ornaments}
            participantLimit={participantLimit}
            highlightedOrnamentId={highlightedOrnamentId}
            openingOrnamentId={openingOrnamentId}
            isRevealAvailable={isRevealAvailable}
            reducedMotion={reducedMotion}
            isCompact={isCompact}
            onContextLost={() => setContextLost(true)}
            onSelectOrnament={onSelectOrnament}
          />
        </WebGLErrorBoundary>
      ) : (
        fallback2D
      )}

      {/* Subtle corner badge indicating ornament count & interaction hint */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-2">
        <span
          data-testid="tree-ornament-counter"
          className="rounded-full border border-warm-gold/40 bg-midnight-pine/80 px-3 py-1 text-xs font-semibold text-champagne-ivory backdrop-blur-md"
        >
          {ornaments.length}
          {participantLimit ? ` / ${participantLimit}` : ""} Ornaments Placed
        </span>
        {shouldRender3D && (
          <span className="hidden rounded-full border border-warm-gold/25 bg-midnight-pine/70 px-3 py-1 text-[11px] text-muted-ivory backdrop-blur-md sm:inline-flex">
            Drag to rotate · Scroll to zoom
          </span>
        )}
      </div>

      {/* Keyboard-Accessible Ornament Directory Strip */}
      {ornaments.length > 0 && (
        <div
          data-testid="accessible-ornament-strip"
          aria-label="Ornaments hanging on the Christmas tree"
          className="absolute inset-x-3 bottom-3 z-20 flex max-w-full items-center gap-2 overflow-x-auto rounded-2xl border border-warm-gold/30 bg-midnight-pine/82 px-3 py-2 backdrop-blur-md"
        >
          <span className="shrink-0 text-[11px] font-semibold tracking-wider text-gold-shimmer uppercase">
            On Tree:
          </span>
          {ornaments.map((ornament) => {
            const isHighlighted = highlightedOrnamentId === ornament.id;
            const canOpen = isHighlighted && isRevealAvailable;

            return (
              <button
                key={ornament.id}
                type="button"
                data-testid={`ornament-pill-${ornament.id}`}
                onClick={() => onSelectOrnament?.(ornament)}
                className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold ${
                  isHighlighted
                    ? "border-warm-gold bg-christmas-crimson text-gold-shimmer shadow-[0_0_16px_rgba(212,175,55,0.45)]"
                    : "border-warm-gold/35 bg-pine-surface/80 text-champagne-ivory hover:border-warm-gold"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: ornament.ornamentDesign.materialConfig.color }}
                />
                <span>{ornament.recipientName}</span>
                {canOpen && <span className="text-[10px]">✦ Open</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
