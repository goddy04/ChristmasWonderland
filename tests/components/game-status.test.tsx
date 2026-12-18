import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GameStatus } from "@/components/admin/GameStatus";
import type { AdminGameSummary } from "@/services/admin/game-config-service";

const SAMPLE_GAME: AdminGameSummary = {
  gameId: "22222222-2222-4222-8222-222222222222",
  status: "CONTRIBUTIONS_IN_PROGRESS",
  effectiveStatus: "CONTRIBUTIONS_IN_PROGRESS",
  participantLimit: 5,
  registeredCount: 5,
  assignmentsGenerated: true,
  completedContributionsCount: 3,
  draftContributionsCount: 1,
  revealAt: "2026-12-25T13:00:00.000Z",
  adminTimezone: "Asia/Kolkata",
  isRevealAvailable: false,
  serverTime: "2026-12-20T12:00:00.000Z",
};

describe("GameStatus Dashboard & Shareable Link UI (Phase 3 F3.3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays aggregate counts, server-calibrated countdown, privacy indicator, and shareable link", () => {
    render(<GameStatus game={SAMPLE_GAME} shareBaseUrl="https://wonderland.example/" />);

    expect(screen.getByTestId("admin-status-pill")).toHaveTextContent("CONTRIBUTIONS IN PROGRESS");
    expect(screen.getByTestId("metric-registered")).toHaveTextContent("5 / 5");
    expect(screen.getByTestId("metric-assignments")).toHaveTextContent("Generated");
    expect(screen.getByTestId("metric-contributions")).toHaveTextContent("3 / 5");
    expect(screen.getByText(/1 draft letter\(s\) in progress/i)).toBeInTheDocument();
    expect(screen.getByTestId("metric-countdown")).toHaveTextContent("05d 01h 00m 00s");
    expect(screen.getByText(/Privacy Protected · No Private Letters Shown/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Shareable participant link/i)).toHaveValue(
      `${window.location.origin}/`
    );
  });

  it("copies the shareable participant link to clipboard and announces confirmation", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<GameStatus game={SAMPLE_GAME} shareBaseUrl="http://localhost:3000/" />);

    fireEvent.click(screen.getByRole("button", { name: /Copy Participant Link/i }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(`${window.location.origin}/`);
      expect(screen.getByRole("status")).toHaveTextContent(/Participant link copied/i);
    });
  });

  it("fetches GET /api/admin/game on manual refresh and forwards updated summary", async () => {
    const updatedSummary: AdminGameSummary = {
      ...SAMPLE_GAME,
      status: "READY_FOR_REVEAL",
      effectiveStatus: "READY_FOR_REVEAL",
      completedContributionsCount: 5,
      draftContributionsCount: 0,
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, data: updatedSummary }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    const onGameUpdated = vi.fn();

    render(
      <GameStatus
        game={SAMPLE_GAME}
        shareBaseUrl="http://localhost:3000/"
        onGameUpdated={onGameUpdated}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Refresh Status/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/game",
        expect.objectContaining({
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        })
      );
      expect(onGameUpdated).toHaveBeenCalledWith(updatedSummary);
    });
  });
});
