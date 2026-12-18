import { z } from "zod";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { getClientIp, participantIdentifyRateLimiter } from "@/lib/security/rate-limit";
import { identifyParticipant } from "@/services/participants/registration-service";

export const dynamic = "force-dynamic";

const identifyBodySchema = z.object({
  name: z.string({ required_error: "Please enter your registered name." }),
});

export const POST = withApiErrorHandling(
  async (request: Request) => {
    participantIdentifyRateLimiter.assertAllowedAndConsume(
      `identify:${getClientIp(request)}`,
      "Too many participant lookup requests. Please wait a moment before trying again."
    );

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request body must be valid JSON.");
    }

    const parsed = identifyBodySchema.parse(body);
    const result = await identifyParticipant({ name: parsed.name });

    logger.info("participant.identified", {
      gameId: result.gameId,
      gameStatus: result.gameStatus,
      hasAssignment: result.hasAssignment,
      contributionStatus: result.contributionStatus,
    });

    return apiSuccess(result, {
      status: 200,
      cacheControl: "no-store",
    });
  },
  { route: "POST /api/participants/identify" }
);
