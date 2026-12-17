import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "@/app/page";
import { CHRISTMAS_THEME_COLORS } from "@/styles/theme";

describe("HomePage (Phase 1 F1.1 Foundation)", () => {
  it("renders the Christmas Wonderland primary heading and semantic main landmark", () => {
    render(<HomePage />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /Christmas Wonderland/i })
    ).toBeInTheDocument();
  });

  it("renders all luxury Christmas visual color tokens", () => {
    render(<HomePage />);

    for (const token of CHRISTMAS_THEME_COLORS) {
      expect(screen.getByText(token.name)).toBeInTheDocument();
      expect(screen.getByText(token.hex)).toBeInTheDocument();
    }
  });

  it("does not include any non-functional decorative buttons or placeholder forms", () => {
    render(<HomePage />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
  });
});
