"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { MessagePreview } from "@/components/contributions/MessagePreview";
import {
  ALIAS_MAX_LENGTH,
  CHRISTMAS_WRITING_PROMPTS,
  MESSAGE_MAX_LENGTH,
} from "@/lib/contributions/validation";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import type {
  CreateContributionResponse,
  MyContributionResponse,
  OutgoingContributionSummary,
} from "@/services/contributions/contribution-service";

interface MyContributionApiResponse {
  readonly ok: boolean;
  readonly data?: MyContributionResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

interface SaveContributionApiResponse {
  readonly ok: boolean;
  readonly data?: CreateContributionResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface MessageEditorProps {
  readonly participantName: string;
  readonly recipientName?: string;
  readonly onContributionSaved?: (
    contribution: OutgoingContributionSummary,
    hasSubmitted: boolean
  ) => void;
  readonly onContinueToOrnament?: (contribution: OutgoingContributionSummary) => void;
}

export function MessageEditor({
  participantName,
  recipientName,
  onContributionSaved,
  onContinueToOrnament,
}: MessageEditorProps) {
  const [resolvedRecipient, setResolvedRecipient] = useState(recipientName ?? "");
  const [existingContribution, setExistingContribution] =
    useState<OutgoingContributionSummary | null>(null);
  const [canEdit, setCanEdit] = useState(true);
  const [messageContent, setMessageContent] = useState("");
  const [alias, setAlias] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const loadMyContribution = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await fetch("/api/contributions/me", {
        method: "GET",
        cache: "no-store",
        headers: {
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader(participantName),
        },
      });

      const payload = (await response.json()) as MyContributionApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        setLoadError(payload.error?.message ?? "Unable to load your Christmas letter workspace.");
        return;
      }

      setResolvedRecipient(payload.data.christmasChildName);
      setCanEdit(payload.data.canEdit);
      setExistingContribution(payload.data.contribution);

