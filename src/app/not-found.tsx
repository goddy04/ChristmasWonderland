import Link from "next/link";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { FestiveShell } from "@/components/shared/FestiveShell";

export default function NotFoundPage() {
  return (
    <FestiveShell maxWidthClass="max-w-2xl" centered>
      <FestiveCard className="text-center sm:p-10">
        <p className="text-xs font-semibold tracking-[0.28em] text-gold-shimmer uppercase">
          404 · Snowy Path Not Found
        </p>
        <h1 className="font-christmas-display mt-3 text-3xl font-bold text-champagne-ivory sm:text-4xl">
          This Trail Leads Into the Snow
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-ivory sm:text-base">
          The page you are looking for does not exist in Christmas Wonderland. Return to the main
          gathering hall to continue your Secret Santa experience.
        </p>
        <div className="mt-8">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-gold/60 bg-christmas-crimson px-6 py-3 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
          >
            Return to Christmas Wonderland
          </Link>
        </div>
      </FestiveCard>
    </FestiveShell>
  );
}
