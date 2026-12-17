"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { FestiveShell } from "@/components/shared/FestiveShell";

interface GlobalErrorPageProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

export default function GlobalErrorPage({ error, reset }: GlobalErrorPageProps) {
  useEffect(() => {
    if (error.digest) {
      console.error("[ChristmasWonderland] Error boundary triggered", { digest: error.digest });
    }
  }, [error.digest]);

  return (
    <FestiveShell maxWidthClass="max-w-2xl" centered>
      <ErrorState
        title="Something Unexpected Happened"
        message="We encountered a brief interruption while preparing Christmas Wonderland. Your privacy and data remain safe — please try again or return to the entrance."
        code={error.digest}
        onRetry={reset}
        retryLabel="Try Again"
        actionHref="/"
        actionLabel="Return Home"
      />
    </FestiveShell>
  );
}
