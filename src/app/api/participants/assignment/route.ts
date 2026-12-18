import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { requireParticipantIdentityFromRequest } from "@/lib/participants/identity-header";
import { getPrivateParticipantAssignment } from "@/services/assignments/assignment-service";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (request: Request) => {
    const identity = requireParticipantIdentityFromRequest(request);
    const assignment = await getPrivateParticipantAssignment(identity.displayName);

    return apiSuccess(assignment, {
      status: 200,
      cacheControl: "no-store",
    });
  },
  { route: "GET /api/participants/assignment" }
);
