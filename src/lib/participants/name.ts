import { ValidationError } from "@/lib/errors/app-error";

export const PARTICIPANT_NAME_MIN_LENGTH = 2;
export const PARTICIPANT_NAME_MAX_LENGTH = 50;

// Invisible zero-width characters & BOM that could spoof visually identical duplicates
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\u2060\uFEFF]/g;
// Mobile/typographic smart quotes and dashes normalized to standard ASCII equivalents
const SMART_APOSTROPHE_REGEX = /[\u2018\u2019\u201B\u2032]/g;
const SMART_DASH_REGEX = /[\u2010-\u2015\u2212]/g;

// Allowed characters per API_SPECIFICATION.md Section 3.2:
// Unicode letters, digits, spaces, apostrophe ('), hyphen (-), and period (.)
const ALLOWED_NAME_REGEX = /^[\p{L}\p{N}\s'.-]+$/u;
const CONTAINS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

export interface ValidatedParticipantName {
  readonly displayName: string;
  readonly normalizedName: string;
}

/**
 * Strips invisible zero-width characters, applies Unicode NFKC normalization,
 * harmonizes smart mobile apostrophes/dashes, trims surrounding whitespace,
 * and collapses any sequence of Unicode whitespace (spaces, tabs, NBSP, newlines)
 * into a single ASCII space while preserving user-intended capitalization.
 */
export function sanitizeParticipantDisplayName(rawName: string): string {
  return rawName
    .replace(ZERO_WIDTH_REGEX, "")
    .normalize("NFKC")
    .replace(SMART_APOSTROPHE_REGEX, "'")
    .replace(SMART_DASH_REGEX, "-")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Canonical normalized form used for case-insensitive, Unicode-canonical, and
 * whitespace-normalized uniqueness checks and participant identity lookup.
 */
export function normalizeParticipantName(rawName: string): string {
  return sanitizeParticipantDisplayName(rawName).toLowerCase();
}

/**
 * Returns true if two raw participant name inputs collide under the canonical
 * case-insensitive and whitespace-normalized matching rule.
 */
export function areParticipantNamesEquivalent(firstName: string, secondName: string): boolean {
  const firstNormalized = normalizeParticipantName(firstName);
  const secondNormalized = normalizeParticipantName(secondName);
  return firstNormalized.length > 0 && firstNormalized === secondNormalized;
}

/**
 * Validates and normalizes a participant display name according to
 * API_SPECIFICATION.md Section 3.2. Throws ValidationError on violation.
 */
export function validateParticipantName(rawName: unknown): ValidatedParticipantName {
  if (typeof rawName !== "string") {
    throw new ValidationError("Please enter your name.", { field: "name" });
  }

  const displayName = sanitizeParticipantDisplayName(rawName);

  if (displayName.length < PARTICIPANT_NAME_MIN_LENGTH) {
    throw new ValidationError(
      `Name must be at least ${PARTICIPANT_NAME_MIN_LENGTH} characters long.`,
      {
        field: "name",
        minLength: PARTICIPANT_NAME_MIN_LENGTH,
      }
    );
  }

  if (displayName.length > PARTICIPANT_NAME_MAX_LENGTH) {
    throw new ValidationError(`Name cannot exceed ${PARTICIPANT_NAME_MAX_LENGTH} characters.`, {
      field: "name",
      maxLength: PARTICIPANT_NAME_MAX_LENGTH,
    });
  }

  if (!ALLOWED_NAME_REGEX.test(displayName) || !CONTAINS_ALPHANUMERIC_REGEX.test(displayName)) {
    throw new ValidationError(
      "Name may only contain letters, numbers, spaces, apostrophes, hyphens, and periods.",
      { field: "name" }
    );
  }

  return {
    displayName,
    normalizedName: displayName.toLowerCase(),
  };
}
