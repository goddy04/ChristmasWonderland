// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RevealCountdownHud } from "@/components/wonderland/RevealCountdownHud";

afterEach(() => {
  cleanup();
});

describe("RevealCountdownHud component (F7.3)", () => {
  it("renders live countdown tiles before reveal and switches cleanly to Ornaments Unlocked badge when reveal is live", () => {
    const { rerender } = render(
      <RevealCountdownHud
        revealAt="2030-12-25T18:30:00.000Z"
        countdown={{
          totalMs: 90061000,
          isReached: false,
          days: 1,
          hours: 1,
          minutes: 1,
          seconds: 1,
          formatted: "01d 01h 01m 01s",
        }}
        isRevealAvailable={false}
        effectiveStatus="READY_FOR_REVEAL"
      />
    );

    expect(screen.getByTestId("reveal-countdown-hud")).toHaveTextContent(
      "Countdown to Christmas Reveal"
    );
    expect(screen.getByTestId("countdown-timer-readout")).toHaveTextContent("01d01h01m01s");

    rerender(
      <RevealCountdownHud
        revealAt="2030-12-25T18:30:00.000Z"
        countdown={{
          totalMs: 0,
          isReached: true,
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          formatted: "00d 00h 00m 00s",
        }}
        isRevealAvailable={true}
        effectiveStatus="REVEAL_AVAILABLE"
      />
    );

    expect(screen.getByTestId("reveal-live-badge")).toHaveTextContent("Ornaments Unlocked ✦");
  });
});
