import { systemClock, type Clock } from "@/lib/clock/clock";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERNS = [
  "password",
  "passphrase",
  "cookie",
  "authorization",
  "token",
  "secret",
  "databaseurl",
  "directurl",
  "testdatabaseurl",
  "messagecontent",
  "xparticipantname",
  "apikey",
  "credential",
  "privatekey",
];

const REDACTED = "[REDACTED]";

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function scrubSensitiveString(value: string): string {
  let scrubbed = value.replace(/\b(postgres(?:ql)?:\/\/)([^/\s@]+)@/gi, `$1${REDACTED}@`);

  scrubbed = scrubbed.replace(/\b(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`);
  scrubbed = scrubbed.replace(/\$argon2(?:id|i|d)\$[^\s"']+/gi, REDACTED);

  return scrubbed;
}

export function redactSensitiveData(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return scrubSensitiveString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubSensitiveString(value.message),
    };
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);
    return value.map((item) => redactSensitiveData(item, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);

    const output: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        output[key] = REDACTED;
      } else {
        output[key] = redactSensitiveData(entryValue, seen);
      }
    }
    return output;
  }

  return String(value);
}

export interface LogEntry {
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly event: string;
  readonly context?: Record<string, unknown>;
}

export type LogSink = (entry: LogEntry, serializedJson: string) => void;

export interface Logger {
  debug(event: string, context?: Record<string, unknown>): void;
  info(event: string, context?: Record<string, unknown>): void;
  warn(event: string, context?: Record<string, unknown>): void;
  error(event: string, context?: Record<string, unknown>): void;
}

export interface CreateLoggerOptions {
  readonly level?: LogLevel;
  readonly clock?: Clock;
  readonly sink?: LogSink;
}

function defaultSink(entry: LogEntry, serializedJson: string): void {
  if (entry.level === "error") {
    console.error(serializedJson);
  } else if (entry.level === "warn") {
    console.warn(serializedJson);
  } else {
    console.log(serializedJson);
  }
}

function resolveEnvLogLevel(): LogLevel {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return "info";
}

export function createLogger(options: CreateLoggerOptions = {}): Logger {
  const minLevel = options.level ?? resolveEnvLogLevel();
  const clock = options.clock ?? systemClock;
  const sink = options.sink ?? defaultSink;

  function emit(level: LogLevel, event: string, context?: Record<string, unknown>): void {
    if (LOG_LEVEL_WEIGHT[level] < LOG_LEVEL_WEIGHT[minLevel]) {
      return;
    }

    const sanitizedContext =
      context !== undefined ? (redactSensitiveData(context) as Record<string, unknown>) : undefined;

    const entry: LogEntry =
      sanitizedContext !== undefined
        ? {
            timestamp: clock.nowIso(),
            level,
            event: scrubSensitiveString(event),
            context: sanitizedContext,
          }
        : {
            timestamp: clock.nowIso(),
            level,
            event: scrubSensitiveString(event),
          };

    sink(entry, JSON.stringify(entry));
  }

  return {
    debug: (event, context) => emit("debug", event, context),
    info: (event, context) => emit("info", event, context),
    warn: (event, context) => emit("warn", event, context),
    error: (event, context) => emit("error", event, context),
  };
}

export const logger: Logger = createLogger();
