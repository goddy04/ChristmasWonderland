import { z } from "zod";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { assertValidAdminOrigin } from "@/lib/security/csrf";
import { adminLoginRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { ADMIN_SESSION_COOKIE_NAME, buildAdminSessionCookieOptions } from "@/lib/security/session";
import { authenticateAdministrator, normalizeAdminUsername } from "@/services/admin/auth-service";

export const dynamic = "force-dynamic";

const adminLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(64, "Username must not exceed 64 characters."),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(200, "Password exceeds maximum allowed length."),
});

export const POST = withApiErrorHandling(
  async (request: Request) => {
    assertValidAdminOrigin(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request body must be valid JSON.");
    }

    const parsed = adminLoginSchema.parse(body);
    const normalizedUsername = normalizeAdminUsername(parsed.username);
    const rateKey = `${getClientIp(request)}:${normalizedUsername}`;

    adminLoginRateLimiter.assertAllowedAndConsume(
      rateKey,
      "Too many login attempts. Please wait before trying again."
    );

    const loginResult = await authenticateAdministrator({
      username: normalizedUsername,
      password: parsed.password,
    });

    // Clear rate-limit counter upon verified login
    adminLoginRateLimiter.reset(rateKey);

    logger.info("admin.login.succeeded", {
      username: loginResult.username,
      sessionId: loginResult.sessionId,
    });

    const response = apiSuccess(
      {
        authenticated: true,
        username: loginResult.username,
        expiresAt: loginResult.expiresAt.toISOString(),
      },
      { status: 200, cacheControl: "no-store" }
    );

    response.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      loginResult.rawToken,
      buildAdminSessionCookieOptions(loginResult.maxAgeSeconds)
    );

    return response;
  },
  { route: "POST /api/admin/login" }
);
