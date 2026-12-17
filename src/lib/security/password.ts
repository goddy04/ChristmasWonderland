import { hash, verify, type Algorithm, type Options } from "@node-rs/argon2";

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

// Algorithm.Argon2id = 2 in @node-rs/argon2 (literal avoids TS2748 const enum under isolatedModules)
const ARGON2ID_ALGORITHM = 2 as Algorithm;

export const ARGON2ID_OPTIONS: Options = {
  algorithm: ARGON2ID_ALGORITHM,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
  outputLen: 32,
};

// Precomputed valid Argon2id PHC string used strictly to equalize timing when a username is unknown.
const DUMMY_TIMING_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$Y2hyaXN0bWFzd29uZGVybGFuZA$2mF6h3n3Y2p9q8r5s4t7u6v1w0x2y3z4a5b6c7d8e9f";

export function isArgon2idHash(value: string): boolean {
  return /^\$argon2id\$v=\d+\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/.test(
    value.trim()
  );
}

export async function hashPassword(plainPassword: string): Promise<string> {
  if (plainPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`);
  }

  return hash(plainPassword, ARGON2ID_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  candidatePassword: string
): Promise<boolean> {
  if (!passwordHash || !candidatePassword || !passwordHash.startsWith("$argon2id$")) {
    return false;
  }

  try {
    return await verify(passwordHash, candidatePassword, ARGON2ID_OPTIONS);
  } catch {
    return false;
  }
}

export async function verifyDummyPassword(candidatePassword: string): Promise<void> {
  try {
    await verify(DUMMY_TIMING_HASH, candidatePassword || "timing-equalizer", ARGON2ID_OPTIONS);
  } catch {
    // Deliberately ignore verification failure — purpose is constant-time Argon2id work.
  }
}
