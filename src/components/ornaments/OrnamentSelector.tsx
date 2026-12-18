"use client";

import { useCallback, useEffect, useState } from "react";
import { OrnamentArtwork } from "@/components/ornaments/OrnamentArtwork";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import type {
  CreateContributionResponse,
  OutgoingContributionSummary,
} from "@/services/contributions/contribution-service";
import type {
  OrnamentCatalogResponse,
  OrnamentDesignDto,
} from "@/services/ornaments/ornament-service";

interface DesignsApiResponse {
  readonly ok: boolean;
  readonly data?: OrnamentCatalogResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

interface ContributionSubmitApiResponse {
  readonly ok: boolean;
  readonly data?: CreateContributionResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface OrnamentSelectorProps {
  readonly participantName: string;
  readonly recipientName: string;
  readonly initialDesignId?: string | null;
  readonly isAlreadySubmitted?: boolean;
  readonly canEdit?: boolean;
  readonly onBackToLetter?: () => void;
  readonly onOrnamentPlaced?: (
    contribution: OutgoingContributionSummary,
    gameStatus: string
  ) => void;
}

export function OrnamentSelector({
  participantName,
  recipientName,
  initialDesignId = null,
  isAlreadySubmitted = false,
  canEdit = true,
  onBackToLetter,
  onOrnamentPlaced,
}: OrnamentSelectorProps) {
  const [designs, setDesigns] = useState<readonly OrnamentDesignDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialDesignId);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedMessage, setPlacedMessage] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(initialDesignId);
  }, [initialDesignId]);

  const loadDesigns = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await fetch("/api/ornaments/designs", {
        method: "GET",
        cache: "no-store",
      });
      const payload = (await response.json()) as DesignsApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        setLoadError(payload.error?.message ?? "Unable to load our luxury ornament collection.");
        return;
      }

      setDesigns(payload.data.designs);
      setSelectedId((prev) => prev ?? payload.data?.designs[0]?.id ?? null);
    } catch {
      setLoadError("Could not connect to Christmas Wonderland to fetch ornament designs.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDesigns();
  }, [loadDesigns]);

  async function handleHangOrnament() {
    if (!canEdit || isSubmitting || !selectedId) {
      return;
    }

    setSubmitError(null);
    setPlacedMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName,
          ornamentDesignId: selectedId,
          submit: true,
        }),
      });

      const payload = (await response.json()) as ContributionSubmitApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        setSubmitError(
          payload.error?.message ?? "Unable to hang your ornament on the tree right now."
        );
        return;
      }

      const saved = payload.data.contribution;
      const summary: OutgoingContributionSummary = {
        id: saved.id,
        messageContent: saved.messageContent,
        alias: saved.alias,
        ornamentDesignId: saved.ornamentDesignId,
        treeSlotIndex: saved.treeSlotIndex,
        submittedAt: saved.submittedAt,
        updatedAt: saved.updatedAt,
      };

      setPlacedMessage(
        isAlreadySubmitted
          ? `Your updated ornament for ${recipientName} is now shimmering on the shared tree!`
          : `Your ornament for ${recipientName} is now hanging on the shared Christmas tree!`
      );
      onOrnamentPlaced?.(summary, payload.data.gameStatus);
    } catch {
      setSubmitError("Could not connect to Christmas Wonderland while placing your ornament.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mt-5">
        <LoadingState
          title="Opening Ornament Boutique"
          description="Unwrapping our handcrafted luxury ornament collection..."
          compact
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mt-5">
        <ErrorState
          title="Ornament Collection Unavailable"
          message={loadError}
          onRetry={() => void loadDesigns()}
        />
      </div>
    );
  }

  const activeDesign = designs.find((d) => d.id === selectedId) ?? designs[0] ?? null;

  return (
    <section
      data-testid="ornament-selector"
      aria-label="Luxury Ornament Selector"
      className="mx-auto mt-5 max-w-3xl rounded-2xl border border-warm-gold/45 bg-midnight-pine/90 p-5 text-left shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-warm-gold/20 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-gold-shimmer uppercase">
            Luxury Ornament Collection
          </p>
          <h3 className="font-christmas-display mt-1 text-2xl font-bold text-champagne-ivory">
            Choose an Ornament for {recipientName}
          </h3>
          <p className="mt-1 text-xs text-muted-ivory">
            Only <strong className="text-champagne-ivory">{recipientName}&apos;s</strong> name will
            appear on the shared Christmas tree — your letter and identity stay sealed until
            Christmas reveal.
          </p>
        </div>

        {onBackToLetter && (
          <button
            type="button"
            onClick={onBackToLetter}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/40 bg-pine-surface/75 px-3.5 py-2 text-xs font-semibold text-champagne-ivory transition hover:border-warm-gold"
          >
            ← Edit Letter
          </button>
        )}
      </div>

      {/* Live Preview Banner showing Recipient Nameplate */}
      {activeDesign && (
        <div
          data-testid="ornament-selected-preview"
          className="mt-5 flex flex-col items-center gap-4 rounded-2xl border border-warm-gold/40 bg-gradient-to-r from-pine-surface/80 via-midnight-pine/90 to-pine-surface/80 p-4 sm:flex-row sm:px-6"
        >
          <div className="flex shrink-0 flex-col items-center">
            <OrnamentArtwork materialConfig={activeDesign.materialConfig} size={86} />
            <span
              data-testid="ornament-recipient-nameplate"
              className="mt-1 inline-flex items-center rounded-full border border-warm-gold/60 bg-midnight-pine/95 px-3 py-0.5 text-xs font-semibold text-gold-shimmer shadow"
            >
              For {recipientName}
            </span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-gold-shimmer uppercase">
              Selected Design
            </p>
            <h4 className="font-christmas-display mt-1 text-xl font-bold text-champagne-ivory">
              {activeDesign.name}
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-ivory">
              {activeDesign.description}
            </p>
          </div>
        </div>
      )}

      {/* 8-Design Interactive Gallery */}
      <div
        role="radiogroup"
        aria-label="Available Christmas Ornament Designs"
        className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {designs.map((design) => {
          const isSelected = design.id === selectedId;
          return (
            <button
              key={design.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-testid={`ornament-option-${design.id}`}
              disabled={!canEdit || isSubmitting}
              onClick={() => {
                setSelectedId(design.id);
                setSubmitError(null);
                setPlacedMessage(null);
              }}
              className={`group flex cursor-pointer flex-col items-center rounded-2xl border p-3 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold disabled:cursor-not-allowed disabled:opacity-65 ${
                isSelected
                  ? "border-warm-gold bg-warm-gold/15 shadow-[0_0_24px_rgba(212,175,55,0.28)]"
                  : "border-warm-gold/25 bg-pine-surface/55 hover:border-warm-gold/60 hover:bg-pine-surface/85"
              }`}
            >
              <OrnamentArtwork
                materialConfig={design.materialConfig}
                size={68}
                className="transition-transform duration-300 group-hover:scale-105"
              />
              <span className="mt-2 line-clamp-2 text-xs font-semibold text-champagne-ivory">
                {design.name}
              </span>
              {isSelected && (
                <span className="mt-1 text-[10px] font-bold tracking-widest text-gold-shimmer uppercase">
                  Selected ✦
                </span>
              )}
            </button>
          );
        })}
      </div>

      {submitError && (
        <div
          role="alert"
          data-testid="ornament-selector-error"
          className="mt-4 rounded-xl border border-crimson-glow/55 bg-christmas-crimson/20 px-4 py-3 text-xs text-champagne-ivory"
        >
          {submitError}
        </div>
      )}

      {placedMessage && (
        <div
          role="status"
          data-testid="ornament-placed-confirmation"
          className="mt-4 rounded-xl border border-emerald-400/45 bg-evergreen-emerald/25 px-4 py-3 text-xs text-champagne-ivory"
        >
          {placedMessage}
        </div>
      )}

      {canEdit && (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-warm-gold/20 pt-4">
          <button
            type="button"
            disabled={!selectedId || isSubmitting}
            onClick={() => void handleHangOrnament()}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/80 bg-christmas-crimson px-6 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? "Hanging Ornament..."
              : isAlreadySubmitted
                ? "Update Ornament on Tree ✦"
                : `Hang Ornament for ${recipientName} ✦`}
          </button>
        </div>
      )}
    </section>
  );
}
