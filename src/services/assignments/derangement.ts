import { randomInt } from "node:crypto";
import { AppError } from "@/lib/errors/app-error";
import { MIN_PARTICIPANT_LIMIT } from "@/services/game/state-machine";

export interface SecretSantaPair {
  readonly santaParticipantId: string;
  readonly childParticipantId: string;
}

/**
 * Cryptographic random integer provider returning an integer uniformly in [0, maxExclusive).
 */
export type RandomIntProvider = (maxExclusive: number) => number;

export interface DerangementOptions {
  readonly randomIntFn?: RandomIntProvider;
  readonly maxAttempts?: number;
}

const DEFAULT_MAX_ATTEMPTS = 256;

const defaultCsprngInt: RandomIntProvider = (maxExclusive: number): number =>
  randomInt(0, maxExclusive);

/**
 * Unbiased Fisher-Yates shuffle using a cryptographically secure random integer source.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  randomIntFn: RandomIntProvider = defaultCsprngInt
): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const swapIndex = randomIntFn(i + 1);
    const current = result[i]!;
    result[i] = result[swapIndex]!;
    result[swapIndex] = current;
  }

  return result;
}

function hasFixedPoint(source: readonly string[], candidate: readonly string[]): boolean {
  for (let i = 0; i < source.length; i += 1) {
    if (source[i] === candidate[i]) {
      return true;
    }
  }
  return false;
}

/**
 * Generates a uniformly random Secret Santa derangement over an arbitrary set of
 * N >= 3 unique participant IDs using CSPRNG rejection-sampled Fisher-Yates.
 *
 * Mathematical guarantees:
 * - Zero self-assignments (santaParticipantId !== childParticipantId for all i)
 * - Exact 1-to-1 bijection (every participant gives once and receives once)
 * - Strictly uniform distribution over all !N valid derangements (includes both
 *   single N-cycles and disjoint multi-cycle derangements for N >= 4)
 */
export function generateSecretSantaDerangement(
  participantIds: readonly string[],
  options: DerangementOptions = {}
): readonly SecretSantaPair[] {
  if (participantIds.length < MIN_PARTICIPANT_LIMIT) {
    throw new AppError({
      statusCode: 500,
      code: "INTERNAL_SERVER_ERROR",
      message: `Secret Santa derangement requires at least ${MIN_PARTICIPANT_LIMIT} participants.`,
      expose: false,
    });
  }

  const uniqueIds = new Set(participantIds);
  if (uniqueIds.size !== participantIds.length) {
    throw new AppError({
      statusCode: 500,
      code: "INTERNAL_SERVER_ERROR",
      message: "Secret Santa derangement received duplicate participant IDs.",
      expose: false,
    });
  }

  const randomIntFn = options.randomIntFn ?? defaultCsprngInt;
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const shuffled = fisherYatesShuffle(participantIds, randomIntFn);
    if (!hasFixedPoint(participantIds, shuffled)) {
      return participantIds.map((santaParticipantId, index) => ({
        santaParticipantId,
        childParticipantId: shuffled[index]!,
      }));
    }
  }

  throw new AppError({
    statusCode: 500,
    code: "INTERNAL_SERVER_ERROR",
    message: "Failed to generate a valid Secret Santa derangement within maximum attempts.",
    expose: false,
  });
}
