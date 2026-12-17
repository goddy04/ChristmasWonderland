"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FestiveCard } from "@/components/shared/FestiveCard";

interface AdminLoginApiResponse {
  readonly ok: boolean;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export function AdminLogin() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUsername = username.trim();
    if (trimmedUsername.length < 3) {
      setErrorMessage("Please enter a valid administrator username.");
      return;
    }

    if (!password) {
      setErrorMessage("Please enter your administrator password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: trimmedUsername,
          password,
        }),
      });

      const payload = (await response.json()) as AdminLoginApiResponse;

      if (!response.ok || !payload.ok) {
        setErrorMessage(
          payload.error?.message ?? "Unable to sign in. Please check your credentials."
        );
        return;
      }

      setPassword("");
      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage("Network error while contacting the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FestiveCard
      as="section"
      ariaLabelledBy="admin-login-heading"
      className="mx-auto w-full max-w-md"
    >
      <div className="text-center">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-warm-gold/50 bg-midnight-pine/90 text-xl text-gold-shimmer shadow-[0_0_24px_rgba(212,175,55,0.28)]"
        >
          ✦
        </div>
        <p className="text-xs font-semibold tracking-[0.26em] text-gold-shimmer uppercase">
          Protected Access
        </p>
        <h1
          id="admin-login-heading"
          className="font-christmas-display mt-2 text-3xl font-bold text-champagne-ivory"
        >
          Administrator Sign In
        </h1>
        <p className="mt-2 text-sm text-muted-ivory">
          Sign in to configure participant limits, reveal timing, and game lifecycle controls.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-crimson-glow/70 bg-christmas-crimson/35 px-4 py-3 text-sm text-champagne-ivory"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div>
          <label
            htmlFor="admin-username"
            className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
          >
            Username
          </label>
          <input
            id="admin-username"
            name="username"
            type="text"
            autoComplete="username"
            required
            disabled={isSubmitting}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="mt-2 min-h-11 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm text-champagne-ivory placeholder:text-muted-ivory/45 focus:border-warm-gold focus:outline-none disabled:opacity-60"
            placeholder="admin"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold tracking-wider text-gold-shimmer uppercase"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="cursor-pointer text-xs font-medium text-muted-ivory underline decoration-warm-gold/40 underline-offset-4 transition hover:text-gold-shimmer"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="admin-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            disabled={isSubmitting}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 min-h-11 w-full rounded-xl border border-warm-gold/35 bg-midnight-pine/90 px-4 py-2.5 text-sm text-champagne-ivory placeholder:text-muted-ivory/45 focus:border-warm-gold focus:outline-none disabled:opacity-60"
            placeholder="Enter administrator password"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-warm-gold/65 bg-christmas-crimson px-6 py-3 text-sm font-semibold text-champagne-ivory shadow-lg transition hover:bg-crimson-glow disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-gold"
        >
          {isSubmitting ? "Verifying Credentials..." : "Sign In to Administrator Portal"}
        </button>
      </form>

      <div className="mt-6 border-t border-warm-gold/20 pt-4 text-center">
        <Link
          href="/"
          className="text-xs font-medium text-muted-ivory underline decoration-warm-gold/40 underline-offset-4 transition hover:text-gold-shimmer"
        >
          ← Return to Christmas Wonderland
        </Link>
      </div>
    </FestiveCard>
  );
}
