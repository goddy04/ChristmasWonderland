import { getAppEnv } from "@/lib/config/env";
import { ForbiddenError } from "@/lib/errors/app-error";

function extractOrigin(urlValue: string | null): string | null {
  if (!urlValue) {
    return null;
  }
  try {
    return new URL(urlValue).origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Validates same-origin CSRF protection for mutating administrator endpoints.
 * Checks the Origin header (or Referer origin fallback) against APP_URL and the
 * request's Host header, rejecting cross-origin submissions with 403 CSRF_REJECTED.
 */
export function assertValidAdminOrigin(request: Request, allowedAppUrl?: string): void {
  const appUrl = allowedAppUrl ?? getAppEnv().appUrl;
  const expectedOrigin = extractOrigin(appUrl);

  const allowedOrigins = new Set<string>();
  if (expectedOrigin) {
    allowedOrigins.add(expectedOrigin);
  }

  const requestHost = request.headers.get("host")?.trim();
  if (requestHost && expectedOrigin) {
    const expectedProtocol = new URL(expectedOrigin).protocol;
    allowedOrigins.add(`${expectedProtocol}//${requestHost}`.toLowerCase());
  }

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const parsedOrigin = extractOrigin(originHeader);
    if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
      throw new ForbiddenError(
        "Cross-origin request rejected for administrator security.",
        "CSRF_REJECTED"
      );
    }
    return;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader !== null) {
    const parsedReferer = extractOrigin(refererHeader);
    if (!parsedReferer || !allowedOrigins.has(parsedReferer)) {
      throw new ForbiddenError(
        "Cross-origin request rejected for administrator security.",
        "CSRF_REJECTED"
      );
    }
    return;
  }

  // Reject browser-fetched cross-site requests indicated by Sec-Fetch-Site
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    throw new ForbiddenError(
      "Cross-site request rejected for administrator security.",
      "CSRF_REJECTED"
    );
  }
}
