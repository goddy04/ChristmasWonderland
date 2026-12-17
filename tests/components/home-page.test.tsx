import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import HomePage from "@/app/page";
import { CHRISTMAS_THEME_COLORS } from "@/styles/theme";

describe("HomePage (Phase 1 Foundation)", () => {
  it("renders the Christmas Wonderland primary heading, main landmark, and skip link", () => {
    render(<HomePage />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Skip to main content/i })).toHaveAttribute(
      "href",
      "#main-content"
    );
    expect(
      screen.getByRole("heading", { level: 1, name: /Christmas Wonderland/i })
    ).toBeInTheDocument();
  });

  it("renders all luxury Christmas visual color tokens and working foundation links", () => {
    render(<HomePage />);

    for (const token of CHRISTMAS_THEME_COLORS) {
      expect(screen.getByText(token.name)).toBeInTheDocument();
      expect(screen.getByText(token.hex)).toBeInTheDocument();
    }

    expect(screen.getByRole("link", { name: /\/api\/health/i })).toHaveAttribute(
      "href",
      "/api/health"
    );
    expect(screen.getByRole("link", { name: /\/api\/game\/status/i })).toHaveAttribute(
      "href",
      "/api/game/status"
    );
    expect(screen.getByRole("link", { name: /Admin Portal Shell/i })).toHaveAttribute(
      "href",
      "/admin/login"
    );
  });

  it("provides functional shared UI preview controls (zero non-functional decorative buttons)", () => {
    render(<HomePage />);

    fireEvent.click(screen.getByRole("button", { name: /Preview LoadingState/i }));
    expect(screen.getByRole("status")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview ErrorState/i }));
    expect(screen.getByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Recover State/i }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
