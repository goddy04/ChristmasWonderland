"use client";

import { useCallback, useMemo, useState } from "react";
import { NameRegistration } from "@/components/participants/NameRegistration";
import { ChristmasWorld } from "@/components/tree/ChristmasWorld";
import { JourneyStepper } from "@/components/wonderland/JourneyStepper";
import { RevealCountdownHud } from "@/components/wonderland/RevealCountdownHud";
import { useServerCountdown } from "@/hooks/useServerCountdown";
import { useTreeSync } from "@/hooks/useTreeSync";
import {
  clearStoredParticipantSession,
  type StoredParticipantSession,
} from "@/lib/participants/client-storage";
import { areParticipantNamesEquivalent } from "@/lib/participants/name";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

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

  const handleGameIdChanged = useCallback(() => {
    clearStoredParticipantSession();
    setParticipantSession(null);
    setSelectedOrnamentNotice(null);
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

      if (
        participantSession &&
        areParticipantNamesEquivalent(ornament.recipientName, participantSession.displayName)
      ) {
        setSelectedOrnamentNotice(
          `Your personal ornament (${ornament.ornamentDesign.name}) is ready to open!`
        );
      } else {
        setSelectedOrnamentNotice(
          `This ornament belongs to ${ornament.recipientName}. Only ${ornament.recipientName} can open their Christmas letter.`
        );
      }
    },
    [countdown, gameStatus.isRevealAvailable, participantSession]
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
    </div>
  );
}
