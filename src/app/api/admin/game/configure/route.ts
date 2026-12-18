import { z } from "zod";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { assertValidAdminOrigin } from "@/lib/security/csrf";
import { requireAdminFromRequest } from "@/services/admin/auth-service";
import { configureActiveGame } from "@/services/admin/game-config-service";
import { MAX_PARTICIPANT_LIMIT, MIN_PARTICIPANT_LIMIT } from "@/services/game/state-machine";

export const dynamic = "force-dynamic";

const configureGameSchema = z.object({
  participantLimit: z
    .number({ invalid_type_error: "Participant count must be a whole number." })
    .int("Participant count must be a whole number.")
    .min(MIN_PARTICIPANT_LIMIT, `Participant count must be at least ${MIN_PARTICIPANT_LIMIT}.`)
    .max(MAX_PARTICIPANT_LIMIT, `Participant count cannot exceed ${MAX_PARTICIPANT_LIMIT}.`),
  revealAt: z
    .string()
    .trim()
    .datetime({ offset: true, message: "Reveal time must be a valid ISO 8601 UTC timestamp." }),
  adminTimezone: z
    .string()
    .trim()
    .min(1, "Administrator timezone is required.")
    .max(64, "Administrator timezone exceeds maximum length."),
});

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

    const parsed = configureGameSchema.parse(body);

    const summary = await configureActiveGame({
      participantLimit: parsed.participantLimit,
      revealAt: parsed.revealAt,
      adminTimezone: parsed.adminTimezone,
    });

    logger.info("admin.game.configured", {
      username: admin.session.username,
      gameId: summary.gameId,
      status: summary.status,
      participantLimit: summary.participantLimit,
      revealAt: summary.revealAt,
      adminTimezone: summary.adminTimezone,
    });

    return apiSuccess(summary, { status: 200, cacheControl: "no-store" });
  },
  { route: "POST /api/admin/game/configure" }
);
