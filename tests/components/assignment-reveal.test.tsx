import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AssignmentReveal } from "@/components/participants/AssignmentReveal";

describe("AssignmentReveal UI Component (Phase 4 F4.7)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches private assignment with encoded Unicode header, shields name behind wax seal until clicked, and allows re-hiding", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            gameId: "55555555-5555-4555-8555-555555555555",
            participantName: "Élodie",
            christmasChildName: "Godwin",
            assignmentStatus: "ASSIGNED",
            contributionStatus: "NOT_STARTED",
            canEditContribution: true,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<AssignmentReveal participantName="Élodie" />);

    await waitFor(() => {
      expect(screen.getByTestId("sealed-assignment-card")).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/participants/assignment",
      expect.objectContaining({
        method: "GET",
        cache: "no-store",
        headers: {
          "x-participant-name": encodeURIComponent("Élodie"),
        },
      })
    );

    // Over-the-shoulder privacy: child's name is NOT rendered before clicking Reveal
    expect(screen.queryByTestId("assigned-child-name")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reveal My Christmas Child/i }));

    expect(screen.getByTestId("christmas-child-reveal")).toBeInTheDocument();
    expect(screen.getByTestId("assigned-child-name")).toHaveTextContent("Godwin");
    expect(screen.getByText(/Christmas Letter: Not Started/i)).toBeInTheDocument();

    // Re-hide hides the child name again
    fireEvent.click(screen.getByRole("button", { name: /Hide Name/i }));
    expect(screen.queryByTestId("assigned-child-name")).not.toBeInTheDocument();
    expect(screen.getByTestId("sealed-assignment-card")).toBeInTheDocument();
  });

  it("renders retryable ErrorState on 409 ASSIGNMENTS_NOT_READY and calls onSessionInvalid on 404 PARTICIPANT_NOT_FOUND", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: "ASSIGNMENTS_NOT_READY",
            message: "Secret Santa assignments are not ready yet.",
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      )
    );

    const { unmount } = render(<AssignmentReveal participantName="Clara" />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Secret Santa assignments are not ready yet/i
      );
      expect(screen.getByRole("button", { name: /Try Again/i })).toBeInTheDocument();
    });

    unmount();

    const onSessionInvalid = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: "PARTICIPANT_NOT_FOUND",
            message: "We couldn't find your registration.",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<AssignmentReveal participantName="StaleUser" onSessionInvalid={onSessionInvalid} />);

    await waitFor(() => {
      expect(onSessionInvalid).toHaveBeenCalledTimes(1);
    });
  });
});
