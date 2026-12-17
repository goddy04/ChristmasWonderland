import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

describe("Administrator Login & Logout UI Components (F3.1)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
    refreshMock.mockReset();
  });

  it("renders accessible login form with password toggle, no public signup, and redirects on valid login", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            authenticated: true,
            username: "admin",
            expiresAt: "2026-12-26T00:00:00.000Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<AdminLogin />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Administrator Sign In/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/sign up|register|create account/i)).not.toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/Password/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: /^Show$/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.change(passwordInput, { target: { value: "ValidTestAdminPass#2026" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign In to Administrator Portal/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/login",
        expect.objectContaining({
          method: "POST",
          credentials: "same-origin",
        })
      );
      expect(pushMock).toHaveBeenCalledWith("/admin");
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("displays accessible error alert on invalid credentials without redirecting", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid username or password.",
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<AdminLogin />);

    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "WrongPassword#2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign In to Administrator Portal/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid username or password.");
    });
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("signs out cleanly via POST /api/admin/logout and navigates to /admin/login", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, data: { authenticated: false } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<AdminLogoutButton />);

    fireEvent.click(screen.getByRole("button", { name: /Sign Out/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/admin/logout",
        expect.objectContaining({
          method: "POST",
          credentials: "same-origin",
        })
      );
      expect(pushMock).toHaveBeenCalledWith("/admin/login");
      expect(refreshMock).toHaveBeenCalled();
    });
  });
});
