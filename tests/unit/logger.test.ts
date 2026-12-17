import { describe, expect, it } from "vitest";
import { createFixedClock } from "@/lib/clock/clock";
import {
  createLogger,
  redactSensitiveData,
  scrubSensitiveString,
  type LogEntry,
} from "@/lib/logging/logger";

describe("Structured redacting logger (src/lib/logging/logger.ts)", () => {
  it("redacts sensitive keys deeply across nested objects and arrays", () => {
    const redacted = redactSensitiveData({
      event: "admin.login",
      password: "my-secret-password",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$abc$def",
      headers: {
        cookie: "cw_admin_session=deadbeef",
        authorization: "Bearer abcdef123456",
        "x-participant-name": "Godwin",
      },
      contribution: {
        messageContent: "Secret Santa private letter",
        ornamentDesignId: "crimson-gold-bauble",
      },
      databaseUrl: "postgresql://user:secret@host:5432/db",
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.passwordHash).toBe("[REDACTED]");
    expect(redacted.databaseUrl).toBe("[REDACTED]");
    expect((redacted.headers as Record<string, unknown>).cookie).toBe("[REDACTED]");
    expect((redacted.headers as Record<string, unknown>).authorization).toBe("[REDACTED]");
    expect((redacted.headers as Record<string, unknown>)["x-participant-name"]).toBe("[REDACTED]");
    expect((redacted.contribution as Record<string, unknown>).messageContent).toBe("[REDACTED]");
    expect((redacted.contribution as Record<string, unknown>).ornamentDesignId).toBe(
      "crimson-gold-bauble"
    );
  });

  it("scrubs embedded database credentials, Bearer tokens, and Argon2 hashes from strings", () => {
    const raw =
      "Failed connecting to postgresql://alice:TopSecret!@db.neon.tech/cw with Bearer tok_999 and $argon2id$v=19$m=65536$salt$hash";
    const scrubbed = scrubSensitiveString(raw);

    expect(scrubbed).not.toContain("TopSecret!");
    expect(scrubbed).not.toContain("tok_999");
    expect(scrubbed).not.toContain("$argon2id$");
    expect(scrubbed).toContain("postgresql://[REDACTED]@db.neon.tech/cw");
    expect(scrubbed).toContain("Bearer [REDACTED]");
  });

  it("handles circular object graphs safely without infinite recursion", () => {
    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;

    const result = redactSensitiveData(circular) as Record<string, unknown>;
    expect(result.ok).toBe(true);
    expect(result.self).toBe("[Circular]");
  });

  it("filters entries by configured LOG_LEVEL and emits UTC JSON timestamps", () => {
    const captured: { entry: LogEntry; json: string }[] = [];
    const clock = createFixedClock("2026-12-25T00:00:00.000Z");
    const log = createLogger({
      level: "warn",
      clock,
      sink: (entry, json) => captured.push({ entry, json }),
    });

    log.debug("ignored.debug");
    log.info("ignored.info");
    log.warn("kept.warn", { token: "should-not-appear", count: 3 });
    log.error("kept.error");

    expect(captured).toHaveLength(2);
    expect(captured[0]?.entry.timestamp).toBe("2026-12-25T00:00:00.000Z");
    expect(captured[0]?.entry.level).toBe("warn");
    expect(captured[0]?.json).not.toContain("should-not-appear");
    expect(captured[0]?.json).toContain("[REDACTED]");
    expect(captured[1]?.entry.level).toBe("error");
  });
});
