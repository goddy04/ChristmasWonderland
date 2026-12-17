import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NotFoundPage from "@/app/not-found";
import GlobalErrorPage from "@/app/error";

describe("Branded Christmas error & 404 pages", () => {
  it("renders festive 404 page with accessible return link to /", () => {
    render(<NotFoundPage />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /This Trail Leads Into the Snow/i })
    ).toBeInTheDocument();

    const homeLink = screen.getByRole("link", { name: /Return to Christmas Wonderland/i });
    expect(homeLink).toHaveAttribute("href", "/");
  });

  it("renders GlobalErrorPage alert without exposing raw internal error messages and triggers reset", () => {
    const reset = vi.fn();
    const secretError = Object.assign(
      new Error("INTERNAL SQL FAILURE postgresql://user:secret@db"),
      { digest: "ERR-DIGEST-42" }
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(<GlobalErrorPage error={secretError} reset={reset} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/Reference ID: ERR-DIGEST-42/i)).toBeInTheDocument();
    expect(screen.queryByText(/INTERNAL SQL FAILURE/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/secret/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Try Again/i }));
    expect(reset).toHaveBeenCalledTimes(1);

    errorSpy.mockRestore();
  });
});
