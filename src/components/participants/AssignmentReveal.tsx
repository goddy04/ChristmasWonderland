"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageEditor } from "@/components/contributions/MessageEditor";
import { OrnamentSelector } from "@/components/ornaments/OrnamentSelector";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import type { PrivateAssignmentResponse } from "@/services/assignments/assignment-service";
import type { OutgoingContributionSummary } from "@/services/contributions/contribution-service";

interface AssignmentApiResponse {
  readonly ok: boolean;
  readonly data?: PrivateAssignmentResponse;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export interface AssignmentRevealProps {
  readonly participantName: string;
  readonly onSessionInvalid?: () => void;
  readonly onOrnamentPlaced?: () => void;
}

function formatContributionBadge(status: PrivateAssignmentResponse["contributionStatus"]): string {
  switch (status) {
    case "NOT_STARTED":
      return "Christmas Letter: Not Started";
    case "DRAFT":
      return "Christmas Letter: Draft Saved";
    case "SUBMITTED":
      return "Christmas Letter & Ornament Placed";
  }
}

export function AssignmentReveal({
  participantName,
  onSessionInvalid,
  onOrnamentPlaced,
}: AssignmentRevealProps) {
  const [assignment, setAssignment] = useState<PrivateAssignmentResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRevealed, setIsRevealed] = useState(false);
  const [activeStep, setActiveStep] = useState<"none" | "letter" | "ornament">("none");
  const [savedContribution, setSavedContribution] = useState<OutgoingContributionSummary | null>(
    null
  );
  const [justPlacedBanner, setJustPlacedBanner] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const prefersReduced = useReducedMotion();
  const onSessionInvalidRef = useRef(onSessionInvalid);

  useEffect(() => {
    onSessionInvalidRef.current = onSessionInvalid;
  }, [onSessionInvalid]);

