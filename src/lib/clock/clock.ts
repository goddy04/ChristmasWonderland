export interface Clock {
  now(): Date;
  nowIso(): string;
  nowMs(): number;
}

export const systemClock: Clock = {
  now(): Date {
    return new Date();
  },
  nowIso(): string {
    return new Date().toISOString();
  },
  nowMs(): number {
    return Date.now();
  },
};

export function createFixedClock(timestamp: Date | string): Clock {
  const parsed = timestamp instanceof Date ? new Date(timestamp.getTime()) : new Date(timestamp);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid timestamp provided to createFixedClock.");
  }

  const fixedMs = parsed.getTime();
  const fixedIso = parsed.toISOString();

  return {
    now(): Date {
      return new Date(fixedMs);
    },
    nowIso(): string {
      return fixedIso;
    },
    nowMs(): number {
      return fixedMs;
    },
  };
}

export function isRevealTimeReached(
  revealAt: Date | string | null | undefined,
  clock: Clock = systemClock
): boolean {
  if (!revealAt) {
    return false;
  }

  const revealDate = revealAt instanceof Date ? revealAt : new Date(revealAt);
  if (Number.isNaN(revealDate.getTime())) {
    return false;
  }

  return clock.nowMs() >= revealDate.getTime();
}
