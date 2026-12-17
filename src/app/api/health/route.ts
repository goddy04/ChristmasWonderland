import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { checkDatabaseHealth } from "@/lib/db/health";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async () => {
    const health = await checkDatabaseHealth();
    return apiSuccess(health, {
      status: 200,
      cacheControl: "no-store",
    });
  },
  { route: "GET /api/health" }
);
