"use client";

import Link from "next/link";
import { useEffect } from "react";

interface GlobalErrorPageProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

export default function GlobalErrorPage({ error, reset }: GlobalErrorPageProps) {
  useEffect(() => {
    // Log only the opaque digest (never stack traces or sensitive values) on the client
    if (error.digest) {
      console.error("[ChristmasWonderland] Error boundary triggered", { digest: error.digest });
    }
  }, [error.digest]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-8">
      <div role="alert" className="wonderland-glass w-full rounded-2xl p-8 sm:p-10">
        <p className="text-xs font-semibold tracking-[0.28em] text-gold-shimmer uppercase">
          Temporary Winter Interruption
        </p>
        <h1 className="font-christmas-display mt-3 text-3xl font-bold text-champagne-ivory sm:text-4xl">
          Something Unexpected Happened
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-ivory sm:text-base">
          We encountered a brief interruption while preparing Christmas Wonderland. Your privacy and
          data remain safe — please try again or return to the entrance.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-xs text-muted-ivory/80">Reference ID: {error.digest}</p>
        ) : null}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/60 bg-christmas-crimson px-6 py-3 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/40 bg-midnight-pine/80 px-6 py-3 text-sm font-semibold text-gold-shimmer transition hover:border-warm-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
}
