import { z } from "zod";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { getClientIp, participantRegisterRateLimiter } from "@/lib/security/rate-limit";
import { registerParticipant } from "@/services/participants/registration-service";

export const dynamic = "force-dynamic";

const registerBodySchema = z.object({
  name: z.string({ required_error: "Please enter your name." }),
});

export const POST = withApiErrorHandling(
  async (request: Request) => {
    participantRegisterRateLimiter.assertAllowedAndConsume(
      `register:${getClientIp(request)}`,
      "Too many registration requests from this network. Please wait a moment and try again."
    );

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request body must be valid JSON.");
    }

    const parsed = registerBodySchema.parse(body);
    const result = await registerParticipant({ name: parsed.name });

    logger.info("participant.registered", {
      gameId: result.gameId,
      participantCount: result.participantCount,
      participantLimit: result.participantLimit,
      gameStatus: result.gameStatus,
      registrationClosed: result.registrationClosed,
    });

    return apiSuccess(result, {
      status: 201,
      cacheControl: "no-store",
    });
  },
  { route: "POST /api/participants/register" }
);
