import { AppError } from "@/lib/errors/app-error";
import type { SecretSantaPair } from "@/services/assignments/derangement";
import { MIN_PARTICIPANT_LIMIT } from "@/services/game/state-machine";

export type AssignmentViolationCode =
  | "INSUFFICIENT_PARTICIPANTS"
  | "DUPLICATE_INPUT_PARTICIPANT"
  | "COUNT_MISMATCH"
  | "SELF_ASSIGNMENT"
  | "UNKNOWN_SANTA"
  | "UNKNOWN_CHILD"
  | "DUPLICATE_SANTA"
  | "DUPLICATE_CHILD"
  | "MISSING_SANTA"
  | "MISSING_CHILD";

export interface AssignmentViolation {
  readonly code: AssignmentViolationCode;
  readonly message: string;
}

export type AssignmentValidationResult =
  | { readonly valid: true; readonly violations: readonly [] }
  | { readonly valid: false; readonly violations: readonly AssignmentViolation[] };

/**
 * Formally verifies all Secret Santa bijection and non-self invariants:
 * 1. At least MIN_PARTICIPANT_LIMIT (3) unique participants exist.
 * 2. Exact count match: pairs.length === participantIds.length.
 * 3. Zero self-assignments: santaParticipantId !== childParticipantId for every pair.
 * 4. Domain integrity: every Santa and every Child belongs strictly to participantIds.
 * 5. Exact 1-to-1 bijection: every participant appears once as Santa (out-degree = 1)
 *    and once as Christmas Child (in-degree = 1).
 */
export function validateSecretSantaAssignments(
  participantIds: readonly string[],
  pairs: readonly SecretSantaPair[]
): AssignmentValidationResult {
  const violations: AssignmentViolation[] = [];

  if (participantIds.length < MIN_PARTICIPANT_LIMIT) {
    violations.push({
      code: "INSUFFICIENT_PARTICIPANTS",
      message: `At least ${MIN_PARTICIPANT_LIMIT} participants are required for Secret Santa assignments.`,
    });
  }

  const validParticipantSet = new Set<string>();
  for (const id of participantIds) {
    if (validParticipantSet.has(id)) {
      violations.push({
        code: "DUPLICATE_INPUT_PARTICIPANT",
        message: "Input participant list contains duplicate participant IDs.",
      });
      break;
    }
    validParticipantSet.add(id);
  }

  if (pairs.length !== participantIds.length) {
    violations.push({
      code: "COUNT_MISMATCH",
      message: `Expected ${participantIds.length} assignments but received ${pairs.length}.`,
    });
  }

  const seenSantas = new Set<string>();
  const seenChildren = new Set<string>();

  for (const pair of pairs) {
    if (pair.santaParticipantId === pair.childParticipantId) {
      violations.push({
        code: "SELF_ASSIGNMENT",
        message: "Self-assignment detected (Santa cannot be assigned to themselves).",
      });
    }

    if (!validParticipantSet.has(pair.santaParticipantId)) {
      violations.push({
        code: "UNKNOWN_SANTA",
        message: "Assignment contains a Santa participant ID outside the active game.",
      });
    }

    if (!validParticipantSet.has(pair.childParticipantId)) {
      violations.push({
        code: "UNKNOWN_CHILD",
        message: "Assignment contains a Christmas Child participant ID outside the active game.",
      });
    }

    if (seenSantas.has(pair.santaParticipantId)) {
      violations.push({
        code: "DUPLICATE_SANTA",
        message: "A participant was assigned as Secret Santa more than once.",
      });
    } else {
      seenSantas.add(pair.santaParticipantId);
    }

    if (seenChildren.has(pair.childParticipantId)) {
      violations.push({
        code: "DUPLICATE_CHILD",
        message: "A participant was assigned as Christmas Child more than once.",
      });
    } else {
      seenChildren.add(pair.childParticipantId);
    }
  }

  for (const id of validParticipantSet) {
    if (!seenSantas.has(id)) {
      violations.push({
        code: "MISSING_SANTA",
        message:
          "One or more registered participants are missing an outgoing Secret Santa pairing.",
      });
      break;
    }
  }

  for (const id of validParticipantSet) {
    if (!seenChildren.has(id)) {
      violations.push({
        code: "MISSING_CHILD",
        message:
          "One or more registered participants are missing an incoming Secret Santa pairing.",
      });
      break;
    }
  }

  if (violations.length > 0) {
    return { valid: false, violations };
  }

  return { valid: true, violations: [] };
}

/**
 * Asserts all Secret Santa invariants hold before database persistence.
 * Throws a non-exposed internal AppError (never leaking participant IDs/names).
 */
export function assertValidSecretSantaAssignments(
  participantIds: readonly string[],
  pairs: readonly SecretSantaPair[]
): void {
  const result = validateSecretSantaAssignments(participantIds, pairs);
  if (!result.valid) {
    const codes = Array.from(new Set(result.violations.map((v) => v.code))).join(", ");
    throw new AppError({
      statusCode: 500,
      code: "INTERNAL_SERVER_ERROR",
      message: `Secret Santa assignment invariant check failed: ${codes}`,
      expose: false,
    });
  }
}
