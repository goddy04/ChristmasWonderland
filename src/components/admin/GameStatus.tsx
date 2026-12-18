"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { computeCountdownParts } from "@/lib/time/countdown";
import { formatDateTimeInZone } from "@/lib/time/timezone";
import type { AdminGameSummary } from "@/services/admin/game-config-service";

interface AdminGameApiResponse {
  readonly ok: boolean;
  readonly data?: AdminGameSummary;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface GameStatusProps {
  readonly game: AdminGameSummary;
  readonly shareBaseUrl: string;
  readonly onGameUpdated?: (updated: AdminGameSummary) => void;
}

const POLL_INTERVAL_MS = 15_000;

function formatStatusLabel(status: AdminGameSummary["effectiveStatus"]): string {
  return status.replace(/_/g, " ");
}

function getStageDescription(status: AdminGameSummary["effectiveStatus"]): string {
  switch (status) {
    case "SETUP":
      return "Configure participant count and reveal time below to open registration.";
    case "REGISTRATION_OPEN":
      return "Registration is open. Share the link below so participants can join.";
    case "ASSIGNMENTS_GENERATED":
      return "All participants have joined and Secret Santa pairings are ready for letter writing.";
    case "CONTRIBUTIONS_IN_PROGRESS":
      return "Participants are writing Christmas letters and placing ornaments on the shared tree.";
    case "READY_FOR_REVEAL":
      return "All ornaments are hung! Letters will unlock automatically at the reveal moment.";
    case "REVEAL_AVAILABLE":
      return "Christmas reveal is live! Each participant can open their own personal ornament.";
    case "RESET":
      return "This game has been reset.";
  }
}

function computeProgressPercent(current: number, total: number | null): number {
  if (!total || total <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((current / total) * 100));
}

export function GameStatus({ game, shareBaseUrl, onGameUpdated }: GameStatusProps) {
  const [resolvedShareUrl, setResolvedShareUrl] = useState<string>(shareBaseUrl);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Calibrate local tick clock against authoritative serverTime so countdown matches server UTC
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(() => {
    const parsed = Date.parse(game.serverTime);
    return Number.isNaN(parsed) ? 0 : parsed - Date.now();
  });
  const [calibratedNowMs, setCalibratedNowMs] = useState<number>(() => {
    const parsed = Date.parse(game.serverTime);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  });

  useEffect(() => {
    const parsed = Date.parse(game.serverTime);
    if (!Number.isNaN(parsed)) {
      const nextOffset = parsed - Date.now();
      setServerOffsetMs(nextOffset);
      setCalibratedNowMs(parsed);
    }
  }, [game.serverTime]);

  useEffect(() => {
    if (!game.revealAt) {
      return;
    }

    const timer = window.setInterval(() => {
      setCalibratedNowMs(Date.now() + serverOffsetMs);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [game.revealAt, serverOffsetMs]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setResolvedShareUrl(`${window.location.origin}/`);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    setIsRefreshing(true);
    setRefreshError(null);

    try {
      const response = await fetch("/api/admin/game", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const payload = (await response.json()) as AdminGameApiResponse;
      if (!response.ok || !payload.ok || !payload.data) {
        setRefreshError(payload.error?.message ?? "Unable to refresh game status.");
        return;
      }

      onGameUpdated?.(payload.data);
    } catch {
      setRefreshError("Network error while refreshing live status.");
    } finally {
      setIsRefreshing(false);
    }
  }, [onGameUpdated]);

  // Visibility-aware periodic status refresh
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void refreshStatus();
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [refreshStatus]);

  const countdown = useMemo(
    () => computeCountdownParts(game.revealAt, calibratedNowMs),
    [game.revealAt, calibratedNowMs]
  );

  const registrationPercent = computeProgressPercent(game.registeredCount, game.participantLimit);
  const contributionPercent = computeProgressPercent(
    game.completedContributionsCount,
    game.participantLimit
  );

  async function handleCopyShareLink() {
    setCopyFeedback(null);

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolvedShareUrl);
        setCopyFeedback("Participant link copied to clipboard.");
      } else {
        setCopyFeedback("Copy the participant URL manually from the field.");
      }
    } catch {
      setCopyFeedback("Clipboard access blocked — please copy the URL from the field.");
    }
  }

  return (
    <FestiveCard as="section" ariaLabelledBy="admin-game-status-heading">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-warm-gold/20 pb-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.26em] text-gold-shimmer uppercase">
            Live Aggregate Overview
          </p>
          <h2
            id="admin-game-status-heading"
            className="font-christmas-display mt-2 text-2xl font-bold text-champagne-ivory"
          >
            Event Progress &amp; Shareable Link
          </h2>
          <p className="mt-1.5 text-sm text-muted-ivory">
            {getStageDescription(game.effectiveStatus)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            data-testid="admin-status-pill"
            className="inline-flex items-center rounded-full border border-warm-gold/45 bg-midnight-pine/90 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
          >
            {formatStatusLabel(game.effectiveStatus)}
          </span>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            disabled={isRefreshing}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-warm-gold/40 bg-midnight-pine/80 px-3.5 py-1.5 text-xs font-medium text-champagne-ivory transition hover:border-warm-gold hover:text-gold-shimmer disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRefreshing ? "Refreshing..." : "Refresh Status"}
          </button>
        </div>
      </div>

