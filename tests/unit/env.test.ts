import { describe, expect, it } from "vitest";
import {
  EnvValidationError,
  getPublicRuntimeSummary,
  parseServerEnv,
  requireDatabaseEnv,
} from "@/lib/config/env";

describe("Environment configuration validation (src/lib/config/env.ts)", () => {
  it("applies safe defaults in development when optional vars are omitted", () => {
    const env = parseServerEnv({ NODE_ENV: "development" });

    expect(env.nodeEnv).toBe("development");
    expect(env.appUrl).toBe("http://localhost:3000");
    expect(env.adminUsername).toBe("admin");
    expect(env.adminSessionTtlHours).toBe(12);
    expect(env.logLevel).toBe("info");
    expect(env.databaseUrl).toBeUndefined();
  });

  it("normalizes trailing slashes on APP_URL and accepts valid PostgreSQL + Argon2id values", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      APP_URL: "https://wonderland.example.com///",
      DATABASE_URL: "postgresql://user:pass@db.example.com:5432/christmas?sslmode=require",
      DIRECT_URL: "postgres://user:pass@db.example.com:5432/christmas",
      ADMIN_USERNAME: "santa_admin",
      ADMIN_PASSWORD_HASH: "$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$aGFzaA",
      ADMIN_SESSION_TTL_HOURS: "24",
      LOG_LEVEL: "warn",
    });

    expect(env.appUrl).toBe("https://wonderland.example.com");
    expect(env.adminUsername).toBe("santa_admin");
    expect(env.adminSessionTtlHours).toBe(24);
    expect(env.logLevel).toBe("warn");
  });

  it("requires APP_URL explicitly in production", () => {
    expect(() => parseServerEnv({ NODE_ENV: "production" })).toThrowError(EnvValidationError);
  });

  it("rejects non-PostgreSQL DATABASE_URL and never echoes credentials in error output", () => {
    const fakeSecret = "mysql://root:UltraSecret99@localhost/db";
    let caught: unknown;
    try {
      parseServerEnv({ NODE_ENV: "development", DATABASE_URL: fakeSecret });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EnvValidationError);
    expect((caught as Error).message).toContain("DATABASE_URL");
    expect((caught as Error).message).not.toContain("UltraSecret99");
  });

  it("rejects non-Argon2id ADMIN_PASSWORD_HASH and out-of-range session TTL boundaries", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "development",
        ADMIN_PASSWORD_HASH: "plaintext-password",
      })
    ).toThrowError(EnvValidationError);

    expect(() =>
      parseServerEnv({
        NODE_ENV: "development",
        ADMIN_SESSION_TTL_HOURS: "0",
      })
    ).toThrowError(EnvValidationError);

    expect(() =>
      parseServerEnv({
        NODE_ENV: "development",
        ADMIN_SESSION_TTL_HOURS: "169",
      })
    ).toThrowError(EnvValidationError);
  });

  it("enforces DATABASE_URL presence in requireDatabaseEnv", () => {
    expect(() => requireDatabaseEnv({ NODE_ENV: "development" })).toThrowError(EnvValidationError);

    const db = requireDatabaseEnv({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://u:p@localhost:5432/cw",
    });
    expect(db.databaseUrl).toBe("postgresql://u:p@localhost:5432/cw");
  });

  it("exposes strictly non-sensitive runtime summary booleans", () => {
    const env = parseServerEnv({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://u:secret@localhost:5432/cw",
      ADMIN_PASSWORD_HASH: "$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$aGFzaA",
    });

    const summary = getPublicRuntimeSummary(env);
    const serialized = JSON.stringify(summary);

    expect(summary).toEqual({
      configValid: true,
      databaseConfigured: true,
      adminBootstrapConfigured: true,
      sessionTtlHours: 12,
      logLevel: "info",
    });
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("argon2id");
  });
});
