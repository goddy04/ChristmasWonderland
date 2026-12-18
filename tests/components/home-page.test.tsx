import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "@/app/page";
import * as gameService from "@/services/game/game-service";
import * as treeService from "@/services/ornaments/tree-ornaments-service";

describe("HomePage (Participant Wonderland Landing — Phase 4 F4.1)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders main landmark, skip link, Christmas Wonderland heading, NameRegistration, and utility links", async () => {
    vi.spyOn(gameService, "getPublicGameStatus").mockResolvedValueOnce({
      gameId: "44444444-4444-4444-8444-444444444444",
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
    });

    vi.spyOn(treeService, "getPublicTreeOrnaments").mockResolvedValueOnce({
      gameId: "44444444-4444-4444-8444-444444444444",
      participantLimit: 5,
      effectiveStatus: "REGISTRATION_OPEN",
      isRevealAvailable: false,
      revealAt: "2026-12-25T13:00:00.000Z",
      serverTime: "2026-12-20T12:00:00.000Z",
      ornaments: [],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: false }), { status: 500 }))
    );

    const page = await HomePage();
    render(page);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByTestId("christmas-world-stage")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Skip to main content/i })).toHaveAttribute(
      "href",
      "#main-content"
    );
    expect(
      screen.getByRole("heading", { level: 1, name: /Christmas Wonderland/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Your Name/i)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Admin Portal/i })).toHaveAttribute(
      "href",
      "/admin/login"
    );
    expect(screen.getByRole("link", { name: /\/api\/game\/status/i })).toHaveAttribute(
      "href",
      "/api/game/status"
    );
    expect(screen.getByRole("link", { name: /\/api\/health/i })).toHaveAttribute(
      "href",
      "/api/health"
    );
  });
});
