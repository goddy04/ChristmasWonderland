"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminLogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleLogout() {
    setErrorMessage(null);
    setIsLoggingOut(true);

    try {
      const response = await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok && response.status !== 401) {
        setErrorMessage("Could not sign out cleanly. Please try again.");
        return;
      }

      router.push("/admin/login");
      router.refresh();
    } catch {
      setErrorMessage("Network error while signing out. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={isLoggingOut}
        onClick={handleLogout}
        className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-gold/50 bg-midnight-pine/85 px-5 py-2.5 text-sm font-semibold text-gold-shimmer transition hover:border-warm-gold hover:bg-christmas-crimson/70 hover:text-champagne-ivory disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
      >
        {isLoggingOut ? "Signing Out..." : "Sign Out"}
      </button>
      {errorMessage ? (
        <p role="alert" className="text-xs text-gold-shimmer">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
