// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WonderlandExperience } from "@/components/wonderland/WonderlandExperience";
import { LUXURY_ORNAMENT_CATALOG } from "@/lib/ornaments/catalog";
import { saveStoredParticipantSession } from "@/lib/participants/client-storage";
import type { PublicGameStatusResponse } from "@/services/game/game-service";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

const REVEAL_STATUS: PublicGameStatusResponse = {
  gameId: "game-reveal-1",
  status: "READY_FOR_REVEAL",
  effectiveStatus: "REVEAL_AVAILABLE",
  participantCount: 3,
  participantLimit: 3,
  completedContributionsCount: 3,
  revealAt: "2026-12-25T18:30:00.000Z",
  isRevealAvailable: true,
  serverTime: "2026-12-25T19:00:00.000Z",
  ornamentsSummary: { totalPlaced: 2, totalExpected: 3 },
};

const REVEAL_ORNAMENTS: readonly PublicTreeOrnamentDto[] = [
  {
    id: "orn-godwin",
    recipientName: "Godwin",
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
    submittedAt: "2026-12-24T12:00:00.000Z",
  },
  {
    id: "orn-clara",
    recipientName: "Clara",
    ornamentDesignId: LUXURY_ORNAMENT_CATALOG[1]!.id,
    ornamentDesign: {
      id: LUXURY_ORNAMENT_CATALOG[1]!.id,
      name: LUXURY_ORNAMENT_CATALOG[1]!.name,
      assetPath: LUXURY_ORNAMENT_CATALOG[1]!.assetPath,
      thumbnailPath: LUXURY_ORNAMENT_CATALOG[1]!.thumbnailPath,
      materialConfig: LUXURY_ORNAMENT_CATALOG[1]!.materialConfig,
    },
    treeSlotIndex: 1,
    completionState: "PLACED",
    submittedAt: "2026-12-24T12:05:00.000Z",
  },
];

describe("Magical personal ornament highlight and letter reveal modal (F8.2 & F8.3)", () => {
  it("highlights personal ornament, blocks other participants' ornaments, and unveils the parchment Christmas letter", async () => {
    saveStoredParticipantSession({
      gameId: "game-reveal-1",
      participantId: "p-godwin",
      displayName: "Godwin",
    });

    const fetchMock = vi.fn().mockImplementation((input: string | URL) => {
      const url = String(input);
      if (url.includes("/api/game/status")) {
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, data: REVEAL_STATUS }), { status: 200 })
        );
      }
      if (url.includes("/api/tree/ornaments")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              data: {
                gameId: "game-reveal-1",
                participantLimit: 3,
                effectiveStatus: "REVEAL_AVAILABLE",
                isRevealAvailable: true,
                revealAt: REVEAL_STATUS.revealAt,
                serverTime: REVEAL_STATUS.serverTime,
                ornaments: REVEAL_ORNAMENTS,
              },
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/participants/assignment")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              data: {
                gameId: "game-reveal-1",
                participantName: "Godwin",
                christmasChildName: "Clara",
                assignmentStatus: "ASSIGNED",
                contributionStatus: "SUBMITTED",
                canEditContribution: false,
              },
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/ornaments/orn-godwin/open")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              data: {
                ornamentId: "orn-godwin",
                recipientName: "Godwin",
                alias: "Starlight Reindeer",
                messageContent: "May your Christmas sparkle with warmth and joy!",
                ornamentDesignId: LUXURY_ORNAMENT_CATALOG[0]!.id,
                revealAt: REVEAL_STATUS.revealAt,
              },
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: false }), { status: 404 }));
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <WonderlandExperience initialStatus={REVEAL_STATUS} initialOrnaments={REVEAL_ORNAMENTS} />
    );

    // Personal glowing ornament CTA appears automatically
    expect(await screen.findByTestId("personal-reveal-cta")).toBeInTheDocument();

    // Clicking Clara's ornament displays locked toast and NEVER opens the modal
    fireEvent.click(screen.getByTestId("ornament-pill-orn-clara"));
    expect(screen.getByTestId("ornament-interaction-toast")).toHaveTextContent(
      "This ornament belongs to Clara."
    );
    expect(screen.queryByTestId("letter-reveal-modal")).not.toBeInTheDocument();

    // Clicking Open My Christmas Ornament unveils the luxury parchment modal
    fireEvent.click(screen.getByTestId("open-my-ornament-button"));
    expect(await screen.findByTestId("letter-reveal-modal")).toBeInTheDocument();
    expect(screen.getByTestId("revealed-letter-message")).toHaveTextContent(
      "May your Christmas sparkle with warmth and joy!"
    );
    expect(screen.getByTestId("revealed-letter-alias")).toHaveTextContent("— Starlight Reindeer");

    // Closing via Escape or Close button dismisses cleanly after Framer Motion exit
    fireEvent.click(screen.getByRole("button", { name: "Close Letter" }));
    await waitFor(() => {
      expect(screen.queryByTestId("letter-reveal-modal")).not.toBeInTheDocument();
    });
  });
});
