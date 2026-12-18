"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { PublicGameStatusResponse } from "@/services/game/game-service";

export interface JourneyStepperProps {
  readonly effectiveStatus: PublicGameStatusResponse["effectiveStatus"];
  readonly isRegistered: boolean;
  readonly hasPlacedOwnContribution?: boolean;
}

interface StepItem {
  readonly id: string;
  readonly label: string;
  readonly completed: boolean;
  readonly active: boolean;
}

export function JourneyStepper({
  effectiveStatus,
  isRegistered,
  hasPlacedOwnContribution = false,
}: JourneyStepperProps) {
  const prefersReduced = useReducedMotion();

  const assignmentsReady =
    effectiveStatus === "ASSIGNMENTS_GENERATED" ||
    effectiveStatus === "CONTRIBUTIONS_IN_PROGRESS" ||
    effectiveStatus === "READY_FOR_REVEAL" ||
    effectiveStatus === "REVEAL_AVAILABLE";
  const revealLive = effectiveStatus === "REVEAL_AVAILABLE";

  const steps: readonly StepItem[] = [
    {
      id: "join",
      label: "Join Tree",
      completed: isRegistered || assignmentsReady,
      active: !isRegistered && !assignmentsReady,
    },
    {
      id: "pairings",
      label: "Secret Child",
      completed: assignmentsReady && isRegistered,
      active: isRegistered && !assignmentsReady,
    },
    {
      id: "ornament",
      label: "Letter & Ornament",
      completed: hasPlacedOwnContribution || effectiveStatus === "READY_FOR_REVEAL" || revealLive,
      active: assignmentsReady && isRegistered && !hasPlacedOwnContribution && !revealLive,
    },
    {
      id: "reveal",
      label: "Christmas Reveal",
      completed: revealLive,
      active: (hasPlacedOwnContribution || effectiveStatus === "READY_FOR_REVEAL") && !revealLive,
    },
  ];

  return (
    <nav
      aria-label="Christmas Wonderland Journey Progress"
      data-testid="holiday-journey-stepper"
      className="mx-auto w-full max-w-3xl"
    >
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((step, index) => (
          <motion.li
            key={step.id}
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReduced ? 0 : 0.25,
              delay: prefersReduced ? 0 : index * 0.05,
            }}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              step.active
                ? "border-warm-gold bg-christmas-crimson/35 text-gold-shimmer shadow-[0_0_16px_rgba(212,175,55,0.2)]"
                : step.completed
                  ? "border-emerald-400/45 bg-evergreen-emerald/25 text-champagne-ivory"
                  : "border-warm-gold/20 bg-midnight-pine/65 text-muted-ivory/80"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                step.completed
                  ? "bg-emerald-400/25 text-emerald-200"
                  : step.active
                    ? "bg-warm-gold text-midnight-pine"
                    : "bg-pine-surface text-muted-ivory"
              }`}
            >
              {step.completed ? "✓" : index + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </motion.li>
        ))}
      </ol>
    </nav>
  );
}
