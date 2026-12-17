// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  hashPassword,
  isArgon2idHash,
  verifyDummyPassword,
  verifyPassword,
} from "@/lib/security/password";

describe("Argon2id administrator password security (src/lib/security/password.ts)", () => {
  it("hashes valid passwords into unique Argon2id PHC strings and verifies accurately", async () => {
    const plain = "WinterWonderland#2026!";
    const hash1 = await hashPassword(plain);
    const hash2 = await hashPassword(plain);

    expect(hash1).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(isArgon2idHash(hash1)).toBe(true);
    expect(hash1).not.toBe(hash2);

    expect(await verifyPassword(hash1, plain)).toBe(true);
    expect(await verifyPassword(hash2, plain)).toBe(true);
    expect(await verifyPassword(hash1, "WrongPassword#2026!")).toBe(false);
  });

  it("rejects short passwords below minimum length", async () => {
    await expect(hashPassword("short123")).rejects.toThrow(/at least 12 characters/i);
  });

  it("safely returns false on malformed or non-Argon2id hashes and supports dummy timing verification", async () => {
    expect(isArgon2idHash("plaintext-not-a-hash")).toBe(false);
    expect(await verifyPassword("plaintext-not-a-hash", "plaintext-not-a-hash")).toBe(false);
    expect(await verifyPassword("", "anything")).toBe(false);
    await expect(verifyDummyPassword("unknown-attempt")).resolves.toBeUndefined();
  });
});
