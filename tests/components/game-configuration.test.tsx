import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GameConfiguration } from "@/components/admin/GameConfiguration";
import type { AdminGameSummary } from "@/services/admin/game-config-service";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

const BASE_SETUP_GAME: AdminGameSummary = {
  gameId: "11111111-1111-4111-8111-111111111111",
  status: "SETUP",
  effectiveStatus: "SETUP",
  participantLimit: null,
  registeredCount: 0,
  assignmentsGenerated: false,
  completedContributionsCount: 0,
  draftContributionsCount: 0,
  revealAt: null,
  adminTimezone: "Asia/Kolkata",
  isRevealAvailable: false,
  serverTime: "2026-12-20T12:00:00.000Z",
};

describe("GameConfiguration UI Component (Phase 3 F3.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    refreshMock.mockReset();
  });

  it("converts local reveal time in chosen timezone to UTC, submits dynamic participant count, and updates state", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            ...BASE_SETUP_GAME,
            status: "REGISTRATION_OPEN",
            effectiveStatus: "REGISTRATION_OPEN",
            participantLimit: 7,
            revealAt: "2026-12-25T13:00:00.000Z",
            adminTimezone: "Asia/Kolkata",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<GameConfiguration initialGame={BASE_SETUP_GAME} />);

    const limitInput = screen.getByLabelText(/Total Participants/i);
    const timezoneSelect = screen.getByLabelText(/Your Timezone/i);
    const revealInput = screen.getByLabelText(/Christmas Reveal Date/i);

    fireEvent.change(limitInput, { target: { value: "7" } });
    fireEvent.change(timezoneSelect, { target: { value: "Asia/Kolkata" } });
    fireEvent.change(revealInput, { target: { value: "2026-12-25T18:30" } });

    expect(screen.getByTestId("reveal-preview-utc")).toHaveTextContent("2026-12-25T13:00:00.000Z");

    fireEvent.click(
      screen.getByRole("button", { name: /Save Configuration & Open Registration/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/game/configure",
        expect.objectContaining({
          method: "POST",
          credentials: "same-origin",
          body: JSON.stringify({
            participantLimit: 7,
            revealAt: "2026-12-25T13:00:00.000Z",
            adminTimezone: "Asia/Kolkata",
          }),
        })
      );
      expect(screen.getByRole("status")).toHaveTextContent(/Registration is open for 7/i);
      expect(screen.getByTestId("game-status-badge")).toHaveTextContent("REGISTRATION OPEN");
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("blocks invalid participant counts client-side without calling the API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(<GameConfiguration initialGame={BASE_SETUP_GAME} />);

    fireEvent.change(screen.getByLabelText(/Total Participants/i), { target: { value: "2" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Save Configuration & Open Registration/i })
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/between 3 and 100/i);
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("locks participant limit after assignments are generated and locks all inputs once reveal is active", () => {
    const assignedGame: AdminGameSummary = {
      ...BASE_SETUP_GAME,
      status: "ASSIGNMENTS_GENERATED",
      effectiveStatus: "ASSIGNMENTS_GENERATED",
      participantLimit: 6,
      registeredCount: 6,
      assignmentsGenerated: true,
      revealAt: "2026-12-25T13:00:00.000Z",
    };

    const { rerender } = render(<GameConfiguration initialGame={assignedGame} />);

    expect(screen.getByLabelText(/Total Participants/i)).toBeDisabled();
    expect(screen.getByLabelText(/Christmas Reveal Date/i)).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /Update Game Configuration/i })).not.toBeDisabled();

    const revealedGame: AdminGameSummary = {
      ...assignedGame,
      effectiveStatus: "REVEAL_AVAILABLE",
      isRevealAvailable: true,
    };

    rerender(<GameConfiguration initialGame={revealedGame} />);

    expect(screen.getByLabelText(/Total Participants/i)).toBeDisabled();
    expect(screen.getByLabelText(/Christmas Reveal Date/i)).toBeDisabled();
    expect(screen.getByRole("button", { name: /Update Game Configuration/i })).toBeDisabled();
  });
});