      if (payload.data.contribution) {
        setMessageContent(payload.data.contribution.messageContent);
        setAlias(payload.data.contribution.alias);
      }
    } catch {
      setLoadError("Could not connect to Christmas Wonderland to load your letter.");
    } finally {
      setIsLoading(false);
    }
  }, [participantName]);

  useEffect(() => {
    void loadMyContribution();
  }, [loadMyContribution]);

  function handleApplyPrompt(starter: string) {
    if (!canEdit || isSaving) {
      return;
    }
    setFormError(null);
    setSaveNotice(null);
    setMessageContent((prev) => {
      const trimmed = prev.trim();
      const next = trimmed.length === 0 ? starter : `${trimmed}\n\n${starter}`;
      return next.slice(0, MESSAGE_MAX_LENGTH);
    });
  }

  async function handleSaveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || isSaving) {
      return;
    }

    setFormError(null);
    setSaveNotice(null);

    const trimmedMessage = messageContent.trim();
    const trimmedAlias = alias.trim();

    if (trimmedMessage.length === 0) {
      setFormError("Please write a heartfelt Christmas message before saving.");
      return;
    }
    if (trimmedMessage.length > MESSAGE_MAX_LENGTH) {
      setFormError(`Your Christmas message must be ${MESSAGE_MAX_LENGTH} characters or fewer.`);
      return;
    }
    if (trimmedAlias.length === 0) {
      setFormError("Please enter a Secret Santa alias to sign your letter.");
      return;
    }
    if (trimmedAlias.length > ALIAS_MAX_LENGTH) {
      setFormError(`Your Secret Santa alias must be ${ALIAS_MAX_LENGTH} characters or fewer.`);
      return;
    }

    setIsSaving(true);
    try {
      const method = existingContribution ? "PATCH" : "POST";
      const response = await fetch("/api/contributions", {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          participantName,
          messageContent: trimmedMessage,
          alias: trimmedAlias,
          ...(existingContribution?.ornamentDesignId
            ? { ornamentDesignId: existingContribution.ornamentDesignId }
            : {}),
          submit: existingContribution?.submittedAt ? true : false,
        }),
      });

      const payload = (await response.json()) as SaveContributionApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        if (payload.error?.code === "REVEAL_ALREADY_STARTED") {
          setCanEdit(false);
        }
        setFormError(payload.error?.message ?? "Unable to save your Christmas letter right now.");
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

      setExistingContribution(summary);
      setMessageContent(summary.messageContent);
      setAlias(summary.alias);
      setSaveNotice(
        summary.submittedAt
          ? "Your Christmas letter changes have been saved to your ornament."
          : "Your Christmas letter draft has been safely saved."
      );
      onContributionSaved?.(summary, summary.submittedAt !== null);
    } catch {
      setFormError("Could not connect to Christmas Wonderland while saving your letter.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mt-5">
        <LoadingState
          title="Opening Your Writing Desk"
          description="Preparing your private Christmas parchment..."
          compact
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mt-5">
        <ErrorState
          title="Could Not Open Letter Editor"
          message={loadError}
          onRetry={() => void loadMyContribution()}
        />
      </div>
    );
  }

  const isLocked = !canEdit;
  const isAlreadySubmitted = existingContribution?.submittedAt !== null && !!existingContribution;

  return (
    <section
      data-testid="christmas-message-editor"
      aria-label="Christmas Letter Editor"
      className="mx-auto mt-5 max-w-2xl rounded-2xl border border-warm-gold/45 bg-midnight-pine/85 p-5 text-left shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-warm-gold/20 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-gold-shimmer uppercase">
            Secret Santa Letter
          </p>
          <h3 className="font-christmas-display mt-1 text-2xl font-bold text-champagne-ivory">
            Write for {resolvedRecipient}
          </h3>
          <p className="mt-1 text-xs text-muted-ivory">
            Craft a warm, secret Christmas message signed with your festive alias.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPreview((prev) => !prev)}
          aria-pressed={showPreview}
          className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/45 bg-pine-surface/80 px-3.5 py-2 text-xs font-semibold text-champagne-ivory transition hover:border-warm-gold hover:bg-pine-surface"
        >
          {showPreview ? "Back to Editor" : "Preview Parchment ✦"}
        </button>
      </div>

      {isLocked && (
        <div
          role="status"
          data-testid="contribution-locked-banner"
          className="mt-4 rounded-xl border border-warm-gold/45 bg-christmas-crimson/20 px-4 py-3 text-xs leading-relaxed text-champagne-ivory"
        >
          <p className="font-semibold text-gold-shimmer">
            Christmas Reveal Has Begun — Editing Is Locked
          </p>
          <p className="mt-1 text-muted-ivory">
            Messages and ornaments can no longer be modified after the scheduled reveal time.
          </p>
        </div>
      )}

      {showPreview ? (
        <div className="mt-5 space-y-4">
          <MessagePreview
            recipientName={resolvedRecipient}
            messageContent={messageContent}
            alias={alias}
          />
          {!isLocked && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/45 px-4 py-2 text-xs font-semibold text-champagne-ivory transition hover:bg-pine-surface/70"
              >
                Continue Writing
              </button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveDraft} className="mt-5 space-y-5" noValidate>
          {!isLocked && (
            <div>
              <p className="text-xs font-medium text-muted-ivory">
                Need inspiration? Tap a festive prompt:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CHRISTMAS_WRITING_PROMPTS.map((prompt) => (
                  <button
                    key={prompt.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleApplyPrompt(prompt.starter)}
                    className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-warm-gold/30 bg-pine-surface/65 px-3 py-1 text-xs font-medium text-champagne-ivory transition hover:border-warm-gold/75 hover:bg-pine-surface disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    + {prompt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="christmas-message-textarea"
                className="text-sm font-medium text-champagne-ivory"
              >
                Your Christmas Letter
              </label>
              <span
                data-testid="message-char-counter"
                className={`text-xs ${
                  messageContent.length > MESSAGE_MAX_LENGTH
                    ? "font-semibold text-crimson-glow"
                    : "text-muted-ivory"
                }`}
              >
                {messageContent.length} / {MESSAGE_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="christmas-message-textarea"
              name="messageContent"
              rows={6}
              maxLength={MESSAGE_MAX_LENGTH}
              disabled={isLocked || isSaving}
              value={messageContent}
              onChange={(event) => {
                setMessageContent(event.target.value);
                setFormError(null);
                setSaveNotice(null);
              }}
              placeholder={`Dear ${resolvedRecipient}, wishing you warmth, magic, and joy this Christmas...`}
              className="font-christmas-letter mt-2 w-full rounded-xl border border-warm-gold/40 bg-parchment-cream/95 px-4 py-3 text-sm leading-relaxed text-letter-ink placeholder:text-letter-ink/45 focus:border-warm-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="secret-santa-alias-input"
                className="text-sm font-medium text-champagne-ivory"
              >
                Secret Santa Alias (Signature)
              </label>
              <span
                data-testid="alias-char-counter"
                className={`text-xs ${
                  alias.length > ALIAS_MAX_LENGTH
                    ? "font-semibold text-crimson-glow"
                    : "text-muted-ivory"
                }`}
              >
                {alias.length} / {ALIAS_MAX_LENGTH}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-ivory">
              Your real name stays secret — {resolvedRecipient} will only see this playful holiday
              alias at reveal time.
            </p>
            <input
              id="secret-santa-alias-input"
              name="alias"
              type="text"
              maxLength={ALIAS_MAX_LENGTH}
              disabled={isLocked || isSaving}
              value={alias}
              onChange={(event) => {
                setAlias(event.target.value);
                setFormError(null);
                setSaveNotice(null);
              }}
              placeholder="e.g., Midnight Reindeer, Starlight Elf, Cocoa Fairy"
              className="mt-2 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm text-champagne-ivory placeholder:text-muted-ivory/50 focus:border-warm-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
            />
          </div>

          {formError && (
            <div
              role="alert"
              data-testid="message-editor-error"
              className="rounded-xl border border-crimson-glow/55 bg-christmas-crimson/20 px-4 py-3 text-xs text-champagne-ivory"
            >
              {formError}
            </div>
          )}

          {saveNotice && (
            <div
              role="status"
              data-testid="message-editor-success"
              className="rounded-xl border border-emerald-400/45 bg-evergreen-emerald/25 px-4 py-3 text-xs text-champagne-ivory"
            >
              {saveNotice}
            </div>
          )}

          {!isLocked && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/75 bg-christmas-crimson px-5 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving
                  ? "Saving..."
                  : isAlreadySubmitted
                    ? "Save Letter Changes"
                    : existingContribution
                      ? "Update Letter Draft"
                      : "Save Letter Draft"}
              </button>

              {existingContribution && onContinueToOrnament && (
                <button
                  type="button"
                  onClick={() => onContinueToOrnament(existingContribution)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/70 bg-warm-gold/15 px-5 py-2.5 text-sm font-semibold text-gold-shimmer transition hover:bg-warm-gold/25"
                >
                  {isAlreadySubmitted
                    ? "Change Ornament Design →"
                    : "Choose Ornament & Hang on Tree →"}
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </section>
  );
}
