// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as loginRoute } from "@/app/api/admin/login/route";
import { POST as logoutRoute } from "@/app/api/admin/logout/route";
import { GET as sessionRoute } from "@/app/api/admin/session/route";
import { createFixedClock } from "@/lib/clock/clock";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/security/password";
import { adminLoginRateLimiter } from "@/lib/security/rate-limit";
import { ADMIN_SESSION_COOKIE_NAME, hashSessionToken } from "@/lib/security/session";
import {
  authenticateAdministrator,
  requireAdminSession,
  validateAdminSession,
} from "@/services/admin/auth-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
const TEST_ADMIN_USERNAME = "test_santa_admin";
const TEST_ADMIN_PASSWORD = "TestAdminSecretPassword#2026";
let originalDatabaseUrl: string | undefined;

async function resetAdminTables(): Promise<void> {
  await prisma.$transaction([prisma.adminSession.deleteMany(), prisma.administrator.deleteMany()]);
}

async function seedTestAdmin(): Promise<void> {
  const passwordHash = await hashPassword(TEST_ADMIN_PASSWORD);
  await prisma.administrator.create({
    data: {
      username: TEST_ADMIN_USERNAME,
      passwordHash,
    },
  });
}

function extractCookieToken(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) {
    return null;
  }
  const match = setCookieHeader.match(new RegExp(`${ADMIN_SESSION_COOKIE_NAME}=([^;]+)`));
  return match?.[1] ?? null;
}

