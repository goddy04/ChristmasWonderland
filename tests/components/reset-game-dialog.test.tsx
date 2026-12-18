// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResetGameDialog } from "@/components/admin/ResetGameDialog";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ResetGameDialog admin UI (F9.1)", () => {
  it("gates reset behind exact confirmation phrase and calls POST /api/admin/game/reset", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            previousGameId: "old-game",
            newGameId: "new-game",
            status: "SETUP",
            resetAt: "2026-12-26T09:00:00.000Z",
            game: {
              gameId: "new-game",
              status: "SETUP",
              effectiveStatus: "SETUP",
              participantLimit: null,
              registeredCount: 0,
              assignmentsGenerated: false,
              completedContributionsCount: 0,
              draftContributionsCount: 0,
              revealAt: null,
              adminTimezone: "UTC",
              isRevealAvailable: false,
              serverTime: "2026-12-26T09:00:00.000Z",
            },
          },
        }),
        { status: 200 }
      )
    );

    vi.stubGlobal("fetch", fetchMock);
    const onGameReset = vi.fn();

    render(<ResetGameDialog onGameReset={onGameReset} />);

    fireEvent.click(screen.getByTestId("open-reset-dialog-button"));

    const confirmBtn = screen.getByRole("button", { name: "Reset Christmas Wonderland" });
    expect(confirmBtn).toBeDisabled();

    const phraseInput = screen.getByPlaceholderText("RESET CHRISTMAS WONDERLAND");
    fireEvent.change(phraseInput, { target: { value: "wrong phrase" } });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(phraseInput, { target: { value: "RESET CHRISTMAS WONDERLAND" } });
    expect(confirmBtn).toBeEnabled();

    fireEvent.click(confirmBtn);

    expect(await screen.findByTestId("reset-game-success")).toBeInTheDocument();
    expect(onGameReset).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/game/reset",
      expect.objectContaining({ method: "POST" })
    );
  });
});
