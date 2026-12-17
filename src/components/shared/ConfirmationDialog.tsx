"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface ConfirmationDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly tone?: "gold" | "crimson";
  readonly requiredPhrase?: string;
  readonly isSubmitting?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "gold",
  requiredPhrase,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const phraseInputId = useId();
  const [typedPhrase, setTypedPhrase] = useState("");
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const phraseInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setTypedPhrase("");
      return;
    }

    if (requiredPhrase) {
      phraseInputRef.current?.focus();
    } else {
      cancelButtonRef.current?.focus();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting, onCancel, requiredPhrase]);

  if (!open) {
    return null;
  }

  const phraseSatisfied = !requiredPhrase || typedPhrase.trim() === requiredPhrase;
  const confirmDisabled = isSubmitting || !phraseSatisfied;

  const confirmToneClasses =
    tone === "crimson"
      ? "border-warm-gold/60 bg-christmas-crimson text-champagne-ivory hover:bg-crimson-glow"
      : "border-gold-shimmer/75 bg-warm-gold text-midnight-pine hover:bg-gold-shimmer";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-pine/80 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="wonderland-glass w-full max-w-md rounded-2xl p-6 text-left shadow-2xl sm:p-7"
      >
        <h2 id={titleId} className="font-christmas-display text-2xl font-bold text-champagne-ivory">
          {title}
        </h2>
        <p id={descriptionId} className="mt-3 text-sm leading-relaxed text-muted-ivory">
          {description}
        </p>

        {requiredPhrase ? (
          <div className="mt-5">
            <label
              htmlFor={phraseInputId}
              className="block text-xs font-medium tracking-wide text-gold-shimmer"
            >
              Type <span className="font-mono font-semibold">{requiredPhrase}</span> to confirm:
            </label>
            <input
              ref={phraseInputRef}
              id={phraseInputId}
              type="text"
              value={typedPhrase}
              onChange={(event) => setTypedPhrase(event.target.value)}
              placeholder={requiredPhrase}
              autoComplete="off"
              className="mt-2 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-3.5 py-2.5 text-sm text-champagne-ivory placeholder:text-muted-ivory/45 focus:border-warm-gold focus:outline-none"
            />
          </div>
        ) : null}

        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/35 bg-midnight-pine/85 px-5 py-2.5 text-sm font-medium text-muted-ivory transition hover:border-warm-gold hover:text-champagne-ivory disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={onConfirm}
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-5 py-2.5 text-sm font-semibold shadow-lg transition disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold ${confirmToneClasses}`}
          >
            {isSubmitting ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
