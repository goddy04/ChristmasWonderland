"use client";

import { useState } from "react";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { LoadingState } from "@/components/shared/LoadingState";

type PreviewMode = "idle" | "loading" | "error";

export function FoundationShowcase() {
  const [previewMode, setPreviewMode] = useState<PreviewMode>("idle");
  const [standardDialogOpen, setStandardDialogOpen] = useState(false);
  const [destructiveDialogOpen, setDestructiveDialogOpen] = useState(false);
  const [lastInteraction, setLastInteraction] = useState<string>(
    "Use the controls above to verify the shared UI states and accessible dialogs."
  );

  return (
    <FestiveCard as="section" ariaLabelledBy="shared-ui-heading" className="mb-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-warm-gold/20 pb-4">
        <h2
          id="shared-ui-heading"
          className="font-christmas-display text-2xl font-semibold text-gold-shimmer"
        >
          Shared Festive UI Primitives
        </h2>
        <span className="rounded-full border border-warm-gold/40 bg-emerald-velvet px-3 py-1 text-xs font-medium tracking-wide text-champagne-ivory">
          Interactive Foundation
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            setPreviewMode((prev) => (prev === "loading" ? "idle" : "loading"));
            setLastInteraction("Toggled LoadingState preview.");
          }}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/45 bg-midnight-pine/80 px-4 py-2.5 text-sm font-medium text-champagne-ivory transition hover:border-warm-gold hover:text-gold-shimmer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          {previewMode === "loading" ? "Hide LoadingState" : "Preview LoadingState"}
        </button>

        <button
          type="button"
          onClick={() => {
            setPreviewMode((prev) => (prev === "error" ? "idle" : "error"));
            setLastInteraction("Toggled ErrorState preview.");
          }}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/45 bg-midnight-pine/80 px-4 py-2.5 text-sm font-medium text-champagne-ivory transition hover:border-warm-gold hover:text-gold-shimmer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          {previewMode === "error" ? "Hide ErrorState" : "Preview ErrorState"}
        </button>

        <button
          type="button"
          onClick={() => setStandardDialogOpen(true)}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/55 bg-warm-gold px-4 py-2.5 text-sm font-semibold text-midnight-pine transition hover:bg-gold-shimmer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          Open ConfirmationDialog
        </button>

        <button
          type="button"
          onClick={() => setDestructiveDialogOpen(true)}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/55 bg-christmas-crimson px-4 py-2.5 text-sm font-semibold text-champagne-ivory transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          Open Phrase-Gated Dialog
        </button>
      </div>

      <p
        aria-live="polite"
        className="mt-4 rounded-xl border border-warm-gold/20 bg-midnight-pine/60 px-4 py-2.5 text-xs text-muted-ivory"
      >
        Status: <span className="text-champagne-ivory">{lastInteraction}</span>
      </p>

      {previewMode === "loading" ? (
        <div className="mt-5">
          <LoadingState
            compact
            title="Synchronizing Shared Christmas Tree..."
            description="Verifying reduced-motion-safe festive loading indicator and polite status announcement."
          />
        </div>
      ) : null}

      {previewMode === "error" ? (
        <div className="mt-5">
          <ErrorState
            title="Connection Interrupted"
            message="This verifies the reusable ErrorState component with a working recovery callback."
            code="NETWORK_RETRY_PREVIEW"
            retryLabel="Recover State"
            onRetry={() => {
              setPreviewMode("idle");
              setLastInteraction("Recovered cleanly from ErrorState via Retry action.");
            }}
          />
        </div>
      ) : null}

      <ConfirmationDialog
        open={standardDialogOpen}
        title="Confirm Festive Action"
        description="This verifies the reusable ConfirmationDialog modal with Escape-key closing, backdrop dismissal, and accessible keyboard focus."
        confirmLabel="Confirm Action"
        onConfirm={() => {
          setStandardDialogOpen(false);
          setLastInteraction("Confirmed standard ConfirmationDialog.");
        }}
        onCancel={() => {
          setStandardDialogOpen(false);
          setLastInteraction("Cancelled standard ConfirmationDialog.");
        }}
      />

      <ConfirmationDialog
        open={destructiveDialogOpen}
        title="Confirm Phrase-Gated Action"
        description="Destructive administrator operations (such as future game resets) require typing an explicit confirmation phrase before confirming."
        confirmLabel="Confirm Reset Pattern"
        tone="crimson"
        requiredPhrase="CONFIRM"
        onConfirm={() => {
          setDestructiveDialogOpen(false);
          setLastInteraction("Confirmed phrase-gated ConfirmationDialog after matching CONFIRM.");
        }}
        onCancel={() => {
          setDestructiveDialogOpen(false);
          setLastInteraction("Cancelled phrase-gated ConfirmationDialog.");
        }}
      />
    </FestiveCard>
  );
}
