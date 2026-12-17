export interface LoadingStateProps {
  readonly title?: string;
  readonly description?: string;
  readonly compact?: boolean;
}

export function LoadingState({
  title = "Preparing Christmas Wonderland...",
  description = "Warming the fairy lights and gathering the latest tree updates.",
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`wonderland-glass flex flex-col items-center justify-center rounded-2xl text-center ${
        compact ? "gap-3 p-5" : "gap-4 p-8 sm:p-10"
      }`}
    >
      <div
        aria-hidden="true"
        className="relative flex h-12 w-12 items-center justify-center rounded-full border border-warm-gold/30 bg-midnight-pine/80"
      >
        <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-warm-gold motion-safe:animate-spin" />
        <span className="text-lg text-gold-shimmer">✦</span>
      </div>

      <div className="space-y-1">
        <p className="font-christmas-display text-lg font-semibold text-champagne-ivory sm:text-xl">
          {title}
        </p>
        {description ? (
          <p className="max-w-md text-xs leading-relaxed text-muted-ivory sm:text-sm">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
