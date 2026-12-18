"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FestiveCard } from "@/components/shared/FestiveCard";
import {
  COMMON_TIMEZONES,
  formatDateTimeInZone,
  getDefaultBrowserTimeZone,
  isValidIanaTimeZone,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "@/lib/time/timezone";
import type { AdminGameSummary } from "@/services/admin/game-config-service";

const PARTICIPANT_PRESETS: readonly number[] = [3, 5, 8, 12];
const MIN_PARTICIPANTS = 3;
const MAX_PARTICIPANTS = 100;

interface ConfigureApiResponse {
  readonly ok: boolean;
  readonly data?: AdminGameSummary;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface GameConfigurationProps {
  readonly initialGame: AdminGameSummary;
  readonly onConfigured?: (updatedGame: AdminGameSummary) => void;
}

function getSuggestedFutureLocalInput(serverTimeIso: string, timeZone: string): string {
  const baseMs = Date.parse(serverTimeIso);
  const startMs = Number.isNaN(baseMs) ? Date.now() : baseMs;
  // Suggest 24 hours from server time, rounded cleanly to the start of the hour
  const suggestedDate = new Date(startMs + 24 * 60 * 60 * 1000);
  suggestedDate.setUTCMinutes(0, 0, 0);
  return utcIsoToLocalDateTimeInput(suggestedDate.toISOString(), timeZone);
}

function formatStatusLabel(status: AdminGameSummary["effectiveStatus"]): string {
  return status.replace(/_/g, " ");
}

export function GameConfiguration({ initialGame, onConfigured }: GameConfigurationProps) {
  const router = useRouter();
  const [game, setGame] = useState<AdminGameSummary>(initialGame);

  const [participantLimitInput, setParticipantLimitInput] = useState<string>(
    initialGame.participantLimit !== null ? String(initialGame.participantLimit) : "5"
  );
  const [adminTimezone, setAdminTimezone] = useState<string>(
    isValidIanaTimeZone(initialGame.adminTimezone) ? initialGame.adminTimezone : "UTC"
  );
  const [localRevealInput, setLocalRevealInput] = useState<string>(() => {
    if (initialGame.revealAt) {
      return utcIsoToLocalDateTimeInput(initialGame.revealAt, initialGame.adminTimezone);
    }
    return getSuggestedFutureLocalInput(initialGame.serverTime, initialGame.adminTimezone);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sync component view whenever Next.js router.refresh() delivers updated server state
  useEffect(() => {
    setGame(initialGame);
  }, [initialGame]);

  // When configuring a fresh SETUP game that defaulted to UTC, adopt the admin's browser timezone
  useEffect(() => {
    if (initialGame.status !== "SETUP" || initialGame.adminTimezone !== "UTC") {
      return;
    }

    const detected = getDefaultBrowserTimeZone();
    if (detected && detected !== "UTC") {
      setAdminTimezone(detected);
      setLocalRevealInput(getSuggestedFutureLocalInput(initialGame.serverTime, detected));
    }
  }, [initialGame.adminTimezone, initialGame.serverTime, initialGame.status]);

  const timezoneOptions = useMemo(() => {
    const set = new Set<string>(COMMON_TIMEZONES);
    if (isValidIanaTimeZone(adminTimezone)) {
      set.add(adminTimezone);
    }
    if (isValidIanaTimeZone(game.adminTimezone)) {
      set.add(game.adminTimezone);
    }
    return Array.from(set);
  }, [adminTimezone, game.adminTimezone]);

  const previewUtcIso = useMemo(() => {
    if (!localRevealInput || !isValidIanaTimeZone(adminTimezone)) {
      return null;
    }

    try {
      return localDateTimeToUtcIso(localRevealInput, adminTimezone);
    } catch {
      return null;
    }
  }, [localRevealInput, adminTimezone]);

  const isParticipantLimitLocked = game.assignmentsGenerated || game.isRevealAvailable;
  const isFormFullyLocked = game.isRevealAvailable;

  function handleTimezoneChange(nextTimezone: string) {
    setErrorMessage(null);
    setSuccessMessage(null);

    // Preserve the same underlying UTC instant when the admin switches display timezone
    if (previewUtcIso && isValidIanaTimeZone(nextTimezone)) {
      setLocalRevealInput(utcIsoToLocalDateTimeInput(previewUtcIso, nextTimezone));
    }
    setAdminTimezone(nextTimezone);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsedLimit = Number(participantLimitInput.trim());
    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < MIN_PARTICIPANTS ||
      parsedLimit > MAX_PARTICIPANTS
    ) {
      setErrorMessage(
        `Participant count must be a whole number between ${MIN_PARTICIPANTS} and ${MAX_PARTICIPANTS}.`
      );
      return;
    }

    if (!isValidIanaTimeZone(adminTimezone)) {
      setErrorMessage("Please select a valid timezone.");
      return;
    }

    if (!localRevealInput) {
      setErrorMessage("Please choose a reveal date and time.");
      return;
    }

    let revealAtUtcIso: string;
    try {
      revealAtUtcIso = localDateTimeToUtcIso(localRevealInput, adminTimezone);
    } catch {
      setErrorMessage("Please enter a valid reveal date and time.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/game/configure", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          participantLimit: parsedLimit,
          revealAt: revealAtUtcIso,
          adminTimezone,
        }),
      });

      const payload = (await response.json()) as ConfigureApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        setErrorMessage(
          payload.error?.message ?? "Unable to save game configuration. Please check your entries."
        );
        return;
      }

      const updated = payload.data;
      setGame(updated);
      onConfigured?.(updated);
      if (updated.participantLimit !== null) {
        setParticipantLimitInput(String(updated.participantLimit));
      }
      setAdminTimezone(updated.adminTimezone);
      if (updated.revealAt) {
        setLocalRevealInput(utcIsoToLocalDateTimeInput(updated.revealAt, updated.adminTimezone));
      }

      setSuccessMessage(
        updated.status === "REGISTRATION_OPEN"
          ? `Configuration saved. Registration is open for ${updated.participantLimit} participants.`
          : "Game configuration updated cleanly."
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving game configuration. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FestiveCard as="section" ariaLabelledBy="game-config-heading">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-warm-gold/20 pb-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.26em] text-gold-shimmer uppercase">
            Dynamic Event Setup
          </p>
          <h2
            id="game-config-heading"
            className="font-christmas-display mt-2 text-2xl font-bold text-champagne-ivory"
          >
            Game Configuration
          </h2>
          <p className="mt-1.5 text-sm text-muted-ivory">
            Choose any group size ({MIN_PARTICIPANTS}–{MAX_PARTICIPANTS} participants) and set the
            exact Christmas reveal moment. All participants unlock simultaneously using server UTC
            time.
          </p>
        </div>

        <span
          data-testid="game-status-badge"
          className="inline-flex items-center rounded-full border border-warm-gold/45 bg-midnight-pine/90 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
        >
          {formatStatusLabel(game.effectiveStatus)}
        </span>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-crimson-glow/75 bg-christmas-crimson/35 px-4 py-3 text-sm text-champagne-ivory"
        >
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="mt-5 rounded-xl border border-warm-gold/60 bg-evergreen-pine/80 px-4 py-3 text-sm text-champagne-ivory"
        >
          {successMessage}
        </div>
      ) : null}

      {isFormFullyLocked ? (
        <div className="mt-5 rounded-xl border border-warm-gold/40 bg-midnight-pine/80 px-4 py-3 text-sm text-muted-ivory">
          Christmas reveal has already started. Configuration is locked until you reset the game for
          a new event.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
        {/* Participant Count */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="participant-limit-input"
              className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
            >
              Total Participants ({MIN_PARTICIPANTS}–{MAX_PARTICIPANTS})
            </label>
            {isParticipantLimitLocked ? (
              <span className="text-xs font-medium text-muted-ivory">Locked after assignments</span>
            ) : (
              <span className="text-xs text-muted-ivory">
                Currently registered:{" "}
                <strong className="text-champagne-ivory">{game.registeredCount}</strong>
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <input
              id="participant-limit-input"
              name="participantLimit"
              type="number"
              inputMode="numeric"
              min={MIN_PARTICIPANTS}
              max={MAX_PARTICIPANTS}
              step={1}
              required
              disabled={isSubmitting || isParticipantLimitLocked}
              value={participantLimitInput}
              onChange={(event) => setParticipantLimitInput(event.target.value)}
              className="min-h-11 w-36 rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm font-medium text-champagne-ivory focus:border-warm-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center gap-2" aria-label="Quick group sizes">
              {PARTICIPANT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isSubmitting || isParticipantLimitLocked}
                  onClick={() => setParticipantLimitInput(String(preset))}
                  className={`min-h-9 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    participantLimitInput === String(preset)
                      ? "border-warm-gold bg-warm-gold/20 text-champagne-ivory"
                      : "border-warm-gold/30 bg-midnight-pine/70 text-muted-ivory hover:border-warm-gold/60 hover:text-champagne-ivory"
                  }`}
                >
                  {preset} people
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-ivory">
            Registration closes automatically and generates Secret Santa assignments the instant the
            final participant joins.
          </p>
        </div>

        {/* Timezone & Reveal Date/Time */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="admin-timezone-select"
              className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
            >
              Your Timezone (IANA)
            </label>
            <select
              id="admin-timezone-select"
              name="adminTimezone"
              disabled={isSubmitting || isFormFullyLocked}
              value={adminTimezone}
              onChange={(event) => handleTimezoneChange(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm text-champagne-ivory focus:border-warm-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted-ivory">
              Used to convert your chosen reveal time accurately into UTC.
            </p>
          </div>

          <div>
            <label
              htmlFor="reveal-datetime-input"
              className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
            >
              Christmas Reveal Date &amp; Time
            </label>
            <input
              id="reveal-datetime-input"
              name="revealDateTime"
              type="datetime-local"
              required
              disabled={isSubmitting || isFormFullyLocked}
              value={localRevealInput}
              onChange={(event) => setLocalRevealInput(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm text-champagne-ivory focus:border-warm-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            <p className="mt-1.5 text-xs text-muted-ivory">
              Ornaments stay sealed until the server reaches this instant.
            </p>
          </div>
        </div>

        {/* Live UTC Conversion Preview */}
        <div className="rounded-xl border border-warm-gold/25 bg-midnight-pine/75 p-4">
          <p className="text-xs font-semibold tracking-wider text-gold-shimmer uppercase">
            Reveal Time Confirmation Preview
          </p>
          {previewUtcIso ? (
            <dl className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-ivory">Selected Time ({adminTimezone})</dt>
                <dd
                  data-testid="reveal-preview-local"
                  className="mt-0.5 text-sm font-medium text-champagne-ivory"
                >
                  {formatDateTimeInZone(previewUtcIso, adminTimezone)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-ivory">Stored Canonical UTC</dt>
                <dd
                  data-testid="reveal-preview-utc"
                  className="mt-0.5 font-mono text-xs text-gold-shimmer"
                >
                  {previewUtcIso}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-xs text-muted-ivory">
              Choose a date, time, and timezone above to preview the exact UTC reveal timestamp.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-warm-gold/20 pt-5">
          <div className="text-xs text-muted-ivory">
            {game.revealAt ? (
              <span>
                Saved UTC Reveal:{" "}
                <strong className="font-mono text-champagne-ivory">{game.revealAt}</strong>
              </span>
            ) : (
              <span>Game has not been configured yet. Saving opens participant registration.</span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isFormFullyLocked}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/65 bg-christmas-crimson px-6 py-3 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            {isSubmitting
              ? "Saving Configuration..."
              : game.status === "SETUP"
                ? "Save Configuration & Open Registration"
                : "Update Game Configuration"}
          </button>
        </div>
      </form>
    </FestiveCard>
  );
}
