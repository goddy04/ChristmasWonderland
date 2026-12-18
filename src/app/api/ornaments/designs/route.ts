import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { listActiveOrnamentDesigns } from "@/services/ornaments/ornament-service";

export const dynamic = "force-dynamic";

async function handleGetOrnamentDesigns() {
  const data = await listActiveOrnamentDesigns();

  return apiSuccess(data, {
    status: 200,
    cacheControl: "no-store",
  });
}

export const GET = withApiErrorHandling(handleGetOrnamentDesigns, {
  route: "GET /api/ornaments/designs",
});
