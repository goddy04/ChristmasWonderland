"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { OrnamentArtwork } from "@/components/ornaments/OrnamentArtwork";
import type { OrnamentMaterialConfig } from "@/lib/ornaments/catalog";
import type { OpenedOrnamentLetterResponse } from "@/services/ornaments/reveal-service";

export interface LetterRevealModalProps {
  readonly letter: OpenedOrnamentLetterResponse | null;
  readonly materialConfig?: OrnamentMaterialConfig | null;
  readonly onClose: () => void;
}

const SPARKLE_POSITIONS = [
  { x: -110, y: -60, delay: 0.05 },
  { x: 118, y: -52, delay: 0.12 },
  { x: -85, y: 45, delay: 0.18 },
  { x: 96, y: 55, delay: 0.22 },
  { x: 0, y: -90, delay: 0.08 },
] as const;

export function LetterRevealModal({ letter, materialConfig, onClose }: LetterRevealModalProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!letter) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [letter, onClose]);

  return (
    <AnimatePresence>
      {letter && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revealed-letter-heading"
          data-testid="letter-reveal-modal"
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={{ duration: prefersReduced ? 0 : 0.25 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: prefersReduced ? 0 : 0.38, ease: "easeOut" }}
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border-2 border-warm-gold/80 bg-gradient-to-b from-parchment-cream via-[#f4e7cb] to-[#ead6b0] p-6 text-letter-ink shadow-[0_0_80px_rgba(243,207,104,0.45)] sm:p-8"
          >
            {/* Golden Festive Starlight Bloom Particles (reduced-motion safe) */}
            {!prefersReduced && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-6 flex justify-center overflow-visible"
              >
                {SPARKLE_POSITIONS.map((sp, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ opacity: 0, scale: 0.2, x: 0, y: 0 }}
                    animate={{ opacity: [0, 1, 0], scale: [0.4, 1.35, 0.7], x: sp.x, y: sp.y }}
                    transition={{ duration: 1.4, delay: sp.delay, ease: "easeOut" }}
                    className="absolute text-lg text-warm-gold drop-shadow-[0_0_12px_rgba(212,175,55,0.9)]"
                  >
                    ✦
                  </motion.span>
                ))}
              </div>
            )}

            <div className="flex flex-col items-center text-center">
              {materialConfig ? (
                <OrnamentArtwork materialConfig={materialConfig} size={74} className="mb-2" />
              ) : (
                <div
                  aria-hidden="true"
                  className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-warm-gold bg-christmas-crimson text-xl text-gold-shimmer shadow-lg"
                >
                  ✦
                </div>
              )}

              <p className="text-[11px] font-bold tracking-[0.28em] text-christmas-crimson uppercase">
                Merry Christmas · Secret Santa Letter
              </p>

              <h2
                id="revealed-letter-heading"
                className="font-christmas-display mt-2 text-3xl font-bold text-letter-ink sm:text-4xl"
              >
                Dear {letter.recipientName},
              </h2>
            </div>

            <div
              data-testid="revealed-letter-message"
              className="font-christmas-letter mt-6 min-h-28 whitespace-pre-wrap break-words rounded-2xl border border-warm-gold/40 bg-white/45 p-5 text-left text-base leading-8 text-letter-ink shadow-inner"
            >
              {letter.messageContent}
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-letter-ink/15 pt-5">
              <div className="text-left">
                <p className="font-christmas-letter text-xs italic text-letter-ink/75">
                  With warmth and Christmas magic,
                </p>
                <p
                  data-testid="revealed-letter-alias"
                  className="font-christmas-display mt-1 text-2xl font-bold text-christmas-crimson"
                >
                  — {letter.alias}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/80 bg-christmas-crimson px-5 py-2 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-christmas-crimson"
              >
                Close Letter
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
