export const PARTICIPANT_STORAGE_KEY = "cw_participant_session_v1";

export interface StoredParticipantSession {
  readonly gameId: string;
  readonly participantId: string;
  readonly displayName: string;
}

/**
 * Reads the persisted participant identity for the specified active gameId.
 * Automatically clears stale entries from previous reset games or corrupted JSON.
 */
export function loadStoredParticipantSession(
  activeGameId: string
): StoredParticipantSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(PARTICIPANT_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredParticipantSession> | null;
    if (
      !parsed ||
      typeof parsed.gameId !== "string" ||
      typeof parsed.participantId !== "string" ||
      typeof parsed.displayName !== "string" ||
      parsed.gameId !== activeGameId ||
      !parsed.displayName.trim()
    ) {
      window.localStorage.removeItem(PARTICIPANT_STORAGE_KEY);
      return null;
    }

    return {
      gameId: parsed.gameId,
      participantId: parsed.participantId,
      displayName: parsed.displayName,
    };
  } catch {
    try {
      window.localStorage.removeItem(PARTICIPANT_STORAGE_KEY);
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
    return null;
  }
}

export function saveStoredParticipantSession(session: StoredParticipantSession): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(PARTICIPANT_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore quota or private-mode storage errors gracefully
  }
}

export function clearStoredParticipantSession(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(PARTICIPANT_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}
