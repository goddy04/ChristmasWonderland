import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { requireAdminFromRequest } from "@/services/admin/auth-service";
import { getAdminGameSummary } from "@/services/admin/game-config-service";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (request: Request) => {
    await requireAdminFromRequest(request);
    const summary = await getAdminGameSummary();

    return apiSuccess(summary, {
      status: 200,
      cacheControl: "no-store",
    });
  },
  { route: "GET /api/admin/game" }
);
