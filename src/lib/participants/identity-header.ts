import { ValidationError } from "@/lib/errors/app-error";
import { validateParticipantName, type ValidatedParticipantName } from "@/lib/participants/name";

export const PARTICIPANT_IDENTITY_HEADER = "x-participant-name";

/**
 * Extracts, safely URI-decodes (for Unicode names sent over HTTP headers),
 * and validates the requesting participant's identity from `X-Participant-Name`.
 * Throws 400 MISSING_PARTICIPANT_IDENTITY when absent or malformed.
 */
export function requireParticipantIdentityFromRequest(request: Request): ValidatedParticipantName {
  const rawHeader = request.headers.get(PARTICIPANT_IDENTITY_HEADER);
  if (!rawHeader || !rawHeader.trim()) {
    throw new ValidationError(
      "Participant identity header (X-Participant-Name) is required.",
      { header: "X-Participant-Name" },
      "MISSING_PARTICIPANT_IDENTITY"
    );
  }

  let decoded = rawHeader;
  try {
    decoded = decodeURIComponent(rawHeader);
  } catch {
    decoded = rawHeader;
  }

  try {
    return validateParticipantName(decoded);
  } catch {
    throw new ValidationError(
      "Participant identity header (X-Participant-Name) is malformed.",
      { header: "X-Participant-Name" },
      "MISSING_PARTICIPANT_IDENTITY"
    );
  }
}

/**
 * Encodes a participant display name safely for transmission in the
 * `X-Participant-Name` HTTP header (supports full Unicode names).
 */
export function encodeParticipantIdentityHeader(displayName: string): string {
  return encodeURIComponent(displayName);
}
