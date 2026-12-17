import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AdminLoginShellPage from "@/app/admin/login/page";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { FestiveCard } from "@/components/shared/FestiveCard";
import { FestiveShell } from "@/components/shared/FestiveShell";
import { LoadingState } from "@/components/shared/LoadingState";

describe("Shared festive layout & UI foundation components (F1.4)", () => {
  it("renders FestiveShell with skip link, main landmark, and optional topBar", () => {
    render(
      <FestiveShell topBar={<span>Top Bar Brand</span>}>
        <p>Main Body</p>
      </FestiveShell>
    );

    expect(screen.getByRole("link", { name: /Skip to main content/i })).toHaveAttribute(
      "href",
      "#main-content"
    );
    expect(screen.getByText("Top Bar Brand")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByText("Main Body")).toBeInTheDocument();
  });

  it("renders FestiveCard variants cleanly", () => {
    const { rerender } = render(<FestiveCard variant="emerald">Emerald Card</FestiveCard>);
    expect(screen.getByText("Emerald Card")).toBeInTheDocument();

    rerender(<FestiveCard variant="parchment">Parchment Card</FestiveCard>);
    expect(screen.getByText("Parchment Card")).toHaveClass("bg-letter-parchment");

    rerender(<FestiveCard variant="crimson">Crimson Card</FestiveCard>);
    expect(screen.getByText("Crimson Card")).toBeInTheDocument();
  });

  it("renders accessible LoadingState status announcement", () => {
    render(
      <LoadingState
        title="Loading Shared Tree"
        description="Gathering the latest ornaments."
        compact
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("Loading Shared Tree")).toBeInTheDocument();
    expect(screen.getByText("Gathering the latest ornaments.")).toBeInTheDocument();
  });

  it("renders accessible ErrorState alert with retry callback and action link", () => {
    const onRetry = vi.fn();
    render(
      <ErrorState
        title="Unable to Load Tree"
        message="Please retry in a moment."
        code="TREE_FETCH_FAILED"
        onRetry={onRetry}
        actionHref="/"
        actionLabel="Go Home"
      />
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Error Code: TREE_FETCH_FAILED")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go Home" })).toHaveAttribute("href", "/");

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("handles ConfirmationDialog open, Escape dismiss, Cancel, and Confirm", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { rerender } = render(
      <ConfirmationDialog
        open={false}
        title="Confirm Selection"
        description="Place this ornament on the tree?"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <ConfirmationDialog
        open
        title="Confirm Selection"
        description="Place this ornament on the tree?"
        confirmLabel="Place Ornament"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Place Ornament" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("enforces requiredPhrase gate on destructive ConfirmationDialog", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmationDialog
        open
        title="Reset Game"
        description="This action clears all data."
        tone="crimson"
        requiredPhrase="RESET CHRISTMAS WONDERLAND"
        confirmLabel="Confirm Reset"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const confirmButton = screen.getByRole("button", { name: "Confirm Reset" });
    const phraseInput = screen.getByRole("textbox");

    expect(confirmButton).toBeDisabled();

    fireEvent.change(phraseInput, { target: { value: "reset christmas wonderland" } });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(phraseInput, { target: { value: "RESET CHRISTMAS WONDERLAND" } });
    expect(confirmButton).toBeEnabled();

    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("renders /admin/login shell without fake password inputs and links cleanly to / and /api/health", () => {
    render(<AdminLoginShellPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Administrator Entrance/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Phase 3 · Feature F3\.1/i)).toBeInTheDocument();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.getByRole("link", { name: /Return to Christmas Wonderland/i })).toHaveAttribute(
      "href",
      "/"
    );
    expect(screen.getByRole("link", { name: /Verify \/api\/health/i })).toHaveAttribute(
      "href",
      "/api/health"
    );
  });
});
