import { systemClock, type Clock } from "@/lib/clock/clock";
import { RateLimitError } from "@/lib/errors/app-error";

export interface RateLimiterOptions {
  readonly maxRequests: number;
  readonly windowMs: number;
  readonly clock?: Clock;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly clock: Clock;
  private readonly hits = new Map<string, number[]>();

  constructor(options: RateLimiterOptions) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.clock = options.clock ?? systemClock;
  }

  private prune(key: string, nowMs: number): number[] {
    const cutoff = nowMs - this.windowMs;
    const existing = this.hits.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.hits.delete(key);
    } else {
      this.hits.set(key, active);
    }
    return active;
  }

  public check(key: string): RateLimitResult {
    const nowMs = this.clock.nowMs();
    const active = this.prune(key, nowMs);

    if (active.length >= this.maxRequests) {
      const oldestMs = active[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, oldestMs + this.windowMs - nowMs);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }

  public consume(key: string): RateLimitResult {
    const nowMs = this.clock.nowMs();
    const active = this.prune(key, nowMs);

    if (active.length >= this.maxRequests) {
      const oldestMs = active[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, oldestMs + this.windowMs - nowMs);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    active.push(nowMs);
    this.hits.set(key, active);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }

  public assertAllowedAndConsume(key: string, message?: string): void {
    const result = this.consume(key);
    if (!result.allowed) {
      throw new RateLimitError(result.retryAfterSeconds, message);
    }
  }

  public reset(key: string): void {
    this.hits.delete(key);
  }

  public clearAll(): void {
    this.hits.clear();
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "local";
}

// Per API_SPECIFICATION.md Section 4.1 (kept exported for unit tests; NOT applied to admin login per Project Owner directive)
export const adminLoginRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 5,
  windowMs: 15 * 60 * 1000,
});

// Abuse-prevention sliding-window limiters on participant endpoints
export const participantRegisterRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 120,
  windowMs: 10 * 60 * 1000,
});

export const participantIdentifyRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 120,
  windowMs: 10 * 60 * 1000,
});

export const ornamentOpenRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 60,
  windowMs: 10 * 60 * 1000,
});

export function clearAllParticipantRateLimiters(): void {
  participantRegisterRateLimiter.clearAll();
  participantIdentifyRateLimiter.clearAll();
  ornamentOpenRateLimiter.clearAll();
}
