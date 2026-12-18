// @vitest-environment node
import "dotenv/config";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as adminGameRoute } from "@/app/api/admin/game/route";
import { POST as adminConfigureRoute } from "@/app/api/admin/game/configure/route";
import { POST as adminResetRoute } from "@/app/api/admin/game/reset/route";
import { POST as adminLoginRoute } from "@/app/api/admin/login/route";
import { GET as myContributionRoute } from "@/app/api/contributions/me/route";
import { POST as createContributionRoute } from "@/app/api/contributions/route";
import { GET as gameStatusRoute } from "@/app/api/game/status/route";
import { GET as openOrnamentRoute } from "@/app/api/ornaments/[id]/open/route";
import { GET as ornamentDesignsRoute } from "@/app/api/ornaments/designs/route";
import { POST as registerRoute } from "@/app/api/participants/register/route";
import { GET as treeOrnamentsRoute } from "@/app/api/tree/ornaments/route";
import { createPrismaClientForUrl, disconnectPrisma } from "@/lib/db/prisma";
import { seedDatabase } from "@/lib/db/seed-runner";
import {
  encodeParticipantIdentityHeader,
  PARTICIPANT_IDENTITY_HEADER,
} from "@/lib/participants/identity-header";
import { buildSecurityHeaders } from "@/lib/security/headers";
import { hashPassword } from "@/lib/security/password";
import {
  clearAllParticipantRateLimiters,
  ornamentOpenRateLimiter,
} from "@/lib/security/rate-limit";
import { ADMIN_SESSION_COOKIE_NAME } from "@/lib/security/session";
import { authenticateAdministrator } from "@/services/admin/auth-service";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { RESET_CONFIRMATION_PHRASE } from "@/services/admin/game-reset-service";
import { createContribution } from "@/services/contributions/contribution-service";
import { registerParticipant } from "@/services/participants/registration-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error(
    "Safety abort: TEST_DATABASE_URL must be configured and point to a dedicated test database."
  );
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);
let originalDatabaseUrl: string | undefined;

async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);
}

