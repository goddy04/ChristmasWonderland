import { ValidationError } from "@/lib/errors/app-error";

export const PARTICIPANT_NAME_MIN_LENGTH = 2;
export const PARTICIPANT_NAME_MAX_LENGTH = 50;

// Allowed characters per API_SPECIFICATION.md Section 3.2:
// Unicode letters, digits, spaces, apostrophe ('), hyphen (-), and period (.)
const ALLOWED_NAME_REGEX = /^[\p{L}\p{N}\s'.-]+$/u;
const CONTAINS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

export interface ValidatedParticipantName {
  readonly displayName: string;
  readonly normalizedName: string;
}

/**
 * Trims surrounding whitespace and collapses repeated internal whitespace
 * into a single space while preserving user-intended capitalization.
 */
export function sanitizeParticipantDisplayName(rawName: string): string {
  return rawName.trim().replace(/\s+/g, " ");
}

/**
 * Canonical normalized form used for case-insensitive and whitespace-normalized
 * uniqueness checks and identity lookup.
 */
export function normalizeParticipantName(rawName: string): string {
  return sanitizeParticipantDisplayName(rawName).toLowerCase();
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
