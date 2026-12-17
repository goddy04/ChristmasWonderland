import { describe, expect, it } from "vitest";
import { createFixedClock, type Clock } from "@/lib/clock/clock";
import { ForbiddenError, RateLimitError } from "@/lib/errors/app-error";
import { assertValidAdminOrigin } from "@/lib/security/csrf";
import { getClientIp, SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import {
  generateSessionToken,
  hashSessionToken,
  isValidRawSessionToken,
} from "@/lib/security/session";

describe("Phase 3 F3.1 — Security primitives (rate limit, CSRF, session tokens)", () => {
  it("enforces sliding-window rate limits and resets after window expiration or manual reset", () => {
    let currentMs = Date.parse("2026-12-20T12:00:00.000Z");
    const mutableClock: Clock = {
      now: () => new Date(currentMs),
      nowIso: () => new Date(currentMs).toISOString(),
      nowMs: () => currentMs,
    };

    const limiter = new SlidingWindowRateLimiter({
      maxRequests: 3,
      windowMs: 60_000,
      clock: mutableClock,
    });

    limiter.assertAllowedAndConsume("1.2.3.4:admin");
    limiter.assertAllowedAndConsume("1.2.3.4:admin");
    limiter.assertAllowedAndConsume("1.2.3.4:admin");

    expect(() => limiter.assertAllowedAndConsume("1.2.3.4:admin")).toThrowError(RateLimitError);

    // Advance past window -> allowed again
    currentMs += 60_001;
    expect(() => limiter.assertAllowedAndConsume("1.2.3.4:admin")).not.toThrow();

    // Reset clears counter cleanly
    limiter.reset("1.2.3.4:admin");
    expect(limiter.check("1.2.3.4:admin").remaining).toBe(3);

    const fixed = createFixedClock("2026-12-20T12:00:00.000Z");
    expect(fixed.nowMs()).toBeGreaterThan(0);
  });

  it("extracts client IP safely from proxy headers with local fallback", () => {
    const req1 = new Request("http://localhost:3000/api/admin/login", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    expect(getClientIp(req1)).toBe("203.0.113.9");

    const req2 = new Request("http://localhost:3000/api/admin/login", {
      headers: { "x-real-ip": "198.51.100.7" },
    });
    expect(getClientIp(req2)).toBe("198.51.100.7");

    const req3 = new Request("http://localhost:3000/api/admin/login");
    expect(getClientIp(req3)).toBe("local");
  });

  it("accepts same-origin requests and blocks cross-origin CSRF requests with 403 CSRF_REJECTED", () => {
    const validReq = new Request("http://localhost:3000/api/admin/login", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    expect(() => assertValidAdminOrigin(validReq, "http://localhost:3000")).not.toThrow();

    const evilOriginReq = new Request("http://localhost:3000/api/admin/login", {
      method: "POST",
      headers: { origin: "https://evil.example.com" },
    });
    expect(() => assertValidAdminOrigin(evilOriginReq, "http://localhost:3000")).toThrowError(
      ForbiddenError
    );

    const evilRefererReq = new Request("http://localhost:3000/api/admin/logout", {
      method: "POST",
      headers: { referer: "https://evil.example.com/phish" },
    });
    expect(() => assertValidAdminOrigin(evilRefererReq, "http://localhost:3000")).toThrowError(
      ForbiddenError
    );

    const crossSiteFetchReq = new Request("http://localhost:3000/api/admin/logout", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(() => assertValidAdminOrigin(crossSiteFetchReq, "http://localhost:3000")).toThrowError(
      ForbiddenError
    );
  });

  it("generates unique 64-hex opaque session tokens and deterministic 64-hex SHA-256 hashes", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();

    expect(isValidRawSessionToken(t1)).toBe(true);
    expect(isValidRawSessionToken(t2)).toBe(true);
    expect(t1).not.toBe(t2);
    expect(isValidRawSessionToken("too-short")).toBe(false);

    const h1 = hashSessionToken(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).toBe(hashSessionToken(t1));
    expect(h1).not.toBe(t1);
  });
});
