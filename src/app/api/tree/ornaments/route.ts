import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { getPublicTreeOrnaments } from "@/services/ornaments/tree-ornaments-service";

export const dynamic = "force-dynamic";

async function handleGetTreeOrnaments() {
  const data = await getPublicTreeOrnaments();

  return apiSuccess(data, {
    status: 200,
    cacheControl: "no-store",
  });
}

export const GET = withApiErrorHandling(handleGetTreeOrnaments, {
  route: "GET /api/tree/ornaments",
});
