"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type {
  PublicTreeOrnamentDto,
  PublicTreeOrnamentsResponse,
} from "@/services/ornaments/tree-ornaments-service";

interface GameStatusApiEnvelope {
  readonly ok: boolean;
  readonly data?: PublicGameStatusResponse;
  readonly error?: { readonly message?: string };
}

interface TreeOrnamentsApiEnvelope {
  readonly ok: boolean;
  readonly data?: PublicTreeOrnamentsResponse;
  readonly error?: { readonly message?: string };
}

export interface UseTreeSyncOptions {
  readonly initialGameStatus: PublicGameStatusResponse;
  readonly initialOrnaments?: readonly PublicTreeOrnamentDto[];
  readonly pollIntervalMs?: number;
  readonly onGameIdChanged?: (previousGameId: string, nextGameId: string) => void;
}

export interface UseTreeSyncResult {
  readonly gameStatus: PublicGameStatusResponse;
  readonly ornaments: readonly PublicTreeOrnamentDto[];
  readonly serverOffsetMs: number;
  readonly isSyncing: boolean;
  readonly networkError: string | null;
  readonly lastSyncedAt: number | null;
  readonly refreshNow: () => Promise<void>;
  readonly setGameStatusDirect: (
    updater: (prev: PublicGameStatusResponse) => PublicGameStatusResponse
  ) => void;
}

export function useTreeSync({
  initialGameStatus,
  initialOrnaments = [],
  pollIntervalMs = 4000,
  onGameIdChanged,
}: UseTreeSyncOptions): UseTreeSyncResult {
  const [gameStatus, setGameStatus] = useState<PublicGameStatusResponse>(initialGameStatus);
  const [ornaments, setOrnaments] = useState<readonly PublicTreeOrnamentDto[]>(initialOrnaments);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(() => {
    const serverMs = Date.parse(initialGameStatus.serverTime);
    return Number.isNaN(serverMs) ? 0 : serverMs - Date.now();
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const activeGameIdRef = useRef<string>(initialGameStatus.gameId);
  const onGameIdChangedRef = useRef(onGameIdChanged);
  const inFlightRef = useRef(false);

  useEffect(() => {
    onGameIdChangedRef.current = onGameIdChanged;
  }, [onGameIdChanged]);

  const refreshNow = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setIsSyncing(true);

    try {
      const [statusRes, ornamentsRes] = await Promise.all([
        fetch("/api/game/status", { method: "GET", cache: "no-store" }),
        fetch("/api/tree/ornaments", { method: "GET", cache: "no-store" }),
      ]);

      if (!statusRes.ok || !ornamentsRes.ok) {
        setNetworkError("Connection interrupted while refreshing the Christmas tree.");
        return;
      }

      const [statusPayload, ornamentsPayload] = (await Promise.all([
        statusRes.json(),
        ornamentsRes.json(),
      ])) as [GameStatusApiEnvelope, TreeOrnamentsApiEnvelope];

      if (
        !statusPayload.ok ||
        !statusPayload.data ||
        !ornamentsPayload.ok ||
        !ornamentsPayload.data
      ) {
        setNetworkError(
          statusPayload.error?.message ??
            ornamentsPayload.error?.message ??
            "Unable to refresh the shared Christmas tree right now."
        );
        return;
      }

      const nextStatus = statusPayload.data;
      const nextOrnaments = ornamentsPayload.data.ornaments;

      const parsedServerMs = Date.parse(nextStatus.serverTime);
      if (!Number.isNaN(parsedServerMs)) {
        setServerOffsetMs(parsedServerMs - Date.now());
      }

      if (activeGameIdRef.current && activeGameIdRef.current !== nextStatus.gameId) {
        const previousId = activeGameIdRef.current;
        activeGameIdRef.current = nextStatus.gameId;
        onGameIdChangedRef.current?.(previousId, nextStatus.gameId);
      } else {
        activeGameIdRef.current = nextStatus.gameId;
      }

      setGameStatus(nextStatus);
      setOrnaments(nextOrnaments);
      setNetworkError(null);
      setLastSyncedAt(Date.now());
    } catch {
      setNetworkError("Unable to reach Christmas Wonderland. Check your connection and retry.");
    } finally {
      inFlightRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    // Perform one immediate hydration fetch on mount so ornaments are always live
    void refreshNow();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      void refreshNow();
    }, pollIntervalMs);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void refreshNow();
      }
    };

    const handleOnline = () => {
      void refreshNow();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    };
  }, [pollIntervalMs, refreshNow]);

  const setGameStatusDirect = useCallback(
    (updater: (prev: PublicGameStatusResponse) => PublicGameStatusResponse) => {
      setGameStatus(updater);
    },
    []
  );

  return {
    gameStatus,
    ornaments,
    serverOffsetMs,
    isSyncing,
    networkError,
    lastSyncedAt,
    refreshNow,
    setGameStatusDirect,
  };
}
