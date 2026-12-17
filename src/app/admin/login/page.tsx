import Link from "next/link";
import { FestiveCard } from "@/components/shared/FestiveCard";

export default function AdminLoginShellPage() {
  return (
    <FestiveCard as="section" ariaLabelledBy="admin-login-shell-heading" className="text-center">
      <div
        aria-hidden="true"
        className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-warm-gold/50 bg-midnight-pine/90 text-xl text-gold-shimmer shadow-[0_0_24px_rgba(212,175,55,0.28)]"
      >
        ✦
      </div>

      <p className="text-xs font-semibold tracking-[0.26em] text-gold-shimmer uppercase">
        Phase 1 Shell · Route /admin/login
      </p>
      <h1
        id="admin-login-shell-heading"
        className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory sm:text-4xl"
      >
        Administrator Entrance
      </h1>

      <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-ivory sm:text-base">
        This dedicated administrator route is cleanly isolated from the participant Christmas tree
        experience. Password-protected Argon2id authentication and secure HttpOnly session cookies
        will be activated in{" "}
        <span className="font-medium text-champagne-ivory">Phase 3 · Feature F3.1</span>.
      </p>

      <div className="mx-auto mt-6 max-w-lg rounded-xl border border-warm-gold/25 bg-midnight-pine/75 p-4 text-left text-xs leading-relaxed text-muted-ivory">
        <p className="font-semibold text-gold-shimmer">Planned Administrator Capabilities</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Secure password login with Argon2id hashing and rate limiting (no public signup)</li>
          <li>Configurable participant count and UTC reveal date/time</li>
          <li>Aggregate game progress visibility without exposing private participant letters</li>
          <li>Explicit confirmation-gated transactional game reset</li>
        </ul>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/60 bg-christmas-crimson px-6 py-2.5 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          Return to Christmas Wonderland
        </Link>
        <Link
          href="/api/health"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/40 bg-midnight-pine/80 px-6 py-2.5 text-sm font-semibold text-gold-shimmer transition hover:border-warm-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          Verify /api/health
        </Link>
      </div>
    </FestiveCard>
  );
}
