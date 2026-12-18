// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssignmentReveal } from "@/components/participants/AssignmentReveal";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Integrated Assignment -> Letter -> Ornament Placement Journey (F7.2)", () => {
  it("guides participant seamlessly from sealed envelope to letter draft to hanging an ornament on the tree", async () => {
    const fetchMock = vi
      .fn()
      // 1. GET /api/participants/assignment
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: "game-1",
              participantName: "Godwin",
              christmasChildName: "Clara",
              assignmentStatus: "ASSIGNED",
              contributionStatus: "NOT_STARTED",
              canEditContribution: true,
            },
          }),
          { status: 200 }
        )
      )
      // 2. GET /api/contributions/me
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: "game-1",
              christmasChildName: "Clara",
              contribution: null,
              canEdit: true,
              effectiveStatus: "ASSIGNMENTS_GENERATED",
            },
          }),
          { status: 200 }
        )
      )
      // 3. POST /api/contributions (draft)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              contribution: {
                id: "contrib-1",
                recipientName: "Clara",
                messageContent: "Warmest Christmas wishes to you!",
                alias: "Golden Star",
                ornamentDesignId: null,
                treeSlotIndex: null,
                submittedAt: null,
                updatedAt: "2026-12-20T12:00:00.000Z",
              },
              gameStatus: "ASSIGNMENTS_GENERATED",
              effectiveStatus: "ASSIGNMENTS_GENERATED",
            },
          }),
          { status: 201 }
        )
      )
      // 4. GET /api/ornaments/designs
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: { designs: LUXURY_ORNAMENT_CATALOG },
          }),
          { status: 200 }
        )
      )
      // 5. PATCH /api/contributions (hang ornament)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              contribution: {
                id: "contrib-1",
                recipientName: "Clara",
                messageContent: "Warmest Christmas wishes to you!",
                alias: "Golden Star",
                ornamentDesignId: "golden-filigree-orb",
                treeSlotIndex: 0,
                submittedAt: "2026-12-20T12:05:00.000Z",
                updatedAt: "2026-12-20T12:05:00.000Z",
              },
              gameStatus: "CONTRIBUTIONS_IN_PROGRESS",
              effectiveStatus: "CONTRIBUTIONS_IN_PROGRESS",
            },
          }),
          { status: 200 }
        )
      );

    vi.stubGlobal("fetch", fetchMock);
    const onPlaced = vi.fn();

    render(<AssignmentReveal participantName="Godwin" onOrnamentPlaced={onPlaced} />);

    // Step 1: Unseal envelope
    fireEvent.click(await screen.findByRole("button", { name: /Reveal My Christmas Child/i }));
    expect(screen.getByTestId("assigned-child-name")).toHaveTextContent("Clara");

    // Step 2: Open letter editor and save draft
    fireEvent.click(screen.getByRole("button", { name: /Write Christmas Letter/i }));
    expect(await screen.findByText("Write for Clara")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Your Christmas Letter"), {
      target: { value: "Warmest Christmas wishes to you!" },
    });
    fireEvent.change(screen.getByLabelText("Secret Santa Alias (Signature)"), {
      target: { value: "Golden Star" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Letter Draft" }));
    expect(await screen.findByTestId("message-editor-success")).toBeInTheDocument();

    // Step 3: Continue to ornament boutique and hang ornament
    fireEvent.click(screen.getByRole("button", { name: /Choose Ornament & Hang on Tree/i }));
    expect(await screen.findByText("Choose an Ornament for Clara")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("ornament-option-golden-filigree-orb"));
    fireEvent.click(screen.getByRole("button", { name: /Hang Ornament for Clara/i }));

    expect(await screen.findByTestId("ornament-hung-celebration")).toBeInTheDocument();
    expect(onPlaced).toHaveBeenCalledTimes(1);
  });
});
