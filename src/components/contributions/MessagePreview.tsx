"use client";

export interface MessagePreviewProps {
  readonly recipientName: string;
  readonly messageContent: string;
  readonly alias: string;
}

export function MessagePreview({ recipientName, messageContent, alias }: MessagePreviewProps) {
  const displayMessage = messageContent.trim();
  const displayAlias = alias.trim();

  return (
    <article
      data-testid="christmas-letter-preview"
      aria-label={`Christmas letter preview for ${recipientName}`}
      className="relative overflow-hidden rounded-2xl border border-warm-gold/75 bg-gradient-to-b from-parchment-cream via-[#f4e8ce] to-[#ecdab7] p-6 text-left text-letter-ink shadow-[0_12px_36px_rgba(20,14,8,0.45)] sm:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-3 h-px bg-gradient-to-r from-transparent via-warm-gold/60 to-transparent"
      />

      <p className="text-[11px] font-semibold tracking-[0.26em] text-christmas-crimson uppercase">
        Christmas Wonderland Letter
      </p>

      <h4 className="font-christmas-display mt-2 text-2xl font-bold text-letter-ink">
        Dear {recipientName},
      </h4>

      <div className="font-christmas-letter mt-4 min-h-24 whitespace-pre-wrap break-words text-sm leading-7 text-letter-ink/90 sm:text-base">
        {displayMessage.length > 0 ? (
          displayMessage
        ) : (
          <span className="italic text-letter-ink/45">
            Your heartfelt Christmas wishes will appear here on warm parchment as you write...
          </span>
        )}
      </div>

      <div className="mt-6 flex items-end justify-between border-t border-letter-ink/15 pt-4">
        <div>
          <p className="font-christmas-letter text-xs italic text-letter-ink/70">
            With Christmas warmth &amp; cheer,
          </p>
          <p
            data-testid="letter-preview-alias"
            className="font-christmas-display mt-1 text-lg font-bold text-christmas-crimson"
          >
            {displayAlias.length > 0 ? `— ${displayAlias}` : "— Your Secret Santa"}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-warm-gold/80 bg-christmas-crimson text-sm text-gold-shimmer shadow-inner"
        >
          ✦
        </div>
      </div>
    </article>
  );
}
