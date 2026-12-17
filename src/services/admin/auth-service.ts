import type { PrismaClient } from "@prisma/client";
import { cookies } from "next/headers";
import { systemClock, type Clock } from "@/lib/clock/clock";
import { getAppEnv } from "@/lib/config/env";
import { getPrismaClient } from "@/lib/db/prisma";
import { UnauthorizedError } from "@/lib/errors/app-error";
import { verifyDummyPassword, verifyPassword } from "@/lib/security/password";
import {
  ADMIN_SESSION_COOKIE_NAME,
  generateSessionToken,
  hashSessionToken,
  isValidRawSessionToken,
} from "@/lib/security/session";

export interface AuthenticatedAdminSession {
  readonly sessionId: string;
  readonly administratorId: string;
  readonly username: string;
  readonly expiresAt: Date;
}

export interface AdminLoginResult {
  readonly rawToken: string;
  readonly sessionId: string;
  readonly username: string;
  readonly expiresAt: Date;
  readonly maxAgeSeconds: number;
}

export interface AuthenticateAdminInput {
  readonly username: string;
  readonly password: string;
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
  readonly sessionTtlHours?: number;
}

export function normalizeAdminUsername(username: string): string {
  return username.trim().toLowerCase();
}

export async function authenticateAdministrator(
  input: AuthenticateAdminInput
): Promise<AdminLoginResult> {
  const prisma = input.prisma ?? getPrismaClient();
  const clock = input.clock ?? systemClock;
  const ttlHours = input.sessionTtlHours ?? getAppEnv().adminSessionTtlHours;
  const normalizedUsername = normalizeAdminUsername(input.username);

  const admin = await prisma.administrator.findUnique({
    where: { username: normalizedUsername },
    select: {
      id: true,
      username: true,
      passwordHash: true,
    },
  });

  if (!admin) {
    // Perform dummy Argon2id work to prevent username timing enumeration
    await verifyDummyPassword(input.password);
    throw new UnauthorizedError("Invalid username or password.", "INVALID_CREDENTIALS");
  }

  const passwordMatches = await verifyPassword(admin.passwordHash, input.password);
  if (!passwordMatches) {
    throw new UnauthorizedError("Invalid username or password.", "INVALID_CREDENTIALS");
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const maxAgeSeconds = ttlHours * 3600;
  const expiresAt = new Date(clock.nowMs() + maxAgeSeconds * 1000);

  const session = await prisma.adminSession.create({
    data: {
      administratorId: admin.id,
      tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    rawToken,
    sessionId: session.id,
    username: admin.username,
    expiresAt: session.expiresAt,
    maxAgeSeconds,
  };
}

export interface ValidateSessionOptions {
  readonly prisma?: PrismaClient;
  readonly clock?: Clock;
}

export async function validateAdminSession(
  rawToken: string | undefined | null,
  options: ValidateSessionOptions = {}
): Promise<AuthenticatedAdminSession | null> {
  if (!isValidRawSessionToken(rawToken)) {
    return null;
  }

  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;
  const tokenHash = hashSessionToken(rawToken);

  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      administratorId: true,
      expiresAt: true,
      revokedAt: true,
      administrator: {
        select: {
          username: true,
        },
      },
    },
  });

  if (!session || session.revokedAt !== null) {
    return null;
  }

  if (session.expiresAt.getTime() <= clock.nowMs()) {
    return null;
  }

  return {
    sessionId: session.id,
    administratorId: session.administratorId,
    username: session.administrator.username,
    expiresAt: session.expiresAt,
  };
}

export async function requireAdminSession(
  rawToken: string | undefined | null,
  options: ValidateSessionOptions = {}
): Promise<AuthenticatedAdminSession> {
  const session = await validateAdminSession(rawToken, options);
  if (!session) {
    throw new UnauthorizedError("Administrator authentication is required.", "ADMIN_UNAUTHORIZED");
  }
  return session;
}

export async function revokeAdminSession(
  rawToken: string | undefined | null,
  options: ValidateSessionOptions = {}
): Promise<boolean> {
  if (!isValidRawSessionToken(rawToken)) {
    return false;
  }

  const prisma = options.prisma ?? getPrismaClient();
  const clock = options.clock ?? systemClock;
  const tokenHash = hashSessionToken(rawToken);

  const result = await prisma.adminSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: clock.now(),
    },
  });

  return result.count > 0;
}

export function extractSessionTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const name = pair.slice(0, eqIndex).trim();
    if (name === ADMIN_SESSION_COOKIE_NAME) {
      const value = pair.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return null;
}

export async function requireAdminFromRequest(
  request: Request,
  options: ValidateSessionOptions = {}
): Promise<{ readonly session: AuthenticatedAdminSession; readonly rawToken: string }> {
  const rawToken = extractSessionTokenFromRequest(request);
  const session = await requireAdminSession(rawToken, options);
  return { session, rawToken: rawToken! };
}

export async function getCurrentAdminFromCookies(
  options: ValidateSessionOptions = {}
): Promise<AuthenticatedAdminSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  return validateAdminSession(rawToken, options);
}
