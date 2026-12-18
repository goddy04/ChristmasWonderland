export interface CountdownParts {
  readonly totalMs: number;
  readonly isReached: boolean;
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly formatted: string;
}

/**
 * Computes remaining days, hours, minutes, and seconds until `targetIso`
 * relative to a server-calibrated `nowMs` timestamp.
 */
export function computeCountdownParts(
  targetIso: string | null | undefined,
  nowMs: number
): CountdownParts | null {
  if (!targetIso) {
    return null;
  }

  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return null;
  }

  const remainingMs = targetMs - nowMs;
  if (remainingMs <= 0) {
    return {
      totalMs: 0,
      isReached: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: "00d 00h 00m 00s",
    };
  }

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (value: number) => String(value).padStart(2, "0");

  return {
    totalMs: remainingMs,
    isReached: false,
    days,
    hours,
    minutes,
    seconds,
    formatted: `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}
