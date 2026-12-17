"use client";

import Link from "next/link";

export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly code?: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly actionHref?: string;
  readonly actionLabel?: string;
}

export function ErrorState({
  title = "Something Went Awry in the Snow",
  message,
  code,
  onRetry,
  retryLabel = "Try Again",
  actionHref,
  actionLabel,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="wonderland-glass rounded-2xl border-crimson-glow/55 p-6 text-center sm:p-8"
    >
      <div
        aria-hidden="true"
        className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-warm-gold/45 bg-christmas-crimson/85 text-lg font-bold text-champagne-ivory"
      >
        !
      </div>

      <h2 className="font-christmas-display text-2xl font-semibold text-champagne-ivory">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-ivory sm:text-base">
        {message}
      </p>

      {code ? (
        <p className="mt-3 font-mono text-xs text-gold-shimmer/85">Error Code: {code}</p>
      ) : null}

      {onRetry || (actionHref && actionLabel) ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/60 bg-christmas-crimson px-6 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
            >
              {retryLabel}
            </button>
          ) : null}
          {actionHref && actionLabel ? (
            <Link
              href={actionHref}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/40 bg-midnight-pine/80 px-6 py-2.5 text-sm font-semibold text-gold-shimmer transition hover:border-warm-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
            >
              {actionLabel}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
