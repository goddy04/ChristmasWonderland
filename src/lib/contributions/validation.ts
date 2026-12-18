import { z } from "zod";
import { ValidationError } from "@/lib/errors/app-error";

export const MESSAGE_MIN_LENGTH = 1;
export const MESSAGE_MAX_LENGTH = 2000;
export const ALIAS_MIN_LENGTH = 1;
export const ALIAS_MAX_LENGTH = 60;

export interface WritingPromptOption {
  readonly id: string;
  readonly label: string;
  readonly starter: string;
}

export const CHRISTMAS_WRITING_PROMPTS: readonly WritingPromptOption[] = [
  {
    id: "warm-memory",
    label: "A warm memory",
    starter: "One of my favorite memories with you this year was ",
  },
  {
    id: "appreciation",
    label: "What I appreciate",
    starter: "What I appreciate most about having you in my life is ",
  },
  {
    id: "holiday-wish",
    label: "My Christmas wish",
    starter: "My warmest wish for you this Christmas and coming year is ",
  },
  {
    id: "joyful-toast",
    label: "Festive cheer",
    starter: "May your holidays sparkle with laughter, cozy nights, and ",
  },
] as const;

export function sanitizeMessageContent(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

export function sanitizeAlias(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeOrnamentDesignId(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const createContributionInputSchema = z.object({
  participantName: z.string({
    required_error: "Participant name is required.",
    invalid_type_error: "Participant name must be a string.",
  }),
  messageContent: z.string({
    required_error: "Please write a Christmas message.",
    invalid_type_error: "Christmas message must be a string.",
  }),
  alias: z.string({
    required_error: "Please enter a Secret Santa alias.",
    invalid_type_error: "Secret Santa alias must be a string.",
  }),
  ornamentDesignId: z.string().nullable().optional(),
  submit: z.boolean().optional(),
});

export interface ValidatedCreateContributionInput {
  readonly participantName: string;
  readonly messageContent: string;
  readonly alias: string;
  readonly ornamentDesignId: string | null;
  readonly submit: boolean;
}

export function validateMessageContent(raw: string): string {
  const sanitized = sanitizeMessageContent(raw);
  if (sanitized.length < MESSAGE_MIN_LENGTH) {
    throw new ValidationError("Please write a heartfelt Christmas message before saving.", {
      field: "messageContent",
      reason: "TOO_SHORT",
    });
  }
  if (sanitized.length > MESSAGE_MAX_LENGTH) {
    throw new ValidationError(
      `Your Christmas message must be ${MESSAGE_MAX_LENGTH} characters or fewer.`,
      {
        field: "messageContent",
        reason: "TOO_LONG",
        maxLength: MESSAGE_MAX_LENGTH,
      }
    );
  }
  return sanitized;
}

export function validateAlias(raw: string): string {
  const sanitized = sanitizeAlias(raw);
  if (sanitized.length < ALIAS_MIN_LENGTH) {
    throw new ValidationError("Please sign your letter with a Secret Santa alias.", {
      field: "alias",
      reason: "TOO_SHORT",
    });
  }
  if (sanitized.length > ALIAS_MAX_LENGTH) {
    throw new ValidationError(
      `Your Secret Santa alias must be ${ALIAS_MAX_LENGTH} characters or fewer.`,
      {
        field: "alias",
        reason: "TOO_LONG",
        maxLength: ALIAS_MAX_LENGTH,
      }
    );
  }
  return sanitized;
}

export function validateCreateContributionInput(raw: unknown): ValidatedCreateContributionInput {
  const parsed = createContributionInputSchema.parse(raw);
  const messageContent = validateMessageContent(parsed.messageContent);
  const alias = validateAlias(parsed.alias);
  const ornamentDesignId = sanitizeOrnamentDesignId(parsed.ornamentDesignId);

  // Per API_SPECIFICATION.md Section 3.6:
  // defaults to true if ornamentDesignId is supplied, false if omitted.
  const submit = parsed.submit ?? ornamentDesignId !== null;

  if (submit && !ornamentDesignId) {
    throw new ValidationError("Please choose a Christmas ornament before placing it on the tree.", {
      field: "ornamentDesignId",
      reason: "REQUIRED_FOR_SUBMIT",
    });
  }

  return {
    participantName: parsed.participantName,
    messageContent,
    alias,
    ornamentDesignId,
    submit,
  };
}

export const patchContributionInputSchema = z.object({
  participantName: z.string({
    required_error: "Participant name is required.",
    invalid_type_error: "Participant name must be a string.",
  }),
  messageContent: z.string().optional(),
  alias: z.string().optional(),
  ornamentDesignId: z.string().nullable().optional(),
  submit: z.boolean().optional(),
});

export interface ValidatedPatchContributionInput {
  readonly participantName: string;
  readonly messageContent?: string;
  readonly alias?: string;
  readonly hasOrnamentDesignIdField: boolean;
  readonly ornamentDesignId: string | null;
  readonly submit?: boolean;
}

export function validatePatchContributionInput(raw: unknown): ValidatedPatchContributionInput {
  const parsed = patchContributionInputSchema.parse(raw);

  const hasMessage = parsed.messageContent !== undefined;
  const hasAlias = parsed.alias !== undefined;
  const hasOrnament = parsed.ornamentDesignId !== undefined;
  const hasSubmit = parsed.submit !== undefined;

  if (!hasMessage && !hasAlias && !hasOrnament && !hasSubmit) {
    throw new ValidationError("Please provide at least one field to update.");
  }

  return {
    participantName: parsed.participantName,
    messageContent: hasMessage ? validateMessageContent(parsed.messageContent!) : undefined,
    alias: hasAlias ? validateAlias(parsed.alias!) : undefined,
    hasOrnamentDesignIdField: hasOrnament,
    ornamentDesignId: hasOrnament ? sanitizeOrnamentDesignId(parsed.ornamentDesignId) : null,
    submit: parsed.submit,
  };
}
