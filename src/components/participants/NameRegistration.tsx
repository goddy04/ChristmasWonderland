"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { FestiveCard } from "@/components/shared/FestiveCard";
import {
  clearStoredParticipantSession,
  loadStoredParticipantSession,
  saveStoredParticipantSession,
  type StoredParticipantSession,
} from "@/lib/participants/client-storage";
import {
  PARTICIPANT_NAME_MAX_LENGTH,
  PARTICIPANT_NAME_MIN_LENGTH,
  sanitizeParticipantDisplayName,
} from "@/lib/participants/name";
import { formatDateTimeInZone, getDefaultBrowserTimeZone } from "@/lib/time/timezone";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type { RegisterParticipantResult } from "@/services/participants/registration-service";

interface RegisterApiResponse {
  readonly ok: boolean;
  readonly data?: RegisterParticipantResult;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

interface PublicStatusApiResponse {
  readonly ok: boolean;
  readonly data?: PublicGameStatusResponse;
}

export interface NameRegistrationProps {
  readonly initialStatus: PublicGameStatusResponse;
}

function formatStatusBadge(status: PublicGameStatusResponse["effectiveStatus"]): string {
  return status.replace(/_/g, " ");
}

function computePercent(current: number, limit: number | null): number {
  if (!limit || limit <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((current / limit) * 100));
}

export function NameRegistration({ initialStatus }: NameRegistrationProps) {
  const [status, setStatus] = useState<PublicGameStatusResponse>(initialStatus);
  const [session, setSession] = useState<StoredParticipantSession | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [justRegisteredMessage, setJustRegisteredMessage] = useState<string | null>(null);
  const [viewerTimezone, setViewerTimezone] = useState<string>("UTC");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate persisted participant identity scoped strictly to the active gameId
  useEffect(() => {
    const restored = loadStoredParticipantSession(status.gameId);
    setSession(restored);
    setViewerTimezone(getDefaultBrowserTimeZone());
  }, [status.gameId]);

  // Refocus the name input once re-enabled after a duplicate-name conflict
  useEffect(() => {
    if (!isSubmitting && errorCode === "DUPLICATE_PARTICIPANT_NAME") {
      nameInputRef.current?.focus();
    }
  }, [isSubmitting, errorCode]);

  const refreshPublicStatus = useCallback(async () => {
    setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/game/status", {
        method: "GET",
        cache: "no-store",
      });
      const payload = (await response.json()) as PublicStatusApiResponse;
      if (response.ok && payload.ok && payload.data) {
        setStatus(payload.data);
      }
    } catch {
      setErrorMessage("Could not refresh event status right now. Please try again.");
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorCode(null);
    setJustRegisteredMessage(null);

    const cleaned = sanitizeParticipantDisplayName(nameInput);
    if (cleaned.length < PARTICIPANT_NAME_MIN_LENGTH) {
      setErrorMessage(
        `Please enter your name (at least ${PARTICIPANT_NAME_MIN_LENGTH} characters).`
      );
      setErrorCode("VALIDATION_ERROR");
      return;
    }

    if (cleaned.length > PARTICIPANT_NAME_MAX_LENGTH) {
      setErrorMessage(`Name cannot exceed ${PARTICIPANT_NAME_MAX_LENGTH} characters.`);
      setErrorCode("VALIDATION_ERROR");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/participants/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: cleaned }),
      });

      const payload = (await response.json()) as RegisterApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        const nextCode = payload.error?.code ?? null;
        setErrorCode(nextCode);
        setErrorMessage(
          payload.error?.message ?? "Unable to complete registration. Please check your name."
        );
        return;
      }

      const registered = payload.data;
      const nextSession: StoredParticipantSession = {
        gameId: registered.gameId,
        participantId: registered.participant.id,
        displayName: registered.participant.displayName,
      };

      saveStoredParticipantSession(nextSession);
      setSession(nextSession);
      setNameInput("");
      setJustRegisteredMessage(
        `Welcome to Christmas Wonderland, ${registered.participant.displayName}! Your spot is saved.`
      );
      setStatus((prev) => ({
        ...prev,
        gameId: registered.gameId,
        status: registered.gameStatus,
        effectiveStatus: registered.effectiveStatus,
        participantCount: registered.participantCount,
        participantLimit: registered.participantLimit,
      }));
    } catch {
      setErrorMessage("Network error while registering. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleRegisterAnother() {
    clearStoredParticipantSession();
    setSession(null);
    setJustRegisteredMessage(null);
    setErrorMessage(null);
    setErrorCode(null);
    setNameInput("");
  }

  const progressPercent = computePercent(status.participantCount, status.participantLimit);
  const spotsRemaining =
    status.participantLimit !== null
      ? Math.max(0, status.participantLimit - status.participantCount)
      : 0;
  const isRegistrationOpenWithSpots =
    status.status === "REGISTRATION_OPEN" &&
    status.participantLimit !== null &&
    status.participantCount < status.participantLimit;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* Live Event Progress Card */}
      <FestiveCard as="section" ariaLabelledBy="event-progress-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-gold/20 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
              Shared Secret Santa Gathering
            </p>
            <h2
              id="event-progress-heading"
              className="font-christmas-display mt-1 text-2xl font-semibold text-champagne-ivory"
            >
              Gathering Our Participants
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              data-testid="public-status-badge"
              className="inline-flex items-center rounded-full border border-warm-gold/45 bg-midnight-pine/90 px-3 py-1 text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
            >
              {formatStatusBadge(status.effectiveStatus)}
            </span>
            <button
              type="button"
              onClick={() => void refreshPublicStatus()}
              disabled={isRefreshing}
              className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-warm-gold/35 bg-midnight-pine/80 px-3 py-1 text-xs font-medium text-champagne-ivory transition hover:border-warm-gold hover:text-gold-shimmer disabled:opacity-60"
            >
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
            <p className="text-xs tracking-wider text-muted-ivory uppercase">Participants Joined</p>
            <p
              data-testid="public-participant-progress"
              className="mt-1.5 font-christmas-display text-2xl font-bold text-champagne-ivory"
            >
              {status.participantLimit !== null
                ? `${status.participantCount} of ${status.participantLimit}`
                : "Awaiting setup"}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-deep-emerald">
              <div
                className="h-full rounded-full bg-warm-gold transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-ivory">
              {status.participantLimit === null
                ? "Host has not opened registration yet."
                : spotsRemaining > 0
                  ? `${spotsRemaining} spot${spotsRemaining === 1 ? "" : "s"} remaining`
                  : "All configured spots are filled"}
            </p>
          </div>

          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
            <p className="text-xs tracking-wider text-muted-ivory uppercase">Christmas Reveal</p>
            <p className="mt-1.5 text-sm font-medium text-champagne-ivory">
              {status.revealAt
                ? formatDateTimeInZone(status.revealAt, viewerTimezone)
                : "Schedule coming soon"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-ivory">
              Ornaments stay warmly sealed until everyone unlocks their letters together.
            </p>
          </div>
        </div>
      </FestiveCard>

      {/* Primary Registration / Confirmation Card */}
      {status.status === "SETUP" ? (
        <FestiveCard as="section" ariaLabelledBy="setup-waiting-heading" className="text-center">
          <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
            Preparing the Tree
          </p>
          <h2
            id="setup-waiting-heading"
            className="font-christmas-display mt-2 text-2xl font-bold text-champagne-ivory"
          >
            Christmas Wonderland Is Being Prepared
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-ivory">
            Your host is configuring the participant count and Christmas reveal moment. Refresh in a
            moment once registration opens!
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshPublicStatus()}
              disabled={isRefreshing}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/65 bg-christmas-crimson px-6 py-2.5 text-sm font-semibold text-champagne-ivory shadow transition hover:bg-crimson-glow disabled:opacity-60"
            >
              {isRefreshing ? "Checking..." : "Check Again"}
            </button>
            <Link
              href="/admin/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/35 bg-midnight-pine/80 px-5 py-2.5 text-xs font-medium text-gold-shimmer transition hover:border-warm-gold hover:text-champagne-ivory"
            >
              Host Admin Login →
            </Link>
          </div>
        </FestiveCard>
      ) : session ? (
        <FestiveCard as="section" ariaLabelledBy="registered-welcome-heading">
          {justRegisteredMessage ? (
            <div
              role="status"
              className="mb-5 rounded-xl border border-warm-gold/60 bg-evergreen-pine/80 px-4 py-3 text-sm text-champagne-ivory"
            >
              {justRegisteredMessage}
            </div>
          ) : null}

          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
              You&apos;re on the Nice List
            </p>
            <h2
              id="registered-welcome-heading"
              className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
            >
              Welcome, {session.displayName}!
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-ivory">
              Your registration is safely saved in PostgreSQL. Once all{" "}
              <strong className="text-champagne-ivory">
                {status.participantLimit ?? status.participantCount}
              </strong>{" "}
              participants have joined, Secret Santa pairings will unlock for everyone.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 border-t border-warm-gold/20 pt-5">
            <button
              type="button"
              onClick={() => void refreshPublicStatus()}
              disabled={isRefreshing}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/60 bg-evergreen-pine px-5 py-2.5 text-sm font-semibold text-champagne-ivory transition hover:border-warm-gold hover:bg-emerald-velvet disabled:opacity-60"
            >
              {isRefreshing ? "Checking Progress..." : "Refresh Group Progress"}
            </button>

            {isRegistrationOpenWithSpots ? (
              <button
                type="button"
                onClick={handleRegisterAnother}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/35 bg-midnight-pine/80 px-5 py-2.5 text-xs font-medium text-gold-shimmer transition hover:border-warm-gold hover:text-champagne-ivory"
              >
                Register Another Participant
              </button>
            ) : null}
          </div>
        </FestiveCard>
      ) : isRegistrationOpenWithSpots ? (
        <FestiveCard as="section" ariaLabelledBy="join-secret-santa-heading">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
              Step 1 · Enter Your Name
            </p>
            <h2
              id="join-secret-santa-heading"
              className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
            >
              Join Christmas Wonderland
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-ivory">
              No password or account needed — simply enter the unique name your friends and family
              know you by.
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              data-testid={
                errorCode === "DUPLICATE_PARTICIPANT_NAME"
                  ? "duplicate-name-alert"
                  : "registration-error-alert"
              }
              className="mt-5 rounded-xl border border-crimson-glow/75 bg-christmas-crimson/35 px-4 py-3 text-sm text-champagne-ivory"
            >
              <p className="font-medium">{errorMessage}</p>
              {errorCode === "DUPLICATE_PARTICIPANT_NAME" ? (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-ivory">
                  Names are matched ignoring letter case and extra spaces (for example,{" "}
                  <span className="font-mono text-champagne-ivory">Godwin</span>,{" "}
                  <span className="font-mono text-champagne-ivory">godwin</span>, and{" "}
                  <span className="font-mono text-champagne-ivory">GODWIN</span> count as the same
                  name). Try adding a last initial or nickname, such as{" "}
                  <span className="font-medium text-gold-shimmer">Godwin K.</span>
                </p>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="participant-name-input"
                className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
              >
                Your Name
              </label>
              <input
                ref={nameInputRef}
                id="participant-name-input"
                name="name"
                type="text"
                autoComplete="name"
                minLength={PARTICIPANT_NAME_MIN_LENGTH}
                maxLength={PARTICIPANT_NAME_MAX_LENGTH}
                required
                disabled={isSubmitting}
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                placeholder="Enter your name (e.g. Clara)"
                className="mt-2 min-h-12 w-full rounded-xl border border-warm-gold/40 bg-midnight-pine/90 px-4 py-3 text-base text-champagne-ivory placeholder:text-muted-ivory/45 focus:border-warm-gold focus:outline-none disabled:opacity-60"
              />
              <p className="mt-2 text-xs text-muted-ivory">
                2–50 characters. Letters, numbers, spaces, apostrophes, hyphens, and periods are
                allowed.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl border border-warm-gold/65 bg-christmas-crimson px-6 py-3 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
            >
              {isSubmitting ? "Adding You to the Nice List..." : "Join Christmas Wonderland"}
            </button>
          </form>
        </FestiveCard>
      ) : (
        <FestiveCard
          as="section"
          ariaLabelledBy="registration-closed-heading"
          className="text-center"
        >
          <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
            Registration Complete
          </p>
          <h2
            id="registration-closed-heading"
            className="font-christmas-display mt-2 text-2xl font-bold text-champagne-ivory"
          >
            All Participant Spots Are Filled
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-ivory">
            This Christmas Wonderland group has reached its configured limit of{" "}
            <strong className="text-champagne-ivory">{status.participantLimit}</strong>{" "}
            participants, so new registrations are closed.
          </p>
        </FestiveCard>
      )}
    </div>
  );
}
