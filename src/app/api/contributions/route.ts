import type { NextRequest } from "next/server";
import { apiSuccess, withApiErrorHandling } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors/app-error";
import {
  createContribution,
  updateContribution,
} from "@/services/contributions/contribution-service";

export const dynamic = "force-dynamic";

async function parseJsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}

async function handleCreateContribution(request: NextRequest) {
  const body = await parseJsonBody(request);
  const data = await createContribution(body);

  return apiSuccess(data, {
    status: 201,
    cacheControl: "no-store",
  });
}

async function handleUpdateContribution(request: NextRequest) {
  const body = await parseJsonBody(request);
  const data = await updateContribution(body);

  return apiSuccess(data, {
    status: 200,
    cacheControl: "no-store",
  });
}

export const POST = withApiErrorHandling(handleCreateContribution, {
  route: "POST /api/contributions",
});

export const PATCH = withApiErrorHandling(handleUpdateContribution, {
  route: "PATCH /api/contributions",
});
