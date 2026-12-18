import type { NextRequest } from "next/server";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { requireParticipantIdentityFromRequest } from "@/lib/participants/identity-header";
import { getMyContribution } from "@/services/contributions/contribution-service";

export const dynamic = "force-dynamic";

async function handleGetMyContribution(request: NextRequest) {
  const identity = requireParticipantIdentityFromRequest(request);
  const data = await getMyContribution(identity.displayName);

  return apiSuccess(data, {
    status: 200,
    cacheControl: "no-store",
  });
}

export const GET = withApiErrorHandling(handleGetMyContribution, {
  route: "GET /api/contributions/me",
});
