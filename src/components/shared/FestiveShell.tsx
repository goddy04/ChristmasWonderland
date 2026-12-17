import type { ReactNode } from "react";

export interface FestiveShellProps {
  readonly children: ReactNode;
  readonly topBar?: ReactNode;
  readonly maxWidthClass?: string;
  readonly centered?: boolean;
}

export function FestiveShell({
  children,
  topBar,
  maxWidthClass = "max-w-5xl",
  centered = false,
}: FestiveShellProps) {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:border focus:border-warm-gold focus:bg-midnight-pine focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-gold-shimmer focus:shadow-lg"
      >
        Skip to main content
      </a>

      {topBar ? (
        <header className="w-full border-b border-warm-gold/20 bg-midnight-pine/70 backdrop-blur-md">
          <div
            className={`mx-auto flex w-full ${maxWidthClass} items-center justify-between px-4 py-3 sm:px-8`}
          >
            {topBar}
          </div>
        </header>
      ) : null}

      <main
        id="main-content"
        className={`mx-auto flex w-full flex-1 flex-col px-4 py-10 sm:px-8 sm:py-14 ${maxWidthClass} ${
          centered ? "justify-center" : ""
        }`}
      >
        {children}
      </main>
    </div>
  );
}
