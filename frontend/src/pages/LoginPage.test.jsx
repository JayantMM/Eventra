import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import LoginPage from "./LoginPage";

const mockLogin = vi.fn();
const mockClearSessionNotice = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    login: mockLogin,
    sessionNotice: "",
    clearSessionNotice: mockClearSessionNotice,
  }),
}));

function renderLoginPage(initialEntry = "/login") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>User Dashboard</div>} />
        <Route path="/admin" element={<div>Admin Dashboard</div>} />
        <Route path="/events/42" element={<div>Event 42 Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("logs in a standard user and navigates to /dashboard", async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({
      access_token: "jwt-token",
      token_type: "bearer",
      user: { id: 1, full_name: "Jane Doe", email: "jane@example.com", role: "user" },
    });

    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), "  jane@example.com ");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: "jane@example.com",
        password: "Password123!",
      });
    });

    expect(await screen.findByText("User Dashboard")).toBeInTheDocument();
  });

  it("redirects an admin user to /admin", async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({
      access_token: "admin-jwt",
      token_type: "bearer",
      user: { id: 2, full_name: "Admin", email: "admin@example.com", role: "admin" },
    });

    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), "admin@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Admin Dashboard")).toBeInTheDocument();
  });

  it("redirects back to the originating route when location.state.from is set", async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({
      access_token: "jwt-token",
      token_type: "bearer",
      user: { id: 1, full_name: "Jane Doe", email: "jane@example.com", role: "user" },
    });

    renderLoginPage({
      pathname: "/login",
      state: { from: { pathname: "/events/42" } },
    });

    await user.type(screen.getByLabelText(/email address/i), "jane@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Event 42 Page")).toBeInTheDocument();
  });

  it("displays registration success message passed via router state", () => {
    renderLoginPage({
      pathname: "/login",
      state: {
        registeredMessage:
          "Account created successfully! Please sign in with your credentials.",
      },
    });

    expect(
      screen.getByText(
        "Account created successfully! Please sign in with your credentials."
      )
    ).toBeInTheDocument();
  });

  it("validates missing email and password before submitting", async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(mockLogin).not.toHaveBeenCalled();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter your password/i)).toBeInTheDocument();
  });

  it("shows server error message when credentials are invalid", async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      response: {
        status: 401,
        data: { detail: "Invalid email or password." },
      },
    });

    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), "jane@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "WrongPass!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Invalid email or password.")).toBeInTheDocument();
  });
});
