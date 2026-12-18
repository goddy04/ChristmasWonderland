import { z } from "zod";
import type { LogLevel } from "@/lib/logging/logger";

const POSTGRES_URL_PATTERN = /^postgres(?:ql)?:\/\/.+/i;

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

const postgresUrlSchema = optionalNonEmptyString.refine(
  (val) => val === undefined || POSTGRES_URL_PATTERN.test(val),
  {
    message: "Must be a valid PostgreSQL connection URL starting with postgresql:// or postgres://",
  }
);

const appUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid absolute HTTP(S) URL")
  .refine((val) => val.startsWith("http://") || val.startsWith("https://"), {
    message: "APP_URL must use http:// or https://",
  })
  .transform((val) => val.replace(/\/+$/, ""));

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: optionalNonEmptyString,
    VERCEL_PROJECT_PRODUCTION_URL: optionalNonEmptyString,
    VERCEL_URL: optionalNonEmptyString,
    DATABASE_URL: postgresUrlSchema,
    DIRECT_URL: postgresUrlSchema,
    TEST_DATABASE_URL: postgresUrlSchema,
    ADMIN_USERNAME: optionalNonEmptyString
      .transform((val) => val ?? "admin")
      .refine((val) => val.length >= 3 && val.length <= 64, {
        message: "ADMIN_USERNAME must be between 3 and 64 characters",
      }),
    ADMIN_PASSWORD_HASH: optionalNonEmptyString.refine(
      (val) => val === undefined || val.startsWith("$argon2id$"),
      { message: "ADMIN_PASSWORD_HASH must be a valid Argon2id PHC hash ($argon2id$...)" }
    ),
    ADMIN_SESSION_TTL_HOURS: z.coerce
      .number()
      .int("ADMIN_SESSION_TTL_HOURS must be an integer")
      .min(1, "ADMIN_SESSION_TTL_HOURS must be at least 1")
      .max(168, "ADMIN_SESSION_TTL_HOURS must not exceed 168")
      .default(12),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .superRefine((data, ctx) => {
    const vercelHost = data.VERCEL_PROJECT_PRODUCTION_URL ?? data.VERCEL_URL;
    const vercelFallbackUrl = vercelHost
      ? `https://${vercelHost.replace(/^https?:\/\//i, "")}`
      : undefined;
    const resolvedAppUrl =
      data.APP_URL ??
      vercelFallbackUrl ??
      (data.NODE_ENV === "production" ? undefined : "http://localhost:3000");

    if (!resolvedAppUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["APP_URL"],
        message: "APP_URL is required in production",
      });
    } else {
      const parsed = appUrlSchema.safeParse(resolvedAppUrl);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["APP_URL"],
            message: issue.message,
          });
        }
      }
    }
  });

export interface ServerEnv {
  readonly nodeEnv: "development" | "test" | "production";
  readonly appUrl: string;
  readonly databaseUrl?: string;
  readonly directUrl?: string;
  readonly testDatabaseUrl?: string;
  readonly adminUsername: string;
  readonly adminPasswordHash?: string;
  readonly adminSessionTtlHours: number;
  readonly logLevel: LogLevel;
}

export interface DatabaseEnv {
  readonly databaseUrl: string;
  readonly directUrl?: string;
}

export interface PublicRuntimeSummary {
  readonly configValid: true;
  readonly databaseConfigured: boolean;
  readonly adminBootstrapConfigured: boolean;
  readonly sessionTtlHours: number;
  readonly logLevel: LogLevel;
}

export class EnvValidationError extends Error {
  public readonly issues: readonly { readonly variable: string; readonly message: string }[];

  constructor(issues: readonly { readonly variable: string; readonly message: string }[]) {
    const summary = issues.map((item) => `${item.variable}: ${item.message}`).join("; ");
    super(`Invalid environment configuration: ${summary}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

export function parseServerEnv(
  rawEnv: Record<string, string | undefined> = process.env
): ServerEnv {
  const result = serverEnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      variable: issue.path.join(".") || "ENV",
      message: issue.message,
    }));
    throw new EnvValidationError(issues);
  }

  const vercelHost = result.data.VERCEL_PROJECT_PRODUCTION_URL ?? result.data.VERCEL_URL;
  const vercelFallbackUrl = vercelHost
    ? `https://${vercelHost.replace(/^https?:\/\//i, "")}`
    : undefined;
  const resolvedAppUrl = appUrlSchema.parse(
    result.data.APP_URL ?? vercelFallbackUrl ?? "http://localhost:3000"
  );

  return {
    nodeEnv: result.data.NODE_ENV,
    appUrl: resolvedAppUrl,
    databaseUrl: result.data.DATABASE_URL,
    directUrl: result.data.DIRECT_URL,
    testDatabaseUrl: result.data.TEST_DATABASE_URL,
    adminUsername: result.data.ADMIN_USERNAME,
    adminPasswordHash: result.data.ADMIN_PASSWORD_HASH,
    adminSessionTtlHours: result.data.ADMIN_SESSION_TTL_HOURS,
    logLevel: result.data.LOG_LEVEL,
  };
}

export function requireDatabaseEnv(
  rawEnv: Record<string, string | undefined> = process.env
): DatabaseEnv {
  const env = parseServerEnv(rawEnv);
  if (!env.databaseUrl) {
    throw new EnvValidationError([
      {
        variable: "DATABASE_URL",
        message: "DATABASE_URL is required for database operations",
      },
    ]);
  }

  return {
    databaseUrl: env.databaseUrl,
    directUrl: env.directUrl,
  };
}

export function getAppEnv(): ServerEnv {
  return parseServerEnv(process.env);
}

export function getPublicRuntimeSummary(env: ServerEnv = getAppEnv()): PublicRuntimeSummary {
  return {
    configValid: true,
    databaseConfigured: Boolean(env.databaseUrl),
    adminBootstrapConfigured: Boolean(env.adminPasswordHash),
    sessionTtlHours: env.adminSessionTtlHours,
    logLevel: env.logLevel,
  };
}
