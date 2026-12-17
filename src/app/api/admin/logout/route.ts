import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { logger } from "@/lib/logging/logger";
import { assertValidAdminOrigin } from "@/lib/security/csrf";
import {
  ADMIN_SESSION_COOKIE_NAME,
  buildClearedAdminSessionCookieOptions,
} from "@/lib/security/session";
import { requireAdminFromRequest, revokeAdminSession } from "@/services/admin/auth-service";

export const dynamic = "force-dynamic";

export const POST = withApiErrorHandling(
  async (request: Request) => {
    assertValidAdminOrigin(request);

    const { session, rawToken } = await requireAdminFromRequest(request);
    await revokeAdminSession(rawToken);

    logger.info("admin.logout.succeeded", {
      username: session.username,
      sessionId: session.sessionId,
    });

    const response = apiSuccess(
      { authenticated: false },
      { status: 200, cacheControl: "no-store" }
    );

    response.cookies.set(ADMIN_SESSION_COOKIE_NAME, "", buildClearedAdminSessionCookieOptions());

    return response;
  },
  { route: "POST /api/admin/logout" }
);
