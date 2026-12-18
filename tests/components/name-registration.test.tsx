import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NameRegistration } from "@/components/participants/NameRegistration";
import { PARTICIPANT_STORAGE_KEY } from "@/lib/participants/client-storage";
import type { PublicGameStatusResponse } from "@/services/game/game-service";

const OPEN_STATUS: PublicGameStatusResponse = {
  gameId: "33333333-3333-4333-8333-333333333333",
  status: "REGISTRATION_OPEN",
  effectiveStatus: "REGISTRATION_OPEN",
  participantCount: 1,
  participantLimit: 5,
  revealAt: "2026-12-25T13:00:00.000Z",
  isRevealAvailable: false,
  completedContributionsCount: 0,
  serverTime: "2026-12-20T12:00:00.000Z",
  ornamentsSummary: {
    totalPlaced: 0,
    totalExpected: 5,
  },
};

describe("NameRegistration UI Component (Phase 4 F4.1)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("renders waiting screen cleanly when game is still in SETUP", () => {
    render(
      <NameRegistration
        initialStatus={{
          ...OPEN_STATUS,
          status: "SETUP",
          effectiveStatus: "SETUP",
          participantCount: 0,
          participantLimit: null,
          revealAt: null,
        }}
      />
    );

    expect(
      screen.getByRole("heading", { name: /Christmas Wonderland Is Being Prepared/i })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Your Name/i)).not.toBeInTheDocument();
  });

  it("registers a valid participant without password fields, updates progress, and persists across remount", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            participant: {
              id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
              displayName: "Clara",
            },
            gameId: OPEN_STATUS.gameId,
            registrationStatus: "REGISTERED",
            participantCount: 2,
            participantLimit: 5,
            gameStatus: "REGISTRATION_OPEN",
            effectiveStatus: "REGISTRATION_OPEN",
            assignmentsGenerated: false,
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    const { unmount } = render(<NameRegistration initialStatus={OPEN_STATUS} />);

    // Strictly name-only: no password field or public name dropdown
    expect(screen.queryByLabelText(/Password/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: "  Clara  " } });
    fireEvent.click(screen.getByRole("button", { name: /Join Christmas Wonderland/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/participants/register",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ name: "Clara" }),
        })
      );
      expect(screen.getByRole("heading", { name: /Welcome, Clara!/i })).toBeInTheDocument();
      expect(screen.getByTestId("public-participant-progress")).toHaveTextContent("2 of 5");
    });

    // Simulate browser page refresh (remount with updated server count)
    unmount();
    render(<NameRegistration initialStatus={{ ...OPEN_STATUS, participantCount: 2 }} />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Welcome, Clara!/i })).toBeInTheDocument();
    });
  });

  it("clears stale localStorage session if active gameId changed after a reset and shows inline errors on 409 conflict", async () => {
    window.localStorage.setItem(
      PARTICIPANT_STORAGE_KEY,
      JSON.stringify({
        gameId: "old-reset-game-id",
        participantId: "old-participant",
        displayName: "OldUser",
      })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: "DUPLICATE_PARTICIPANT_NAME",
            message: "That name is already registered in this Christmas Wonderland event.",
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<NameRegistration initialStatus={OPEN_STATUS} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Your Name/i)).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(PARTICIPANT_STORAGE_KEY)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: "Godwin" } });
    fireEvent.click(screen.getByRole("button", { name: /Join Christmas Wonderland/i }));

    await waitFor(() => {
      const alert = screen.getByTestId("duplicate-name-alert");
      expect(alert).toHaveTextContent(/already registered/i);
      expect(alert).toHaveTextContent(/ignoring letter case and extra spaces/i);
      expect(screen.getByLabelText(/Your Name/i)).toHaveFocus();
    });

    // Clicking the duplicate shortcut switches to Resume mode with the same input preserved
    fireEvent.click(screen.getByRole("button", { name: /Resume your spot/i }));
    expect(
      screen.getByRole("heading", { name: /Resume Your Christmas Wonderland Spot/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Your Registered Name/i)).toHaveValue("Godwin");
  });

  it("allows returning participants to resume via POST /api/participants/identify even after all spots are filled", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            gameId: OPEN_STATUS.gameId,
            participant: {
              id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
              displayName: "Godwin",
            },
            gameStatus: "REGISTRATION_OPEN",
            effectiveStatus: "REGISTRATION_OPEN",
            participantCount: 5,
            participantLimit: 5,
            hasAssignment: false,
            contributionStatus: "NOT_STARTED",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <NameRegistration
        initialStatus={{
          ...OPEN_STATUS,
          participantCount: 5,
          participantLimit: 5,
        }}
      />
    );

    expect(screen.getByText(/new registrations are closed/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Your Registered Name/i), {
      target: { value: "  godwin  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Resume My Spot/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/participants/identify",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ name: "godwin" }),
        })
      );
      expect(screen.getByRole("heading", { name: /Welcome back, Godwin!/i })).toBeInTheDocument();
    });
  });

  it("transitions immediately into the post-registration panel when the N-th participant closes registration", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              participant: {
                id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
                displayName: "FinalGuest",
              },
              gameId: OPEN_STATUS.gameId,
              registrationStatus: "REGISTERED",
              participantCount: 5,
              participantLimit: 5,
              gameStatus: "ASSIGNMENTS_GENERATED",
              effectiveStatus: "ASSIGNMENTS_GENERATED",
              registrationClosed: true,
              assignmentsGenerated: true,
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: OPEN_STATUS.gameId,
              participantName: "FinalGuest",
              christmasChildName: "Clara",
              assignmentStatus: "ASSIGNED",
              contributionStatus: "NOT_STARTED",
              canEditContribution: true,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<NameRegistration initialStatus={{ ...OPEN_STATUS, participantCount: 4 }} />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: "FinalGuest" } });
    fireEvent.click(screen.getByRole("button", { name: /Join Christmas Wonderland/i }));

    await waitFor(() => {
      expect(screen.getByTestId("public-status-badge")).toHaveTextContent("ASSIGNMENTS GENERATED");
      expect(screen.getByTestId("post-registration-panel")).toHaveTextContent(
        /Registration has automatically closed and locked/i
      );
      expect(screen.getByRole("status")).toHaveTextContent(/filled the final spot/i);
      expect(screen.getByTestId("sealed-assignment-card")).toBeInTheDocument();
    });
  });

  it("syncs seamlessly to closed/resume mode when an (N+1)-th submission hits 409 REGISTRATION_CLOSED", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "REGISTRATION_CLOSED",
              message: "Registration is now closed for this Christmas Wonderland event.",
            },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              ...OPEN_STATUS,
              status: "ASSIGNMENTS_GENERATED",
              effectiveStatus: "ASSIGNMENTS_GENERATED",
              participantCount: 5,
              participantLimit: 5,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<NameRegistration initialStatus={{ ...OPEN_STATUS, participantCount: 4 }} />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: "Latecomer" } });
    fireEvent.click(screen.getByRole("button", { name: /Join Christmas Wonderland/i }));

    await waitFor(() => {
      expect(screen.getByTestId("registration-closed-banner")).toHaveTextContent(
        /Registration Automatically Closed/i
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/Registration is now closed/i);
      expect(screen.getByRole("button", { name: /Resume My Spot/i })).toBeInTheDocument();
    });
  });
});
