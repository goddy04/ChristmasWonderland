import { describe, expect, it } from "vitest";
import {
  formatDateTimeInZone,
  isValidIanaTimeZone,
  localDateTimeToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "@/lib/time/timezone";

describe("Timezone conversion & IANA validation (Phase 3 F3.2)", () => {
  it("validates IANA timezones accurately and rejects invalid zones", () => {
    expect(isValidIanaTimeZone("UTC")).toBe(true);
    expect(isValidIanaTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidIanaTimeZone("America/New_York")).toBe(true);
    expect(isValidIanaTimeZone("Pacific/Auckland")).toBe(true);

    expect(isValidIanaTimeZone("")).toBe(false);
    expect(isValidIanaTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidIanaTimeZone("Not_A_Timezone")).toBe(false);
  });

  it("converts local datetime-local values across half-hour and DST timezones into exact UTC ISO timestamps", () => {
    // Asia/Kolkata is fixed UTC+05:30 -> 18:30 IST = 13:00 UTC
    expect(localDateTimeToUtcIso("2026-12-25T18:30", "Asia/Kolkata")).toBe(
      "2026-12-25T13:00:00.000Z"
    );

    // America/New_York in December is EST (UTC-05:00) -> 18:30 EST = 23:30 UTC
    expect(localDateTimeToUtcIso("2026-12-25T18:30", "America/New_York")).toBe(
      "2026-12-25T23:30:00.000Z"
    );

    // America/New_York in July is EDT (UTC-04:00) -> 18:30 EDT = 22:30 UTC
    expect(localDateTimeToUtcIso("2026-07-15T18:30", "America/New_York")).toBe(
      "2026-07-15T22:30:00.000Z"
    );

    // UTC identity conversion
    expect(localDateTimeToUtcIso("2026-12-25T00:00", "UTC")).toBe("2026-12-25T00:00:00.000Z");
  });

  it("round-trips UTC ISO timestamps back to HTML datetime-local strings in any IANA timezone", () => {
    expect(utcIsoToLocalDateTimeInput("2026-12-25T13:00:00.000Z", "Asia/Kolkata")).toBe(
      "2026-12-25T18:30"
    );
    expect(utcIsoToLocalDateTimeInput("2026-12-25T23:30:00.000Z", "America/New_York")).toBe(
      "2026-12-25T18:30"
    );
    expect(utcIsoToLocalDateTimeInput("2026-12-25T00:00:00.000Z", "UTC")).toBe("2026-12-25T00:00");
  });

  it("rejects malformed local dates and formats valid UTC timestamps cleanly", () => {
    expect(() => localDateTimeToUtcIso("2026-02-30T10:00", "UTC")).toThrow();
    expect(() => localDateTimeToUtcIso("invalid", "UTC")).toThrow();
    expect(() => localDateTimeToUtcIso("2026-12-25T18:30", "Mars/Olympus")).toThrow();

    const formatted = formatDateTimeInZone("2026-12-25T13:00:00.000Z", "UTC");
    expect(formatted).toContain("2026");
    expect(formatDateTimeInZone("not-a-date", "UTC")).toBe("");
  });
});
