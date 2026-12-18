// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrnamentSelector } from "@/components/ornaments/OrnamentSelector";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("OrnamentSelector component (F5.3)", () => {
  it("renders all 8 luxury ornaments, shows recipient nameplate only, and hangs the chosen ornament", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: { designs: LUXURY_ORNAMENT_CATALOG },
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
                messageContent: "Merry Christmas!",
                alias: "Snowy Owl",
                ornamentDesignId: "frost-crystal-teardrop",
                treeSlotIndex: 0,
                submittedAt: "2026-12-20T14:00:00.000Z",
                updatedAt: "2026-12-20T14:00:00.000Z",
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

    render(
      <OrnamentSelector
        participantName="Godwin"
        recipientName="Clara"
        onOrnamentPlaced={onPlaced}
      />
    );

    expect(await screen.findByText("Choose an Ornament for Clara")).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(8);
    expect(screen.getByTestId("ornament-recipient-nameplate")).toHaveTextContent("For Clara");
    expect(screen.getByTestId("ornament-selected-preview")).not.toHaveTextContent("Godwin");

    fireEvent.click(screen.getByTestId("ornament-option-frost-crystal-teardrop"));
    expect(screen.getByTestId("ornament-option-frost-crystal-teardrop")).toHaveAttribute(
      "aria-checked",
      "true"
    );

    fireEvent.click(screen.getByRole("button", { name: /Hang Ornament for Clara/i }));

    expect(await screen.findByTestId("ornament-placed-confirmation")).toHaveTextContent(
      "Your ornament for Clara is now hanging on the shared Christmas tree!"
    );
    expect(onPlaced).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/contributions",
      expect.objectContaining({ method: "PATCH" })
    );
  });
});
