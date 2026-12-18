import Link from "next/link";
import { FestiveShell } from "@/components/shared/FestiveShell";
import { WonderlandExperience } from "@/components/wonderland/WonderlandExperience";
import { getPublicGameStatus } from "@/services/game/game-service";
import { getPublicTreeOrnaments } from "@/services/ornaments/tree-ornaments-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [gameStatus, treeData] = await Promise.all([
    getPublicGameStatus(),
    getPublicTreeOrnaments(),
  ]);

  return (
    <FestiveShell centered>
      <header className="mb-8 text-center">
        <div
          aria-hidden="true"
          className="starlight-glow mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-warm-gold/50 bg-deep-emerald/90 text-2xl text-gold-shimmer shadow-[0_0_28px_rgba(212,175,55,0.35)]"
        >
          ✦
        </div>
        <p className="mb-2 text-xs font-semibold tracking-[0.28em] text-gold-shimmer uppercase">
          Secret Santa &amp; Shared Christmas Tree
        </p>
        <h1 className="font-christmas-display text-4xl font-bold tracking-tight text-champagne-ivory sm:text-5xl md:text-6xl">
          Christmas Wonderland
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-ivory sm:text-base">
          Step inside our shared holiday tradition. Join by name, receive your secret Christmas
          child, and hang a heartfelt letter on the tree until the magical reveal.
        </p>
      </header>

      <WonderlandExperience initialStatus={gameStatus} initialOrnaments={treeData.ornaments} />

      <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-warm-gold/15 pt-6 text-xs text-muted-ivory">
        <Link
          href="/admin/login"
          className="text-gold-shimmer underline decoration-warm-gold/40 underline-offset-4 transition hover:text-champagne-ivory"
        >
          Admin Portal →
        </Link>
        <Link
          href="/api/game/status"
          className="underline decoration-warm-gold/30 underline-offset-4 transition hover:text-gold-shimmer"
        >
          /api/game/status
        </Link>
        <Link
          href="/api/health"
          className="underline decoration-warm-gold/30 underline-offset-4 transition hover:text-gold-shimmer"
        >
          /api/health
        </Link>
      </footer>
    </FestiveShell>
  );
}
