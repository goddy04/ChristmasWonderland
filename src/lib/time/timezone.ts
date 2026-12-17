export const COMMON_TIMEZONES: readonly string[] = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Dublin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
];

const LOCAL_DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isValidIanaTimeZone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed || trimmed.length > 64) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function getDefaultBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && isValidIanaTimeZone(resolved)) {
      return resolved;
    }
  } catch {
    // Fall back to UTC if runtime lacks Intl timezone metadata
  }
  return "UTC";
}

interface WallClockParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function extractWallClockParts(date: Date, timeZone: string): WallClockParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((part) => part.type === type)?.value;
    return found ? Number.parseInt(found, 10) : 0;
  };

  const rawHour = lookup("hour");
  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: lookup("minute"),
    second: lookup("second"),
  };
}

function getWallClockAsUtcMs(utcMs: number, timeZone: string): number {
  const parts = extractWallClockParts(new Date(utcMs), timeZone);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

/**
 * Converts a local HTML datetime-local value (`YYYY-MM-DDTHH:mm`) interpreted
 * in the specified IANA timezone into a canonical UTC ISO 8601 timestamp (`...Z`).
 */
export function localDateTimeToUtcIso(localDateTimeValue: string, timeZone: string): string {
  const trimmedTz = timeZone.trim();
  if (!isValidIanaTimeZone(trimmedTz)) {
    throw new Error(`Invalid IANA timezone: ${timeZone}`);
  }

  const match = LOCAL_DATETIME_REGEX.exec(localDateTimeValue.trim());
  if (!match) {
    throw new Error("Local date/time must match YYYY-MM-DDTHH:mm format.");
  }

  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);
  const hour = Number.parseInt(match[4]!, 10);
  const minute = Number.parseInt(match[5]!, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    throw new Error("Local date/time contains out-of-range calendar fields.");
  }

  const targetWallUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const checkDate = new Date(targetWallUtcMs);
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new Error("Local date/time is not a valid calendar date.");
  }

  // Two-pass offset refinement handles DST transitions accurately.
  const firstOffsetMs = getWallClockAsUtcMs(targetWallUtcMs, trimmedTz) - targetWallUtcMs;
  const firstGuessUtcMs = targetWallUtcMs - firstOffsetMs;
  const secondOffsetMs = getWallClockAsUtcMs(firstGuessUtcMs, trimmedTz) - firstGuessUtcMs;
  const resolvedUtcMs = targetWallUtcMs - secondOffsetMs;

  return new Date(resolvedUtcMs).toISOString();
}

/**
 * Converts a UTC ISO 8601 string into an HTML `datetime-local` value
 * (`YYYY-MM-DDTHH:mm`) rendered in the given IANA timezone.
 */
export function utcIsoToLocalDateTimeInput(utcIso: string, timeZone: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const safeTz = isValidIanaTimeZone(timeZone) ? timeZone.trim() : "UTC";
  const parts = extractWallClockParts(date, safeTz);
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

/**
 * Formats a UTC ISO timestamp for human confirmation in a specific IANA timezone.
 */
export function formatDateTimeInZone(utcIso: string, timeZone: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const safeTz = isValidIanaTimeZone(timeZone) ? timeZone.trim() : "UTC";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}
