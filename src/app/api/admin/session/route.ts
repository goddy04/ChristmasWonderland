import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { requireAdminFromRequest } from "@/services/admin/auth-service";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (request: Request) => {
    const { session } = await requireAdminFromRequest(request);

    return apiSuccess(
      {
        authenticated: true,
        username: session.username,
        expiresAt: session.expiresAt.toISOString(),
      },
      { status: 200, cacheControl: "no-store" }
    );
  },
  { route: "GET /api/admin/session" }
);
