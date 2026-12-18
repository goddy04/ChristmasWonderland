"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AssignmentReveal } from "@/components/participants/AssignmentReveal";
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
import type {
  IdentifyParticipantResult,
  RegisterParticipantResult,
} from "@/services/participants/registration-service";

type EntryMode = "register" | "identify";

interface RegisterApiResponse {
  readonly ok: boolean;
  readonly data?: RegisterParticipantResult;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

interface IdentifyApiResponse {
  readonly ok: boolean;
  readonly data?: IdentifyParticipantResult;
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
  readonly externalStatus?: PublicGameStatusResponse;
  readonly disableInternalPolling?: boolean;
  readonly onSessionChange?: (session: StoredParticipantSession | null) => void;
  readonly onOrnamentPlaced?: () => void;
  readonly onGameDataUpdated?: () => void;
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

const STATUS_POLL_INTERVAL_MS = 5_000;

export function NameRegistration({
  initialStatus,
  externalStatus,
  disableInternalPolling = false,
  onSessionChange,
  onOrnamentPlaced,
  onGameDataUpdated,
}: NameRegistrationProps) {
  const [status, setStatus] = useState<PublicGameStatusResponse>(externalStatus ?? initialStatus);
  const [session, setSession] = useState<StoredParticipantSession | null>(null);
  const [entryMode, setEntryMode] = useState<EntryMode>("register");
  const [nameInput, setNameInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isReturningSession, setIsReturningSession] = useState(false);
  const [viewerTimezone, setViewerTimezone] = useState<string>("UTC");
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const onSessionChangeRef = useRef(onSessionChange);

  useEffect(() => {
    onSessionChangeRef.current = onSessionChange;
  }, [onSessionChange]);

  const isRegistrationClosed = status.status !== "SETUP" && status.status !== "REGISTRATION_OPEN";
  const isRegistrationOpenWithSpots =
    status.status === "REGISTRATION_OPEN" &&
    status.participantLimit !== null &&
    status.participantCount < status.participantLimit;

  const activeMode: EntryMode = isRegistrationOpenWithSpots ? entryMode : "identify";

  // Keep synced when parent WonderlandExperience supplies live polled status
  useEffect(() => {
    if (externalStatus) {
      setStatus(externalStatus);
    }
  }, [externalStatus]);

  // Hydrate persisted participant identity scoped strictly to the active gameId
  useEffect(() => {
    const restored = loadStoredParticipantSession(status.gameId);
    setSession(restored);
    onSessionChangeRef.current?.(restored);
    setViewerTimezone(getDefaultBrowserTimeZone());
  }, [status.gameId]);

  // Notify parent when session updates
  const updateSession = useCallback((next: StoredParticipantSession | null) => {
    setSession(next);
    onSessionChangeRef.current?.(next);
  }, []);

  // Refocus the name input once re-enabled after a duplicate-name conflict
  useEffect(() => {
    if (!isSubmitting && errorCode === "DUPLICATE_PARTICIPANT_NAME") {
      nameInputRef.current?.focus();
    }
  }, [isSubmitting, errorCode]);

  const refreshPublicStatus = useCallback(async (preserveError = false) => {
    setIsRefreshing(true);
    if (!preserveError) {
      setErrorMessage(null);
      setErrorCode(null);
    }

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
      if (!preserveError) {
        setErrorMessage("Could not refresh event status right now. Please try again.");
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Live visibility-aware sync while waiting for final participants so all open tabs
  // automatically transition into the post-registration flow the moment closure triggers.
  useEffect(() => {
    if (disableInternalPolling || status.status !== "REGISTRATION_OPEN") {
      return;
    }

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void refreshPublicStatus(true);
    }, STATUS_POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [disableInternalPolling, refreshPublicStatus, status.status]);

  function switchMode(nextMode: EntryMode, preserveInput = false) {
    setEntryMode(nextMode);
    setErrorMessage(null);
    setErrorCode(null);
    setStatusBanner(null);
    if (!preserveInput) {
      setNameInput("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorCode(null);
    setStatusBanner(null);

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
      if (activeMode === "register") {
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
          // Immediately sync UI into post-registration mode when another user just closed registration
          if (nextCode === "REGISTRATION_CLOSED") {
            void refreshPublicStatus(true);
          }
          return;
        }

        const registered = payload.data;
        const nextSession: StoredParticipantSession = {
          gameId: registered.gameId,
          participantId: registered.participant.id,
          displayName: registered.participant.displayName,
        };

        saveStoredParticipantSession(nextSession);
        updateSession(nextSession);
        setIsReturningSession(false);
        setNameInput("");
        setStatusBanner(
          registered.registrationClosed
            ? `Welcome, ${registered.participant.displayName}! You filled the final spot — registration is now automatically closed for all ${registered.participantLimit} participants.`
            : `Welcome to Christmas Wonderland, ${registered.participant.displayName}! Your spot is saved.`
        );
        setStatus((prev) => ({
          ...prev,
          gameId: registered.gameId,
          status: registered.gameStatus,
          effectiveStatus: registered.effectiveStatus,
          participantCount: registered.participantCount,
          participantLimit: registered.participantLimit,
        }));
        onGameDataUpdated?.();
      } else {
        const response = await fetch("/api/participants/identify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name: cleaned }),
        });

        const payload = (await response.json()) as IdentifyApiResponse;

        if (!response.ok || !payload.ok || !payload.data) {
          setErrorCode(payload.error?.code ?? null);
          setErrorMessage(
            payload.error?.message ?? "We couldn't find that name in this event. Check spelling."
          );
          return;
        }

        const identified = payload.data;
        const nextSession: StoredParticipantSession = {
          gameId: identified.gameId,
          participantId: identified.participant.id,
          displayName: identified.participant.displayName,
        };

        saveStoredParticipantSession(nextSession);
        updateSession(nextSession);
        setIsReturningSession(true);
        setNameInput("");
        setStatusBanner(
          `Welcome back, ${identified.participant.displayName}! Your registration has been restored.`
        );
        setStatus((prev) => ({
          ...prev,
          gameId: identified.gameId,
          status: identified.gameStatus,
          effectiveStatus: identified.effectiveStatus,
          participantCount: identified.participantCount,
          participantLimit: identified.participantLimit,
        }));
        onGameDataUpdated?.();
      }
    } catch {
      setErrorMessage("Network error while contacting Christmas Wonderland. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSwitchParticipant() {
    clearStoredParticipantSession();
    updateSession(null);
    setIsReturningSession(false);
    setStatusBanner(null);
    setErrorMessage(null);
    setErrorCode(null);
    setNameInput("");
  }

  const progressPercent = computePercent(status.participantCount, status.participantLimit);
  const spotsRemaining =
    status.participantLimit !== null
      ? Math.max(0, status.participantLimit - status.participantCount)
      : 0;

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

      {/* Primary Registration / Resume / Confirmation Card */}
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
          {statusBanner ? (
            <div
              role="status"
              className="mb-5 rounded-xl border border-warm-gold/60 bg-evergreen-pine/80 px-4 py-3 text-sm text-champagne-ivory"
            >
              {statusBanner}
            </div>
          ) : null}

          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
              {isRegistrationClosed
                ? "Registration Closed · All Spots Filled"
                : "You're on the Nice List"}
            </p>
            <h2
              id="registered-welcome-heading"
              className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
            >
              {isReturningSession
                ? `Welcome back, ${session.displayName}!`
                : `Welcome, ${session.displayName}!`}
            </h2>
            {isRegistrationClosed ? (
              <div data-testid="post-registration-panel">
                <div className="mx-auto mt-4 max-w-lg rounded-xl border border-warm-gold/40 bg-midnight-pine/80 p-4 text-sm leading-relaxed text-muted-ivory">
                  <p className="font-semibold text-gold-shimmer">
                    All {status.participantLimit ?? status.participantCount} Participants Have
                    Joined
                  </p>
                  <p className="mt-1.5">
                    Registration has automatically closed and locked for this gathering. Open your
                    private seal below to discover your Secret Santa Christmas child.
                  </p>
                </div>

                <AssignmentReveal
                  participantName={session.displayName}
                  onSessionInvalid={handleSwitchParticipant}
                  onOrnamentPlaced={onOrnamentPlaced}
                />
              </div>
            ) : (
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-ivory">
                Your registration is safely saved in PostgreSQL. Once all{" "}
                <strong className="text-champagne-ivory">
                  {status.participantLimit ?? status.participantCount}
                </strong>{" "}
                participants have joined, registration closes automatically and Secret Santa
                pairings unlock for everyone.
              </p>
            )}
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

            <button
              type="button"
              onClick={handleSwitchParticipant}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/35 bg-midnight-pine/80 px-5 py-2.5 text-xs font-medium text-gold-shimmer transition hover:border-warm-gold hover:text-champagne-ivory"
            >
              {isRegistrationOpenWithSpots
                ? "Register Another / Switch Participant"
                : "Switch Participant"}
            </button>
          </div>
        </FestiveCard>
      ) : (
        <FestiveCard as="section" ariaLabelledBy="participant-entry-heading">
          {!isRegistrationOpenWithSpots ? (
            <div
              data-testid="registration-closed-banner"
              className="mb-6 rounded-xl border border-warm-gold/35 bg-midnight-pine/80 p-4 text-center"
            >
              <p className="text-xs font-semibold tracking-[0.22em] text-gold-shimmer uppercase">
                {isRegistrationClosed
                  ? "Registration Automatically Closed"
                  : "Registration Complete"}
              </p>
              <p className="mt-1.5 text-sm text-champagne-ivory">
                All <strong className="text-gold-shimmer">{status.participantLimit}</strong>{" "}
                participant spots are filled, so new registrations are closed.
              </p>
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Participant entry mode"
              className="mx-auto mb-6 grid max-w-sm grid-cols-2 rounded-xl border border-warm-gold/30 bg-midnight-pine/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "register"}
                onClick={() => switchMode("register")}
                className={`min-h-10 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeMode === "register"
                    ? "bg-christmas-crimson text-champagne-ivory shadow"
                    : "text-muted-ivory hover:text-champagne-ivory"
                }`}
              >
                New Participant
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "identify"}
                onClick={() => switchMode("identify")}
                className={`min-h-10 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeMode === "identify"
                    ? "bg-christmas-crimson text-champagne-ivory shadow"
                    : "text-muted-ivory hover:text-champagne-ivory"
                }`}
              >
                Already Registered
              </button>
            </div>
          )}

          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
              {activeMode === "register" ? "Step 1 · Enter Your Name" : "Returning Participant"}
            </p>
            <h2
              id="participant-entry-heading"
              className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
            >
              {activeMode === "register"
                ? "Join Christmas Wonderland"
                : "Resume Your Christmas Wonderland Spot"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-ivory">
              {activeMode === "register"
                ? "No password or account needed — simply enter the unique name your friends and family know you by."
                : "Already joined earlier or on another device? Enter your registered name below to resume without creating a duplicate."}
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
                <div className="mt-2 space-y-2">
                  <p className="text-xs leading-relaxed text-muted-ivory">
                    Names are matched ignoring letter case and extra spaces (for example,{" "}
                    <span className="font-mono text-champagne-ivory">Godwin</span>,{" "}
                    <span className="font-mono text-champagne-ivory">godwin</span>, and{" "}
                    <span className="font-mono text-champagne-ivory">GODWIN</span> count as the same
                    name). Try adding a last initial or nickname, such as{" "}
                    <span className="font-medium text-gold-shimmer">Godwin K.</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode("identify", true)}
                    className="cursor-pointer text-xs font-semibold text-gold-shimmer underline decoration-warm-gold/60 underline-offset-4 transition hover:text-champagne-ivory"
                  >
                    Already registered as this name? Resume your spot →
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="participant-name-input"
                className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
              >
                {activeMode === "register" ? "Your Name" : "Your Registered Name"}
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
                placeholder={
                  activeMode === "register"
                    ? "Enter your name (e.g. Clara)"
                    : "Enter the name you registered with"
                }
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
              {isSubmitting
                ? activeMode === "register"
                  ? "Adding You to the Nice List..."
                  : "Finding Your Spot..."
                : activeMode === "register"
                  ? "Join Christmas Wonderland"
                  : "Resume My Spot"}
            </button>
          </form>
        </FestiveCard>
      )}
    </div>
  );
}
