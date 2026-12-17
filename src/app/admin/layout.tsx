import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FestiveShell } from "@/components/shared/FestiveShell";

export const metadata: Metadata = {
  title: "Administrator Portal — Christmas Wonderland",
  description: "Protected administrator control center for Christmas Wonderland.",
};

interface AdminLayoutProps {
  readonly children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <FestiveShell
      maxWidthClass="max-w-3xl"
      centered
      topBar={
        <>
          <Link
            href="/"
            className="font-christmas-display text-lg font-semibold text-gold-shimmer transition hover:text-champagne-ivory"
          >
            ✦ Christmas Wonderland
          </Link>
          <span className="rounded-full border border-warm-gold/40 bg-christmas-crimson/75 px-3 py-1 text-xs font-medium text-champagne-ivory">
            Administrator Area
          </span>
        </>
      }
    >
      {children}
    </FestiveShell>
  );
}