  const loadAssignment = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/participants/assignment", {
        method: "GET",
        cache: "no-store",
        headers: {
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader(participantName),
        },
      });

      const payload = (await response.json()) as AssignmentApiResponse;

      if (!response.ok || !payload.ok || !payload.data) {
        if (payload.error?.code === "PARTICIPANT_NOT_FOUND") {
          onSessionInvalidRef.current?.();
          return;
        }
        setErrorMessage(
          payload.error?.message ?? "Unable to load your private Secret Santa assignment."
        );
        return;
      }

      setAssignment(payload.data);
    } catch {
      setErrorMessage("Could not connect to Christmas Wonderland to fetch your assignment.");
    } finally {
      setIsLoading(false);
    }
  }, [participantName]);

  useEffect(() => {
    setIsRevealed(false);
    setActiveStep("none");
    setSavedContribution(null);
    setJustPlacedBanner(false);
    void loadAssignment();
  }, [loadAssignment]);

  if (isLoading) {
    return (
      <div className="mt-5">
        <LoadingState
          title="Preparing Your Secret Seal"
          description="Fetching your private Christmas child assignment..."
          compact
        />
      </div>
    );
  }

  if (errorMessage || !assignment) {
    return (
      <div className="mt-5">
        <ErrorState
          title="Assignment Not Available Yet"
          message={errorMessage ?? "Your assignment is not ready yet."}
          onRetry={() => void loadAssignment()}
        />
      </div>
    );
  }

  return (
    <div className="mt-5">
      {!isRevealed ? (
        <div
          data-testid="sealed-assignment-card"
          className="mx-auto max-w-lg rounded-2xl border border-warm-gold/50 bg-gradient-to-b from-christmas-crimson/35 via-midnight-pine/90 to-midnight-pine/95 p-6 text-center shadow-[0_0_32px_rgba(212,175,55,0.16)]"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-warm-gold/70 bg-christmas-crimson text-lg text-gold-shimmer shadow-inner"
          >
            ✦
          </div>
          <p className="text-xs font-semibold tracking-[0.24em] text-gold-shimmer uppercase">
            Private Secret Santa Envelope
          </p>
          <h3 className="font-christmas-display mt-2 text-2xl font-bold text-champagne-ivory">
            Your Christmas Child Awaits
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted-ivory">
            Make sure nobody else is peeking over your shoulder before opening your private seal.
          </p>

          <button
            type="button"
            onClick={() => setIsRevealed(true)}
            className="mt-5 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/75 bg-christmas-crimson px-6 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            Reveal My Christmas Child ✦
          </button>
        </div>
      ) : (
        <div
          data-testid="christmas-child-reveal"
          className="mx-auto max-w-lg rounded-2xl border border-warm-gold/70 bg-gradient-to-b from-parchment-cream to-[#efe2c6] p-6 text-center text-letter-ink shadow-[0_0_40px_rgba(212,175,55,0.28)]"
        >
          <p className="text-xs font-semibold tracking-[0.26em] text-christmas-crimson uppercase">
            For {assignment.participantName}&apos;s Eyes Only
          </p>
          <p className="font-christmas-letter mt-2 text-sm italic text-letter-ink/80">
            You have been secretly chosen as the Christmas Santa for
          </p>
          <p
            data-testid="assigned-child-name"
            className="font-christmas-display mt-3 text-4xl font-bold tracking-tight text-christmas-crimson sm:text-5xl"
          >
            {assignment.christmasChildName}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center rounded-full border border-christmas-crimson/30 bg-christmas-crimson/10 px-3 py-1 text-xs font-semibold text-christmas-crimson">
              {formatContributionBadge(assignment.contributionStatus)}
            </span>
          </div>

          <p className="font-christmas-letter mt-4 text-xs leading-relaxed text-letter-ink/80">
            Keep this name a warm holiday secret! Craft a heartfelt Christmas letter and choose a
            luxury ornament to hang for{" "}
            <strong className="font-semibold text-letter-ink">
              {assignment.christmasChildName}
            </strong>{" "}
            on our shared tree.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 border-t border-letter-ink/15 pt-4">
            <button
              type="button"
              onClick={() => setActiveStep((prev) => (prev === "letter" ? "none" : "letter"))}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/75 bg-christmas-crimson px-5 py-2 text-xs font-semibold text-champagne-ivory shadow transition hover:bg-crimson-glow"
            >
              {activeStep === "letter"
                ? "Close Letter Desk"
                : assignment.contributionStatus === "NOT_STARTED"
                  ? "Write Christmas Letter ✦"
                  : "View / Edit My Letter ✦"}
            </button>

            {assignment.contributionStatus !== "NOT_STARTED" && (
              <button
                type="button"
                onClick={() => setActiveStep((prev) => (prev === "ornament" ? "none" : "ornament"))}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-christmas-crimson/45 bg-warm-gold/25 px-4 py-2 text-xs font-semibold text-letter-ink transition hover:bg-warm-gold/40"
              >
                {activeStep === "ornament"
                  ? "Close Ornaments"
                  : assignment.contributionStatus === "SUBMITTED"
                    ? "Change Ornament ✦"
                    : "Choose Ornament ✦"}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsRevealed(false);
                setActiveStep("none");
              }}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-christmas-crimson/35 bg-white/60 px-4 py-1.5 text-xs font-semibold text-christmas-crimson transition hover:bg-white/90"
            >
              Hide Name
            </button>
          </div>
        </div>
      )}

      {isRevealed && justPlacedBanner && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          data-testid="ornament-hung-celebration"
          className="mx-auto mt-4 max-w-lg rounded-2xl border border-emerald-400/50 bg-evergreen-emerald/25 px-4 py-3 text-center text-xs text-champagne-ivory"
        >
          <p className="font-semibold text-gold-shimmer">
            ✦ Ornament Hung on the Shared Christmas Tree!
          </p>
          <p className="mt-1 text-muted-ivory">
            Your handcrafted ornament for{" "}
            <strong className="text-champagne-ivory">{assignment.christmasChildName}</strong> is now
            live above. You can still refine your letter or swap ornament designs anytime before the
            reveal.
          </p>
          <a
            href="#christmas-tree-stage"
            className="mt-2 inline-block font-semibold text-gold-shimmer underline underline-offset-4 hover:text-champagne-ivory"
          >
            Admire on the Christmas Tree ↑
          </a>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {isRevealed && activeStep === "letter" && (
          <motion.div
            key="step-letter"
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: prefersReduced ? 0 : 0.22 }}
          >
            <MessageEditor
              participantName={assignment.participantName}
              recipientName={assignment.christmasChildName}
              onContributionSaved={(summary, hasSubmitted) => {
                setSavedContribution(summary);
                setAssignment((prev) =>
                  prev
                    ? {
                        ...prev,
                        contributionStatus: hasSubmitted ? "SUBMITTED" : "DRAFT",
                      }
                    : prev
                );
              }}
              onContinueToOrnament={(summary) => {
                setSavedContribution(summary);
                setActiveStep("ornament");
              }}
            />
          </motion.div>
        )}

        {isRevealed && activeStep === "ornament" && (
          <motion.div
            key="step-ornament"
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: prefersReduced ? 0 : 0.22 }}
          >
            <OrnamentSelector
              participantName={assignment.participantName}
              recipientName={assignment.christmasChildName}
              initialDesignId={savedContribution?.ornamentDesignId ?? null}
              isAlreadySubmitted={
                savedContribution?.submittedAt !== null && savedContribution !== null
                  ? true
                  : assignment.contributionStatus === "SUBMITTED"
              }
              canEdit={assignment.canEditContribution}
              onBackToLetter={() => setActiveStep("letter")}
              onOrnamentPlaced={(summary) => {
                setSavedContribution(summary);
                setJustPlacedBanner(true);
                setAssignment((prev) =>
                  prev
                    ? {
                        ...prev,
                        contributionStatus: "SUBMITTED",
                      }
                    : prev
                );
                onOrnamentPlaced?.();
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
