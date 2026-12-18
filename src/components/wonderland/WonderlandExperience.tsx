"use client";

import { useCallback, useMemo, useState } from "react";
import { NameRegistration } from "@/components/participants/NameRegistration";
import { LetterRevealModal } from "@/components/reveal/LetterRevealModal";
import { ChristmasWorld } from "@/components/tree/ChristmasWorld";
import { JourneyStepper } from "@/components/wonderland/JourneyStepper";
import { RevealCountdownHud } from "@/components/wonderland/RevealCountdownHud";
import { useServerCountdown } from "@/hooks/useServerCountdown";
import { useTreeSync } from "@/hooks/useTreeSync";
import {
  clearStoredParticipantSession,
  type StoredParticipantSession,
} from "@/lib/participants/client-storage";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import { areParticipantNamesEquivalent } from "@/lib/participants/name";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type { OpenedOrnamentLetterResponse } from "@/services/ornaments/reveal-service";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

interface OpenOrnamentApiEnvelope {
  readonly ok: boolean;
  readonly data?: OpenedOrnamentLetterResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface WonderlandExperienceProps {
  readonly initialStatus: PublicGameStatusResponse;
  readonly initialOrnaments: readonly PublicTreeOrnamentDto[];
}

export function WonderlandExperience({
  initialStatus,
  initialOrnaments,
}: WonderlandExperienceProps) {
  const [participantSession, setParticipantSession] = useState<StoredParticipantSession | null>(
    null
  );
  const [hasPlacedContribution, setHasPlacedContribution] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [selectedOrnamentNotice, setSelectedOrnamentNotice] = useState<string | null>(null);
  const [openingOrnamentId, setOpeningOrnamentId] = useState<string | null>(null);
  const [revealedLetter, setRevealedLetter] = useState<OpenedOrnamentLetterResponse | null>(null);

  const handleGameIdChanged = useCallback(() => {
    clearStoredParticipantSession();
    setParticipantSession(null);
    setHasPlacedContribution(false);
    setSelectedOrnamentNotice(null);
    setRevealedLetter(null);
    setOpeningOrnamentId(null);
    setResetNotice(
      "A brand-new Christmas Wonderland event has been started by the host! Enter your name to join the new gathering."
    );
  }, []);

  const { gameStatus, ornaments, serverOffsetMs, networkError, refreshNow } = useTreeSync({
    initialGameStatus: initialStatus,
    initialOrnaments,
    pollIntervalMs: 4000,
    onGameIdChanged: handleGameIdChanged,
  });

  const countdown = useServerCountdown({
    revealAt: gameStatus.revealAt,
    serverOffsetMs,
    onRevealReached: () => {
      void refreshNow();
    },
  });

  const personalOrnament = useMemo(() => {
    if (!participantSession) {
      return null;
    }
    return (
      ornaments.find((orn) =>
        areParticipantNamesEquivalent(orn.recipientName, participantSession.displayName)
      ) ?? null
    );
  }, [ornaments, participantSession]);

  const openOrnamentForParticipant = useCallback(
    async (ornament: PublicTreeOrnamentDto) => {
      if (!participantSession) {
        setSelectedOrnamentNotice(
          "Enter your registered name below first to unlock your personal Christmas ornament!"
        );
        return;
      }

      setSelectedOrnamentNotice(null);
      setOpeningOrnamentId(ornament.id);

      try {
        const response = await fetch(`/api/ornaments/${ornament.id}/open`, {
          method: "GET",
          cache: "no-store",
          headers: {
            [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader(
              participantSession.displayName
            ),
          },
        });

        const payload = (await response.json()) as OpenOrnamentApiEnvelope;

        if (!response.ok || !payload.ok || !payload.data) {
          setSelectedOrnamentNotice(
            payload.error?.message ?? "This ornament cannot be opened right now."
          );
          return;
        }

        setRevealedLetter(payload.data);
      } catch {
        setSelectedOrnamentNotice(
          "Unable to open your Christmas ornament right now. Please check your connection and try again."
        );
      } finally {
        setOpeningOrnamentId(null);
      }
    },
    [participantSession]
  );

  const handleSelectOrnament = useCallback(
    (ornament: PublicTreeOrnamentDto) => {
      if (!gameStatus.isRevealAvailable) {
        const remainingNote =
          countdown && !countdown.isReached ? ` (opens in ${countdown.formatted})` : "";
        setSelectedOrnamentNotice(
          `This ${ornament.ornamentDesign.name} is lovingly sealed for ${ornament.recipientName} until the scheduled Christmas reveal${remainingNote}.`
        );
        return;
      }

      if (!participantSession) {
        setSelectedOrnamentNotice(
          `Ornaments are unlocked! Enter your registered name below to open your personal ornament.`
        );
        return;
      }

      if (areParticipantNamesEquivalent(ornament.recipientName, participantSession.displayName)) {
        void openOrnamentForParticipant(ornament);
      } else {
        setSelectedOrnamentNotice(
          `This ornament belongs to ${ornament.recipientName}. Only ${ornament.recipientName} can open their Christmas letter.`
        );
      }
    },
    [countdown, gameStatus.isRevealAvailable, openOrnamentForParticipant, participantSession]
  );

  return (
    <div data-testid="wonderland-experience" className="mx-auto w-full max-w-6xl space-y-6">
      {/* Network Error Recovery Banner */}
      {networkError && (
        <div
          role="alert"
          data-testid="tree-network-error"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-crimson-glow/60 bg-christmas-crimson/25 px-4 py-3 text-sm text-champagne-ivory"
        >
          <span>{networkError}</span>
          <button
            type="button"
            onClick={() => void refreshNow()}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-warm-gold/70 bg-midnight-pine/80 px-3.5 py-1.5 text-xs font-semibold text-gold-shimmer transition hover:bg-midnight-pine"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Reset Event Transition Notice */}
      {resetNotice && (
        <div
          role="status"
          data-testid="game-reset-notice"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warm-gold/60 bg-evergreen-pine/85 px-4 py-3 text-sm text-champagne-ivory"
        >
          <span>{resetNotice}</span>
          <button
            type="button"
            onClick={() => setResetNotice(null)}
            className="cursor-pointer text-xs font-semibold text-gold-shimmer underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Holiday Progress Stepper */}
      <JourneyStepper
        effectiveStatus={gameStatus.effectiveStatus}
        isRegistered={participantSession !== null}
        hasPlacedOwnContribution={hasPlacedContribution}
      />

      {/* Server-Time-Calibrated Countdown HUD */}
      <RevealCountdownHud
        revealAt={gameStatus.revealAt}
        countdown={countdown}
        isRevealAvailable={gameStatus.isRevealAvailable}
        effectiveStatus={gameStatus.effectiveStatus}
      />

      {/* Personal Glowing Ornament Call-to-Action Banner Once Reveal Unlocks */}
      {gameStatus.isRevealAvailable && participantSession && personalOrnament && (
        <div
          data-testid="personal-reveal-cta"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-warm-gold/80 bg-gradient-to-r from-christmas-crimson/45 via-midnight-pine/90 to-christmas-crimson/45 px-5 py-4 shadow-[0_0_32px_rgba(212,175,55,0.28)]"
        >
          <div className="text-left">
            <p className="text-xs font-bold tracking-[0.22em] text-gold-shimmer uppercase">
              ✦ Your Personal Ornament Is Glowing ✦
            </p>
            <p className="mt-1 text-sm text-champagne-ivory">
              A Secret Santa hung a{" "}
              <strong className="text-gold-shimmer">{personalOrnament.ornamentDesign.name}</strong>{" "}
              just for you, {participantSession.displayName}!
            </p>
          </div>
          <button
            type="button"
            data-testid="open-my-ornament-button"
            disabled={openingOrnamentId === personalOrnament.id}
            onClick={() => void openOrnamentForParticipant(personalOrnament)}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold bg-christmas-crimson px-6 py-2.5 text-sm font-bold text-gold-shimmer shadow-lg transition hover:bg-crimson-glow disabled:opacity-60"
          >
            {openingOrnamentId === personalOrnament.id
              ? "Unsealing Ornament..."
              : "Open My Christmas Ornament ✦"}
          </button>
        </div>
      )}

      {/* Persistent Shared 3D Christmas Tree Centerpiece */}
      <section
        id="christmas-tree-stage"
        aria-label="Shared Christmas Wonderland Tree"
        className="relative"
      >
        <ChristmasWorld
          ornaments={ornaments}
          participantLimit={gameStatus.participantLimit}
          highlightedOrnamentId={
            gameStatus.isRevealAvailable ? (personalOrnament?.id ?? null) : null
          }
          openingOrnamentId={openingOrnamentId}
          isRevealAvailable={gameStatus.isRevealAvailable}
          onSelectOrnament={handleSelectOrnament}
          className="h-[380px] sm:h-[460px] lg:h-[500px]"
        />

        {selectedOrnamentNotice && (
          <div
            role="status"
            data-testid="ornament-interaction-toast"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warm-gold/45 bg-midnight-pine/90 px-4 py-3 text-xs text-champagne-ivory shadow-lg"
          >
            <span>{selectedOrnamentNotice}</span>
            <button
              type="button"
              onClick={() => setSelectedOrnamentNotice(null)}
              className="cursor-pointer font-semibold text-gold-shimmer hover:text-champagne-ivory"
            >
              Close
            </button>
          </div>
        )}
      </section>

      {/* Guided Participant Registration, Waiting, Assignment, Letter & Ornament Journey */}
      <NameRegistration
        initialStatus={initialStatus}
        externalStatus={gameStatus}
        disableInternalPolling
        onSessionChange={setParticipantSession}
        onOrnamentPlaced={() => {
          setHasPlacedContribution(true);
          void refreshNow();
        }}
        onGameDataUpdated={() => void refreshNow()}
      />

      {/* Magical Christmas Letter Reveal Modal */}
      <LetterRevealModal
        letter={revealedLetter}
        materialConfig={personalOrnament?.ornamentDesign.materialConfig ?? null}
        onClose={() => setRevealedLetter(null)}
      />
    </div>
  );
}