      {refreshError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-crimson-glow/75 bg-christmas-crimson/35 px-4 py-2.5 text-xs text-champagne-ivory"
        >
          {refreshError}
        </div>
      ) : null}

      {/* Aggregate Progress Cards */}
      <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Registrations */}
        <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
          <dt className="text-xs tracking-wider text-muted-ivory uppercase">
            Registered Participants
          </dt>
          <dd
            data-testid="metric-registered"
            className="mt-2 font-christmas-display text-2xl font-bold text-champagne-ivory"
          >
            {game.participantLimit !== null
              ? `${game.registeredCount} / ${game.participantLimit}`
              : "Not configured"}
          </dd>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-deep-emerald">
            <div
              className="h-full rounded-full bg-warm-gold transition-all duration-300"
              style={{ width: `${registrationPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-ivory">
            {game.participantLimit !== null
              ? `${registrationPercent}% of configured group`
              : "Set participant count below"}
          </p>
        </div>

        {/* Secret Santa Assignments */}
        <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
          <dt className="text-xs tracking-wider text-muted-ivory uppercase">
            Secret Santa Pairings
          </dt>
          <dd
            data-testid="metric-assignments"
            className="mt-2 font-christmas-display text-2xl font-bold text-champagne-ivory"
          >
            {game.assignmentsGenerated ? "Generated" : "Pending"}
          </dd>
          <p className="mt-3 text-xs leading-relaxed text-muted-ivory">
            {game.assignmentsGenerated
              ? "Private 1-to-1 pairings are sealed in PostgreSQL."
              : "Auto-generated the moment the final slot fills."}
          </p>
        </div>

        {/* Contributions / Ornaments */}
        <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
          <dt className="text-xs tracking-wider text-muted-ivory uppercase">Ornaments Placed</dt>
          <dd
            data-testid="metric-contributions"
            className="mt-2 font-christmas-display text-2xl font-bold text-champagne-ivory"
          >
            {game.participantLimit !== null
              ? `${game.completedContributionsCount} / ${game.participantLimit}`
              : "0"}
          </dd>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-deep-emerald">
            <div
              className="h-full rounded-full bg-gold-shimmer transition-all duration-300"
              style={{ width: `${contributionPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-ivory">
            {game.draftContributionsCount > 0
              ? `${game.draftContributionsCount} draft letter(s) in progress`
              : "Completed letters & ornaments on tree"}
          </p>
        </div>

        {/* Reveal Countdown */}
        <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
          <dt className="text-xs tracking-wider text-muted-ivory uppercase">Reveal Countdown</dt>
          <dd
            data-testid="metric-countdown"
            className="mt-2 font-mono text-lg font-semibold text-gold-shimmer"
          >
            {game.isRevealAvailable
              ? "Reveal Active"
              : countdown
                ? countdown.isReached
                  ? "Awaiting Assignments"
                  : countdown.formatted
                : "Not scheduled"}
          </dd>
          <p className="mt-2 text-xs text-muted-ivory">
            {game.revealAt
              ? formatDateTimeInZone(game.revealAt, game.adminTimezone)
              : "Schedule reveal time below"}
          </p>
          {game.revealAt ? (
            <p className="mt-1 font-mono text-[11px] text-muted-ivory/75">UTC: {game.revealAt}</p>
          ) : null}
        </div>
      </dl>

      {/* Shareable Participant Link Panel */}
      <div className="mt-6 rounded-xl border border-warm-gold/30 bg-midnight-pine/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-shimmer uppercase">
              Shareable Participant Link
            </p>
            <p className="mt-1 text-xs text-muted-ivory">
              Send this link to your group so everyone can register by name and join the shared
              Christmas tree.
            </p>
          </div>
          <span className="rounded-full border border-warm-gold/30 bg-deep-emerald/80 px-3 py-1 text-[11px] font-medium text-muted-ivory">
            Privacy Protected · No Private Letters Shown
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            aria-label="Shareable participant link"
            value={resolvedShareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="min-h-11 flex-1 rounded-xl border border-warm-gold/35 bg-deep-emerald/85 px-4 py-2.5 font-mono text-xs text-champagne-ivory focus:border-warm-gold focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/65 bg-christmas-crimson px-5 py-2.5 text-xs font-semibold text-champagne-ivory shadow transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
            >
              Copy Participant Link
            </button>
            <a
              href={resolvedShareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/40 bg-midnight-pine px-4 py-2.5 text-xs font-medium text-gold-shimmer transition hover:border-warm-gold hover:text-champagne-ivory"
            >
              Open Page ↗
            </a>
          </div>
        </div>

        {copyFeedback ? (
          <p role="status" className="mt-2.5 text-xs font-medium text-gold-shimmer">
            {copyFeedback}
          </p>
        ) : null}

        {game.status === "SETUP" ? (
          <p className="mt-2.5 text-xs text-muted-ivory">
            Tip: Save your participant count and reveal date in{" "}
            <strong className="text-champagne-ivory">Game Configuration</strong> below to open
            registration before sharing.
          </p>
        ) : null}
      </div>
    </FestiveCard>
  );
}