describe("Phase 10 — Security Headers, Rate Limits & Privacy Audit Suite (F10.1 & F10.2)", () => {
  beforeEach(async () => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;
    clearAllParticipantRateLimiters();
    await disconnectPrisma();
    await resetTestDatabase();
  });

  afterAll(async () => {
    clearAllParticipantRateLimiters();
    await resetTestDatabase();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it("produces hardened HTTP security headers for both dev and production", () => {
    const prodHeaders = buildSecurityHeaders(true);
    const prodMap = new Map(prodHeaders.map((h) => [h.key, h.value]));
    expect(prodMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(prodMap.get("X-Frame-Options")).toBe("DENY");
    expect(prodMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(prodMap.get("Permissions-Policy")).toContain("camera=()");
    expect(prodMap.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(prodMap.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(prodMap.get("Content-Security-Policy")).toContain("object-src 'none'");
    expect(prodMap.get("Content-Security-Policy")).not.toContain("'unsafe-eval'");

    const devHeaders = buildSecurityHeaders(false);
    expect(devHeaders.some((h) => h.key === "Strict-Transport-Security")).toBe(false);
  });

  it("audits zero pre-reveal message/alias/mapping leaks across ALL public and admin endpoints, blocks spoofed clocks, rejects malicious payloads, and enforces admin auth/CSRF", async () => {
    await seedDatabase(prisma);
    const passwordHash = await hashPassword("AuditAdminPass!2026");
    await prisma.administrator.create({ data: { username: "auditadmin", passwordHash } });
    const adminLogin = await authenticateAdministrator({
      username: "auditadmin",
      password: "AuditAdminPass!2026",
      prisma,
    });
    const adminCookie = `${ADMIN_SESSION_COOKIE_NAME}=${adminLogin.rawToken}`;

    await configureActiveGame(
      {
        participantLimit: 3,
        revealAt: "2030-12-25T18:30:00.000Z",
        adminTimezone: "UTC",
      },
      { prisma }
    );

    // Reject malicious XSS / SQLi participant names
    for (const badName of [
      "<script>alert(1)</script>",
      "Robert'); DROP TABLE games;--",
      "!!!@@@",
    ]) {
      const badRes = await registerRoute(
        new Request("http://localhost:3000/api/participants/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: badName }),
        })
      );
      expect(badRes.status).toBe(400);
    }

    const participants = ["Godwin", "Clara", "Mateo"];
    for (const name of participants) {
      await registerParticipant({ name }, { prisma });
    }

    // Create secret messages for all 3 participants
    const secrets: string[] = [];
    for (const santa of participants) {
      const secret = `CONFIDENTIAL_LETTER_${santa}_998877`;
      secrets.push(secret);
      await createContribution(
        {
          participantName: santa,
          messageContent: secret,
          alias: `TOPSECRET_ALIAS_${santa}`,
          ornamentDesignId: "crimson-gold-bauble",
          submit: true,
        },
        { prisma }
      );
    }

    // 1. Audit ALL public and admin GET endpoints for ZERO message/alias/mapping leakage
    const statusText = await (await gameStatusRoute()).text();
    const designsText = await (await ornamentDesignsRoute()).text();
    const treeText = await (await treeOrnamentsRoute()).text();
    const adminGameRes = await adminGameRoute(
      new Request("http://localhost:3000/api/admin/game", {
        method: "GET",
        headers: { Cookie: adminCookie },
      })
    );
    expect(adminGameRes.status).toBe(200);
    const adminGameText = await adminGameRes.text();

    for (const text of [statusText, designsText, treeText, adminGameText]) {
      for (const secret of secrets) {
        expect(text).not.toContain(secret);
      }
      expect(text).not.toContain("TOPSECRET_ALIAS_");
      expect(text).not.toContain("santaParticipantId");
    }

    // 2. Spoofed client time headers cannot bypass pre-reveal server UTC lock
    const treeJson = JSON.parse(treeText);
    const firstOrnament = treeJson.data.ornaments[0];
    const spoofedRes = await openOrnamentRoute(
      new NextRequest(`http://localhost:3000/api/ornaments/${firstOrnament.id}/open`, {
        method: "GET",
        headers: {
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader(
            firstOrnament.recipientName
          ),
          Date: "Wed, 25 Dec 2040 19:00:00 GMT",
          "X-Client-Time": "2040-12-25T19:00:00.000Z",
        },
      }),
      { params: Promise.resolve({ id: firstOrnament.id }) }
    );
    expect(spoofedRes.status).toBe(403);
    expect((await spoofedRes.json()).error.code).toBe("REVEAL_NOT_AVAILABLE");

    // 3. Unauthenticated admin mutations & CSRF cross-origin requests blocked
    const unauthConfig = await adminConfigureRoute(
      new Request("http://localhost:3000/api/admin/game/configure", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({
          participantLimit: 5,
          revealAt: "2030-12-25T18:30:00.000Z",
          adminTimezone: "UTC",
        }),
      })
    );
    expect(unauthConfig.status).toBe(401);

    const csrfReset = await adminResetRoute(
      new Request("http://localhost:3000/api/admin/game/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://attacker.invalid",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          confirmReset: true,
          confirmationPhrase: RESET_CONFIRMATION_PHRASE,
        }),
      })
    );
    expect(csrfReset.status).toBe(403);

    // 4. Oversized contribution payload rejected with 400
    const oversizeRes = await createContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: "Godwin",
          messageContent: "A".repeat(2500),
          alias: "Too Long",
          submit: false,
        }),
      })
    );
    expect(oversizeRes.status).toBe(400);

    // 5. GET /api/contributions/me strictly isolates outgoing note from incoming note
    const meRes = await myContributionRoute(
      new NextRequest("http://localhost:3000/api/contributions/me", {
        method: "GET",
        headers: { [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader("Godwin") },
      })
    );
    const meText = await meRes.text();
    expect(meText).toContain("CONFIDENTIAL_LETTER_Godwin_998877");
    expect(meText).not.toContain("CONFIDENTIAL_LETTER_Clara_998877");
    expect(meText).not.toContain("CONFIDENTIAL_LETTER_Mateo_998877");

    // 6. Verify ornament open sliding-window rate limiter enforces 429 + Retry-After when abused
    for (let i = 0; i < 60; i += 1) {
      ornamentOpenRateLimiter.consume("open:203.0.113.42");
    }
    const rateLimitedRes = await openOrnamentRoute(
      new NextRequest(`http://localhost:3000/api/ornaments/${firstOrnament.id}/open`, {
        method: "GET",
        headers: {
          "x-forwarded-for": "203.0.113.42",
          [PARTICIPANT_IDENTITY_HEADER]: encodeParticipantIdentityHeader("Godwin"),
        },
      }),
      { params: Promise.resolve({ id: firstOrnament.id }) }
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.headers.get("retry-after")).toBeTruthy();

    // 7. Verify POST /api/admin/login remains free of rate-limit lockout per Project Owner directive
    for (let i = 0; i < 7; i += 1) {
      const attempt = await adminLoginRoute(
        new Request("http://localhost:3000/api/admin/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.99",
          },
          body: JSON.stringify({ username: "auditadmin", password: "wrong-password" }),
        })
      );
      expect(attempt.status).toBe(401);
    }
  });
});
