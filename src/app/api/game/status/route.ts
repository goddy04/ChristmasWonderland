import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { getPublicGameStatus } from "@/services/game/game-service";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async () => {
    const status = await getPublicGameStatus();
    return apiSuccess(status, {
      status: 200,
      cacheControl: "no-store",
    });
  },
  { route: "GET /api/game/status" }
);
