// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MessageEditor } from "@/components/contributions/MessageEditor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MessageEditor and MessagePreview components (F5.1)", () => {
  it("loads blank desk, inserts festive prompt, previews parchment safely, and saves a draft", async () => {
    const fetchMock = vi
      .fn()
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
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              contribution: {
                id: "contrib-1",
                recipientName: "Clara",
                messageContent: "One of my favorite memories with you this year was snow cocoa!",
                alias: "Midnight Reindeer",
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
      );

    vi.stubGlobal("fetch", fetchMock);
    const onSaved = vi.fn();

    render(<MessageEditor participantName="Godwin" onContributionSaved={onSaved} />);

    expect(await screen.findByText("Write for Clara")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "+ A warm memory" }));
    const textarea = screen.getByLabelText("Your Christmas Letter") as HTMLTextAreaElement;
    expect(textarea.value).toContain("One of my favorite memories with you this year was ");

    fireEvent.change(textarea, {
      target: {
        value: "One of my favorite memories with you this year was snow cocoa! <script>x</script>",
      },
    });
    fireEvent.change(screen.getByLabelText("Secret Santa Alias (Signature)"), {
      target: { value: "Midnight Reindeer" },
    });

    // Preview renders raw text safely without executing HTML
    fireEvent.click(screen.getByRole("button", { name: /Preview Parchment/i }));
    const preview = screen.getByTestId("christmas-letter-preview");
    expect(preview).toHaveTextContent("Dear Clara,");
    expect(preview).toHaveTextContent("<script>x</script>");
    expect(screen.getByTestId("letter-preview-alias")).toHaveTextContent("— Midnight Reindeer");

    fireEvent.click(screen.getByRole("button", { name: "Continue Writing" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Letter Draft" }));

    expect(await screen.findByTestId("message-editor-success")).toHaveTextContent(
      "Your Christmas letter draft has been safely saved."
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/contributions",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("displays locked state cleanly when reveal has already begun", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: "game-1",
              christmasChildName: "Elena",
              contribution: {
                id: "contrib-2",
                messageContent: "Warm wishes forever!",
                alias: "Winter Star",
                ornamentDesignId: "crimson-gold-bauble",
                treeSlotIndex: 0,
                submittedAt: "2026-12-20T12:00:00.000Z",
                updatedAt: "2026-12-20T12:00:00.000Z",
              },
              canEdit: false,
              effectiveStatus: "REVEAL_AVAILABLE",
            },
          }),
          { status: 200 }
        )
      )
    );

    render(<MessageEditor participantName="Godwin" />);

    await waitFor(() => {
      expect(screen.getByTestId("contribution-locked-banner")).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Your Christmas Letter")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Save Letter/i })).not.toBeInTheDocument();
  });

  it("uses PATCH for existing drafts and locks editor immediately on 409 REVEAL_ALREADY_STARTED", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              gameId: "game-1",
              christmasChildName: "Clara",
              contribution: {
                id: "contrib-1",
                messageContent: "Existing draft",
                alias: "Snowy Elf",
                ornamentDesignId: null,
                treeSlotIndex: null,
                submittedAt: null,
                updatedAt: "2026-12-20T12:00:00.000Z",
              },
              canEdit: true,
              effectiveStatus: "ASSIGNMENTS_GENERATED",
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "REVEAL_ALREADY_STARTED",
              message: "The Christmas reveal has already begun.",
            },
          }),
          { status: 409 }
        )
      );

    vi.stubGlobal("fetch", fetchMock);

    render(<MessageEditor participantName="Godwin" />);
    expect(await screen.findByDisplayValue("Existing draft")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Update Letter Draft" }));

    expect(await screen.findByTestId("contribution-locked-banner")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/contributions",
      expect.objectContaining({ method: "PATCH" })
    );
  });
});
