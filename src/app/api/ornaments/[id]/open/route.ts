import type { NextRequest } from "next/server";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { requireParticipantIdentityFromRequest } from "@/lib/participants/identity-header";
import { getClientIp, ornamentOpenRateLimiter } from "@/lib/security/rate-limit";
import { openPersonalOrnament } from "@/services/ornaments/reveal-service";

export const dynamic = "force-dynamic";

interface RouteContext {
  readonly params: Promise<{ readonly id: string }>;
}

async function handleOpenOrnament(request: NextRequest, context: RouteContext) {
  ornamentOpenRateLimiter.assertAllowedAndConsume(
    `open:${getClientIp(request)}`,
    "Too many ornament open attempts. Please pause a moment before trying again."
  );

  const { id } = await context.params;
  const identity = requireParticipantIdentityFromRequest(request);
  const data = await openPersonalOrnament(id, identity.displayName);

  return apiSuccess(data, {
    status: 200,
    cacheControl: "no-store",
  });
}

export const GET = withApiErrorHandling(handleOpenOrnament, {
  route: "GET /api/ornaments/:id/open",
});
