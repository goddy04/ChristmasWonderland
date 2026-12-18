// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChristmasWorld } from "@/components/tree/ChristmasWorld";
import { useTreeSync } from "@/hooks/useTreeSync";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_ORNAMENTS: readonly PublicTreeOrnamentDto[] = [
  {
    id: "orn-1",
    recipientName: "Clara",
    ornamentDesignId: LUXURY_ORNAMENT_CATALOG[0]!.id,
    ornamentDesign: {
      id: LUXURY_ORNAMENT_CATALOG[0]!.id,
      name: LUXURY_ORNAMENT_CATALOG[0]!.name,
      assetPath: LUXURY_ORNAMENT_CATALOG[0]!.assetPath,
      thumbnailPath: LUXURY_ORNAMENT_CATALOG[0]!.thumbnailPath,
      materialConfig: LUXURY_ORNAMENT_CATALOG[0]!.materialConfig,
    },
    treeSlotIndex: 0,
    completionState: "PLACED",
    submittedAt: "2026-12-20T12:00:00.000Z",
  },
  {
    id: "orn-2",
    recipientName: "Godwin",
    ornamentDesignId: LUXURY_ORNAMENT_CATALOG[3]!.id,
    ornamentDesign: {
      id: LUXURY_ORNAMENT_CATALOG[3]!.id,
      name: LUXURY_ORNAMENT_CATALOG[3]!.name,
      assetPath: LUXURY_ORNAMENT_CATALOG[3]!.assetPath,
      thumbnailPath: LUXURY_ORNAMENT_CATALOG[3]!.thumbnailPath,
      materialConfig: LUXURY_ORNAMENT_CATALOG[3]!.materialConfig,
    },
    treeSlotIndex: 1,
    completionState: "PLACED",
    submittedAt: "2026-12-20T12:05:00.000Z",
  },
];

function TreeSyncHarness({
  initialGameStatus,
  onGameIdChanged,
}: {
  readonly initialGameStatus: PublicGameStatusResponse;
  readonly onGameIdChanged?: (prev: string, next: string) => void;
}) {
  const { gameStatus, ornaments, networkError } = useTreeSync({
    initialGameStatus,
    pollIntervalMs: 60000,
    onGameIdChanged,
  });

  return (
    <div>
      <span data-testid="sync-game-id">{gameStatus.gameId}</span>
      <span data-testid="sync-ornament-count">{ornaments.length}</span>
      {networkError && <span data-testid="sync-error">{networkError}</span>}
    </div>
  );
}

describe("ChristmasWorld fallback & useTreeSync (F6.3)", () => {
  it("renders graceful 2D fallback when WebGL is unavailable, highlights own ornament, and invokes onSelectOrnament", () => {
    const onSelect = vi.fn();

    render(
      <ChristmasWorld
        ornaments={SAMPLE_ORNAMENTS}
        participantLimit={4}
        highlightedOrnamentId="orn-2"
        isRevealAvailable={true}
        onSelectOrnament={onSelect}
      />
    );

    expect(screen.getByTestId("tree-fallback-2d")).toBeInTheDocument();
    expect(screen.getByTestId("tree-ornament-counter")).toHaveTextContent("2 / 4 Ornaments Placed");

    const godwinPill = screen.getByTestId("ornament-pill-orn-2");
    expect(godwinPill).toHaveTextContent("Godwin");
    expect(godwinPill).toHaveTextContent("✦ Open");

    fireEvent.click(screen.getByTestId("tree-ornament-btn-orn-1"));
    expect(onSelect).toHaveBeenCalledWith(SAMPLE_ORNAMENTS[0]);
  });

  it("synchronizes live ornaments and detects game reset gameId changes cleanly", async () => {
    const initialStatus: PublicGameStatusResponse = {
      gameId: "game-old",
      status: "CONTRIBUTIONS_IN_PROGRESS",
      effectiveStatus: "CONTRIBUTIONS_IN_PROGRESS",
      participantCount: 3,
      participantLimit: 3,
      completedContributionsCount: 1,
      revealAt: "2030-12-25T18:30:00.000Z",
      isRevealAvailable: false,
      serverTime: "2026-12-20T12:00:00.000Z",
      ornamentsSummary: { totalPlaced: 1, totalExpected: 3 },
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              ...initialStatus,
              gameId: "game-new",
              status: "SETUP",
              effectiveStatus: "SETUP",
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: "game-new",
              participantLimit: null,
              effectiveStatus: "SETUP",
              isRevealAvailable: false,
              revealAt: null,
              serverTime: "2026-12-20T12:00:05.000Z",
              ornaments: [],
            },
          }),
          { status: 200 }
        )
      );

    vi.stubGlobal("fetch", fetchMock);
    const onGameIdChanged = vi.fn();

    render(<TreeSyncHarness initialGameStatus={initialStatus} onGameIdChanged={onGameIdChanged} />);

    await waitFor(() => {
      expect(screen.getByTestId("sync-game-id")).toHaveTextContent("game-new");
    });
    expect(onGameIdChanged).toHaveBeenCalledWith("game-old", "game-new");
    expect(screen.getByTestId("sync-ornament-count")).toHaveTextContent("0");
  });
});
