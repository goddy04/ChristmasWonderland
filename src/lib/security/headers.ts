export interface SecurityHeaderEntry {
  readonly key: string;
  readonly value: string;
}

/**
 * Builds hardened HTTP security headers compatible with Next.js 15,
 * Tailwind CSS v4, local Fontsource fonts, Framer Motion, and Three.js/WebGL.
 */
export function buildSecurityHeaders(isProduction: boolean): SecurityHeaderEntry[] {
  const cspDirectives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    // Next.js runtime + Three.js/WebGL shader/worker blobs
    isProduction
      ? "script-src 'self' 'unsafe-inline' blob:"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' blob: data:",
    "worker-src 'self' blob:",
  ];

  const headers: SecurityHeaderEntry[] = [
    { key: "Content-Security-Policy", value: cspDirectives.join("; ") },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    },
  ];

  if (isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}
