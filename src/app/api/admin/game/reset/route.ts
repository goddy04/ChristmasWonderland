import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { assertValidAdminOrigin } from "@/lib/security/csrf";
import { requireAdminFromRequest } from "@/services/admin/auth-service";
import { resetActiveGame } from "@/services/admin/game-reset-service";

export const dynamic = "force-dynamic";

export const POST = withApiErrorHandling(
  async (request: Request) => {
    assertValidAdminOrigin(request);
    const admin = await requireAdminFromRequest(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request body must be valid JSON.");
    }

    const record =
      typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};

    const result = await resetActiveGame({
      confirmReset: record.confirmReset,
      confirmationPhrase: record.confirmationPhrase,
    });

    logger.info("admin.game.reset.route", {
      username: admin.session.username,
      previousGameId: result.previousGameId,
      newGameId: result.newGameId,
    });

    return apiSuccess(result, { status: 200, cacheControl: "no-store" });
  },
  { route: "POST /api/admin/game/reset" }
);
