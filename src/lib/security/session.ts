import crypto from "node:crypto";
import { getAppEnv } from "@/lib/config/env";

export const ADMIN_SESSION_COOKIE_NAME = "cw_admin_session";

const RAW_TOKEN_HEX_PATTERN = /^[a-f0-9]{64}$/i;

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function isValidRawSessionToken(token: string | undefined | null): token is string {
  return typeof token === "string" && RAW_TOKEN_HEX_PATTERN.test(token);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export interface SessionCookieOptions {
  readonly httpOnly: true;
  readonly sameSite: "lax";
  readonly path: "/";
  readonly secure: boolean;
  readonly maxAge: number;
}

export function buildAdminSessionCookieOptions(maxAgeSeconds?: number): SessionCookieOptions {
  const env = getAppEnv();
  const isSecure = env.nodeEnv === "production" || env.appUrl.startsWith("https://");
  const resolvedMaxAge = maxAgeSeconds ?? env.adminSessionTtlHours * 3600;

  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isSecure,
    maxAge: resolvedMaxAge,
  };
}

export function buildClearedAdminSessionCookieOptions(): SessionCookieOptions {
  return buildAdminSessionCookieOptions(0);
}
