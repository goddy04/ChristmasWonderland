import Link from "next/link";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { FestiveShell } from "@/components/shared/FestiveShell";
import { FoundationShowcase } from "@/components/shared/FoundationShowcase";
import { systemClock } from "@/lib/clock/clock";
import { getPublicRuntimeSummary } from "@/lib/config/env";
import { CHRISTMAS_THEME_COLORS, CHRISTMAS_TYPOGRAPHY } from "@/styles/theme";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const runtime = getPublicRuntimeSummary();
  const serverUtcTime = systemClock.nowIso();

  return (
    <FestiveShell centered>
      <header className="mb-10 text-center">
        <div
          aria-hidden="true"
          className="starlight-glow mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-warm-gold/50 bg-deep-emerald/90 text-2xl text-gold-shimmer shadow-[0_0_28px_rgba(212,175,55,0.35)]"
        >
          ✦
        </div>
        <p className="mb-2 text-xs font-semibold tracking-[0.28em] text-gold-shimmer uppercase">
          Phase 2 Database &amp; Backend Foundation · Feature F2.3
        </p>
        <h1 className="font-christmas-display text-4xl font-bold tracking-tight text-champagne-ivory sm:text-5xl md:text-6xl">
          Christmas Wonderland
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-ivory sm:text-lg">
          Phase 1 foundation complete with Next.js App Router, strict TypeScript, luxury Christmas
          theme tokens, Zod environment validation, structured error handling, PostgreSQL health
          connectivity, and reusable festive UI shells.
        </p>
      </header>

      <FestiveCard as="section" ariaLabelledBy="runtime-foundation-heading" className="mb-8">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-warm-gold/20 pb-4">
          <h2
            id="runtime-foundation-heading"
            className="font-christmas-display text-2xl font-semibold text-gold-shimmer"
          >
            Server Infrastructure Foundation
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/login"
              className="rounded-full border border-warm-gold/40 bg-midnight-pine/75 px-3 py-1 text-xs font-medium text-gold-shimmer transition hover:border-warm-gold hover:text-champagne-ivory"
            >
              Admin Portal Shell →
            </Link>
            <span className="rounded-full border border-warm-gold/40 bg-emerald-velvet px-3 py-1 text-xs font-medium tracking-wide text-champagne-ivory">
              Config Validated
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/70 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">
              Environment Schema
            </dt>
            <dd className="mt-1 font-medium text-champagne-ivory">
              {runtime.configValid ? "Zod Verified" : "Invalid"}
            </dd>
          </div>
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/70 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">Server UTC Clock</dt>
            <dd className="mt-1 font-mono text-xs text-gold-shimmer">{serverUtcTime}</dd>
          </div>
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/70 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">
              Logging &amp; Redaction
            </dt>
            <dd className="mt-1 font-medium text-champagne-ivory">
              Active ({runtime.logLevel.toUpperCase()})
            </dd>
          </div>
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/70 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">
              Database Connection
            </dt>
            <dd className="mt-1 font-medium text-champagne-ivory">
              {runtime.databaseConfigured ? "PostgreSQL Configured" : "Awaiting DATABASE_URL"}
            </dd>
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <Link
                href="/api/health"
                className="text-gold-shimmer underline decoration-warm-gold/50 underline-offset-4 transition hover:text-champagne-ivory"
              >
                /api/health →
              </Link>
              <Link
                href="/api/game/status"
                className="text-gold-shimmer underline decoration-warm-gold/50 underline-offset-4 transition hover:text-champagne-ivory"
              >
                /api/game/status →
              </Link>
            </p>
          </div>
        </dl>
      </FestiveCard>

      <FoundationShowcase />

      <FestiveCard as="section" ariaLabelledBy="palette-heading" className="mb-8">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-warm-gold/20 pb-4">
          <h2
            id="palette-heading"
            className="font-christmas-display text-2xl font-semibold text-gold-shimmer"
          >
            Luxury Christmas Visual Tokens
          </h2>
          <span className="rounded-full border border-warm-gold/40 bg-christmas-crimson/75 px-3 py-1 text-xs font-medium tracking-wide text-champagne-ivory">
            Theme Active
          </span>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHRISTMAS_THEME_COLORS.map((token) => (
            <li
              key={token.id}
              className="flex items-start gap-4 rounded-xl border border-warm-gold/20 bg-midnight-pine/70 p-4"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 h-11 w-11 shrink-0 rounded-lg border border-warm-gold/40 shadow-inner"
                style={{ backgroundColor: token.hex }}
              />
              <div className="min-w-0">
                <p className="font-medium text-champagne-ivory">{token.name}</p>
                <p className="font-mono text-xs text-gold-shimmer">{token.hex}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-ivory">{token.role}</p>
              </div>
            </li>
          ))}
        </ul>
      </FestiveCard>

      <section
        aria-labelledby="typography-heading"
        className="grid grid-cols-1 gap-6 md:grid-cols-2"
      >
        <FestiveCard className="sm:p-7">
          <h2
            id="typography-heading"
            className="font-christmas-display mb-4 text-2xl font-semibold text-gold-shimmer"
          >
            Locally Hosted Typography
          </h2>
          <dl className="space-y-4">
            <div className="border-b border-warm-gold/15 pb-3">
              <dt className="text-xs tracking-wider text-muted-ivory uppercase">
                Display · {CHRISTMAS_TYPOGRAPHY.display.name}
              </dt>
              <dd className="font-christmas-display mt-1 text-2xl text-champagne-ivory">
                A Magical Shared Christmas Tree
              </dd>
            </div>
            <div className="border-b border-warm-gold/15 pb-3">
              <dt className="text-xs tracking-wider text-muted-ivory uppercase">
                Letter Serif · {CHRISTMAS_TYPOGRAPHY.letter.name}
              </dt>
              <dd className="font-christmas-letter mt-1 text-base italic text-champagne-ivory">
                &ldquo;Your Christmas child is waiting for a little Christmas magic...&rdquo;
              </dd>
            </div>
            <div>
              <dt className="text-xs tracking-wider text-muted-ivory uppercase">
                Interface · {CHRISTMAS_TYPOGRAPHY.ui.name}
              </dt>
              <dd className="font-christmas-ui mt-1 text-sm text-muted-ivory">
                Clean, legible controls designed for desktop, tablet, and mobile screens.
              </dd>
            </div>
          </dl>
        </FestiveCard>

        <FestiveCard
          as="article"
          variant="parchment"
          ariaLabelledBy="letter-preview-heading"
          className="sm:p-7"
        >
          <p className="text-xs font-semibold tracking-[0.2em] text-christmas-crimson uppercase">
            Letter Surface Token Preview
          </p>
          <h2
            id="letter-preview-heading"
            className="font-christmas-display mt-2 text-2xl font-bold text-christmas-crimson"
          >
            Warm Parchment Readability
          </h2>
          <p className="font-christmas-letter mt-3 text-base leading-relaxed text-letter-ink">
            Upcoming phases will layer PostgreSQL schema &amp; game state services (Phase 2), secure
            administrator authentication &amp; configuration (Phase 3), Secret Santa registration
            &amp; derangements (Phase 4), guided letter writing &amp; ornaments (Phase 5), the
            shared 3D Christmas tree (Phase 6), and the magical reveal (Phase 8).
          </p>
          <p className="mt-5 border-t border-letter-ink/15 pt-3 text-xs font-medium text-letter-ink/75">
            Final feature of Phase 1 Foundation — ready for Phase 1 review and Phase 2 approval.
          </p>
        </FestiveCard>
      </section>
    </FestiveShell>
  );
}