describe("Phase 3 F3.1 — Administrator Argon2id Login, DB Sessions, Logout, CSRF & Rate Limit", () => {
  beforeEach(async () => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;
    await disconnectPrisma();
    adminLoginRateLimiter.clearAll();
    await resetAdminTables();
    await seedTestAdmin();
  });

  afterAll(async () => {
    adminLoginRateLimiter.clearAll();
    await resetAdminTables();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it("authenticates valid credentials, sets HttpOnly SameSite=Lax cookie, stores only SHA-256 hash in DB, and authorizes GET /api/admin/session", async () => {
    const loginReq = new Request("http://localhost:3000/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        "x-forwarded-for": "198.51.100.10",
      },
      body: JSON.stringify({
        username: "  TEST_SANTA_ADMIN  ",
        password: TEST_ADMIN_PASSWORD,
      }),
    });

    const loginRes = await loginRoute(loginReq);
    const loginBody = await loginRes.json();

    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("cache-control")).toBe("no-store");
    expect(loginBody.ok).toBe(true);
    expect(loginBody.data.authenticated).toBe(true);
    expect(loginBody.data.username).toBe(TEST_ADMIN_USERNAME);

    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toContain(`${ADMIN_SESSION_COOKIE_NAME}=`);
    expect(setCookie?.toLowerCase()).toContain("httponly");
    expect(setCookie?.toLowerCase()).toContain("samesite=lax");
    expect(setCookie?.toLowerCase()).toContain("path=/");

    const rawToken = extractCookieToken(setCookie);
    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);

    // Verify PostgreSQL stores ONLY SHA-256 hash, never raw cookie token
    const storedSessions = await prisma.adminSession.findMany();
    expect(storedSessions).toHaveLength(1);
    expect(storedSessions[0]?.tokenHash).toBe(hashSessionToken(rawToken!));
    expect(storedSessions[0]?.tokenHash).not.toBe(rawToken);

    // Authorized GET /api/admin/session succeeds
    const sessionReq = new Request("http://localhost:3000/api/admin/session", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE_NAME}=${rawToken}` },
    });
    const sessionRes = await sessionRoute(sessionReq);
    const sessionBody = await sessionRes.json();

    expect(sessionRes.status).toBe(200);
    expect(sessionBody.ok).toBe(true);
    expect(sessionBody.data.username).toBe(TEST_ADMIN_USERNAME);
  });

  it("rejects wrong password and unknown username with identical generic 401 INVALID_CREDENTIALS and blocks unauthenticated admin endpoints", async () => {
    const wrongPwRes = await loginRoute(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "x-forwarded-for": "198.51.100.11",
        },
        body: JSON.stringify({
          username: TEST_ADMIN_USERNAME,
          password: "IncorrectPassword#999",
        }),
      })
    );
    const wrongPwBody = await wrongPwRes.json();

    const unknownUserRes = await loginRoute(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "x-forwarded-for": "198.51.100.12",
        },
        body: JSON.stringify({
          username: "nonexistent_admin",
          password: "SomePassword#999",
        }),
      })
    );
    const unknownUserBody = await unknownUserRes.json();

    expect(wrongPwRes.status).toBe(401);
    expect(unknownUserRes.status).toBe(401);
    expect(wrongPwBody.error.code).toBe("INVALID_CREDENTIALS");
    expect(unknownUserBody.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongPwBody.error.message).toBe(unknownUserBody.error.message);
    expect(wrongPwRes.headers.get("set-cookie")).toBeNull();

    // Unauthenticated GET /api/admin/session & POST /api/admin/logout must fail 401
    const unauthSessionRes = await sessionRoute(
      new Request("http://localhost:3000/api/admin/session")
    );
    expect(unauthSessionRes.status).toBe(401);

    const unauthLogoutRes = await logoutRoute(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: { Origin: "http://localhost:3000" },
      })
    );
    expect(unauthLogoutRes.status).toBe(401);
  });

  it("revokes DB session on POST /api/admin/logout, clears cookie, and blocks reuse of the revoked token", async () => {
    const loginRes = await loginRoute(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "x-forwarded-for": "198.51.100.13",
        },
        body: JSON.stringify({
          username: TEST_ADMIN_USERNAME,
          password: TEST_ADMIN_PASSWORD,
        }),
      })
    );
    const rawToken = extractCookieToken(loginRes.headers.get("set-cookie"))!;

    const logoutRes = await logoutRoute(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          cookie: `${ADMIN_SESSION_COOKIE_NAME}=${rawToken}`,
        },
      })
    );
    const logoutBody = await logoutRes.json();

    expect(logoutRes.status).toBe(200);
    expect(logoutBody.data.authenticated).toBe(false);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");

    // Reusing the revoked cookie must fail 401 immediately
    const reuseRes = await sessionRoute(
      new Request("http://localhost:3000/api/admin/session", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE_NAME}=${rawToken}` },
      })
    );
    expect(reuseRes.status).toBe(401);
  });

  it("rejects expired administrator sessions cleanly using server UTC clock", async () => {
    const loginClock = createFixedClock("2026-12-20T10:00:00.000Z");
    const login = await authenticateAdministrator({
      username: TEST_ADMIN_USERNAME,
      password: TEST_ADMIN_PASSWORD,
      prisma,
      clock: loginClock,
      sessionTtlHours: 1,
    });

    // 1 second before expiration -> valid
    const stillValid = await validateAdminSession(login.rawToken, {
      prisma,
      clock: createFixedClock("2026-12-20T10:59:59.000Z"),
    });
    expect(stillValid?.username).toBe(TEST_ADMIN_USERNAME);

    // At exact expiration -> rejected
    const expired = await validateAdminSession(login.rawToken, {
      prisma,
      clock: createFixedClock("2026-12-20T11:00:00.000Z"),
    });
    expect(expired).toBeNull();

    await expect(
      requireAdminSession(login.rawToken, {
        prisma,
        clock: createFixedClock("2026-12-20T11:00:00.000Z"),
      })
    ).rejects.toMatchObject({ statusCode: 401, code: "ADMIN_UNAUTHORIZED" });
  });

  it("blocks cross-origin CSRF attempts with 403 and enforces 5-attempt login rate limit (429 + Retry-After)", async () => {
    const csrfRes = await loginRoute(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://attacker.example",
          "x-forwarded-for": "198.51.100.14",
        },
        body: JSON.stringify({
          username: TEST_ADMIN_USERNAME,
          password: TEST_ADMIN_PASSWORD,
        }),
      })
    );
    expect(csrfRes.status).toBe(403);

    // Exhaust 5 failed attempts from same IP + username
    for (let i = 0; i < 5; i += 1) {
      const attemptRes = await loginRoute(
        new Request("http://localhost:3000/api/admin/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
            "x-forwarded-for": "198.51.100.99",
          },
          body: JSON.stringify({
            username: TEST_ADMIN_USERNAME,
            password: `WrongPassAttempt#${i}`,
          }),
        })
      );
      expect(attemptRes.status).toBe(401);
    }

    // 6th attempt must be rate-limited 429 with Retry-After
    const blockedRes = await loginRoute(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "x-forwarded-for": "198.51.100.99",
        },
        body: JSON.stringify({
          username: TEST_ADMIN_USERNAME,
          password: TEST_ADMIN_PASSWORD,
        }),
      })
    );
    const blockedBody = await blockedRes.json();

    expect(blockedRes.status).toBe(429);
    expect(blockedBody.error.code).toBe("RATE_LIMITED");
    expect(Number(blockedRes.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
