import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { getCurrentAdminFromCookies } from "@/services/admin/auth-service";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const session = await getCurrentAdminFromCookies();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="space-y-6">
      <FestiveCard as="section" ariaLabelledBy="admin-portal-heading">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-warm-gold/20 pb-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.26em] text-gold-shimmer uppercase">
              Authenticated Administrator Session
            </p>
            <h1
              id="admin-portal-heading"
              className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
            >
              Christmas Wonderland Control Center
            </h1>
            <p className="mt-2 text-sm text-muted-ivory">
              Signed in as{" "}
              <span className="font-semibold text-champagne-ivory">{session.username}</span>
            </p>
          </div>
          <AdminLogoutButton />
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">Session Status</dt>
            <dd className="mt-1 font-medium text-champagne-ivory">Active (HttpOnly DB Session)</dd>
          </div>
          <div className="rounded-xl border border-warm-gold/20 bg-midnight-pine/75 p-4">
            <dt className="text-xs tracking-wider text-muted-ivory uppercase">
              Session Expires (UTC)
            </dt>
            <dd className="mt-1 font-mono text-xs text-gold-shimmer">
              {session.expiresAt.toISOString()}
            </dd>
          </div>
        </dl>

        <div className="mt-6 rounded-xl border border-warm-gold/25 bg-midnight-pine/65 p-4 text-sm text-muted-ivory">
          <p className="font-semibold text-gold-shimmer">Phase 3 Feature Roadmap</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
            <li>
              <strong className="text-champagne-ivory">F3.1 (Active):</strong> Argon2id login,
              database-backed HttpOnly sessions, rate limiting, CSRF protection, and server-side
              route guards.
            </li>
            <li>
              <strong className="text-champagne-ivory">F3.2 (Next):</strong> Dynamic participant
              count (`3–100`) &amp; UTC reveal date/time configuration (`POST
              /api/admin/game/configure`).
            </li>
            <li>
              <strong className="text-champagne-ivory">F3.3 (Upcoming):</strong> Aggregate game
              progress visibility (`GET /api/admin/game`) &amp; one-click shareable participant
              link.
            </li>
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs">
          <Link
            href="/"
            className="text-gold-shimmer underline decoration-warm-gold/45 underline-offset-4 transition hover:text-champagne-ivory"
          >
            ← View Public Wonderland
          </Link>
          <Link
            href="/api/game/status"
            className="text-gold-shimmer underline decoration-warm-gold/45 underline-offset-4 transition hover:text-champagne-ivory"
          >
            Inspect /api/game/status →
          </Link>
        </div>
      </FestiveCard>
    </div>
  );
}
