"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { FestiveCard } from "@/components/shared/FestiveCard";
import type { AdminGameSummary } from "@/services/admin/game-config-service";
import type { ResetGameResult } from "@/services/admin/game-reset-service";

const RESET_PHRASE = "RESET CHRISTMAS WONDERLAND";

interface ResetApiEnvelope {
  readonly ok: boolean;
  readonly data?: ResetGameResult;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface ResetGameDialogProps {
  readonly onGameReset: (freshGame: AdminGameSummary) => void;
}

export function ResetGameDialog({ onGameReset }: ResetGameDialogProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  async function handleConfirmReset() {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessNotice(null);

    try {
      const response = await fetch("/api/admin/game/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: RESET_PHRASE,
        }),
      });

      const payload = (await response.json()) as ResetApiEnvelope;

      if (!response.ok || !payload.ok || !payload.data) {
        setErrorMessage(payload.error?.message ?? "Unable to reset the game right now.");
        setDialogOpen(false);
        return;
      }

      setDialogOpen(false);
      setSuccessNotice(
        "Christmas Wonderland has been completely reset! A fresh SETUP event is ready to configure."
      );
      onGameReset(payload.data.game);
      router.refresh();
    } catch {
      setErrorMessage("Network error while resetting Christmas Wonderland. Please try again.");
      setDialogOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FestiveCard
      as="section"
      ariaLabelledBy="danger-zone-reset-heading"
      className="border-crimson-glow/45 bg-gradient-to-b from-christmas-crimson/15 to-midnight-pine/90"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-[0.22em] text-crimson-glow uppercase">
            Event Lifecycle · Danger Zone
          </p>
          <h2
            id="danger-zone-reset-heading"
            className="font-christmas-display mt-1 text-2xl font-bold text-champagne-ivory"
          >
            Reset Christmas Wonderland
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-ivory">
            Permanently clear all participants, Secret Santa assignments, Christmas letters, and
            placed ornaments from the current event, and begin a brand-new gathering from scratch.
            Administrator accounts and luxury ornament designs are preserved.
          </p>
        </div>

        <button
          type="button"
          data-testid="open-reset-dialog-button"
          onClick={() => {
            setErrorMessage(null);
            setSuccessNotice(null);
            setDialogOpen(true);
          }}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-crimson-glow/75 bg-christmas-crimson px-5 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          Reset Event…
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          data-testid="reset-game-error"
          className="mt-4 rounded-xl border border-crimson-glow/60 bg-christmas-crimson/25 px-4 py-3 text-sm text-champagne-ivory"
        >
          {errorMessage}
        </div>
      )}

      {successNotice && (
        <div
          role="status"
          data-testid="reset-game-success"
          className="mt-4 rounded-xl border border-emerald-400/50 bg-evergreen-emerald/25 px-4 py-3 text-sm text-champagne-ivory"
        >
          {successNotice}
        </div>
      )}

      <ConfirmationDialog
        open={dialogOpen}
        title="Confirm Full Event Reset"
        description="This action cannot be undone. Every participant registration, Secret Santa pairing, private Christmas letter, and hanging ornament from the active event will be permanently deleted, and a fresh SETUP event will begin."
        confirmLabel="Reset Christmas Wonderland"
        cancelLabel="Cancel"
        tone="crimson"
        requiredPhrase={RESET_PHRASE}
        isSubmitting={isSubmitting}
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => setDialogOpen(false)}
      />
    </FestiveCard>
  );
}
