import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../api/authApi", () => ({
  fetchCurrentUser: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}));

vi.mock("../api/client", () => ({
  getStoredToken: vi.fn(() => null),
  setStoredToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}));

import { loginUser, fetchCurrentUser, registerUser } from "../api/authApi";
import { setStoredToken } from "../api/client";

function AuthConsumer() {
  const { user, token, isAuthenticated, isAdmin, login, register, logout } = useAuth();

  return (
    <div>
      <p data-testid="user">{user?.full_name || "No user"}</p>
      <p data-testid="token">{token || "No token"}</p>
      <p data-testid="authenticated">{String(isAuthenticated)}</p>
      <p data-testid="admin">{String(isAdmin)}</p>
      <button onClick={() => login({
        email: "test@example.com",
        password: "Password123"
      })}>Login</button>
      <button onClick={() => register({
        full_name: "New User",
        email: "new@example.com",
        password: "Password123",
        confirm_password: "Password123"
      })}>Register</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchCurrentUser.mockResolvedValue(null);
  });

  it("starts without an authenticated user", () => {
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    expect(screen.getByTestId("user")).toHaveTextContent("No user");
    expect(screen.getByTestId("authenticated")).toHaveTextContent("false");
    expect(screen.getByTestId("admin")).toHaveTextContent("false");
  });

  it("logs in and stores the JWT token", async () => {
    loginUser.mockResolvedValue({
      access_token: "test-jwt-token",
      user: {
        id: 1,
        full_name: "Test User",
        email: "test@example.com",
        role: "user"
      }
    });

    render(<AuthProvider><AuthConsumer /></AuthProvider>);

    await act(async () => {
      screen.getByRole("button", { name: "Login" }).click();
    });

    expect(screen.getByTestId("user")).toHaveTextContent("Test User");
    expect(screen.getByTestId("token")).toHaveTextContent("test-jwt-token");
    expect(screen.getByTestId("authenticated")).toHaveTextContent("true");
    expect(setStoredToken).toHaveBeenCalledWith("test-jwt-token");
  });

  it("logs out and clears the session", async () => {
    loginUser.mockResolvedValue({
      access_token: "test-jwt-token",
      user: {
        id: 1,
        full_name: "Test User",
        email: "test@example.com",
        role: "user"
      }
    });

    render(<AuthProvider><AuthConsumer /></AuthProvider>);

    await act(async () => {
      screen.getByRole("button", { name: "Login" }).click();
    });

    await act(async () => {
      screen.getByRole("button", { name: "Logout" }).click();
    });

    expect(screen.getByTestId("user")).toHaveTextContent("No user");
    expect(screen.getByTestId("token")).toHaveTextContent("No token");
    expect(screen.getByTestId("authenticated")).toHaveTextContent("false");
    expect(setStoredToken).toHaveBeenLastCalledWith(null);
  });

  it("identifies an admin user", async () => {
    loginUser.mockResolvedValue({
      access_token: "admin-token",
      user: {
        id: 2,
        full_name: "Admin User",
        email: "admin@example.com",
        role: "admin"
      }
    });

    render(<AuthProvider><AuthConsumer /></AuthProvider>);

    await act(async () => {
      screen.getByRole("button", { name: "Login" }).click();
    });

    expect(screen.getByTestId("admin")).toHaveTextContent("true");
  });

  it("delegates register to authApi and returns the created user", async () => {
    registerUser.mockResolvedValue({
      id: 10,
      full_name: "New User",
      email: "new@example.com",
      role: "user",
    });

    render(<AuthProvider><AuthConsumer /></AuthProvider>);

    await act(async () => {
      screen.getByRole("button", { name: "Register" }).click();
    });

    expect(registerUser).toHaveBeenCalledWith({
      full_name: "New User",
      email: "new@example.com",
      password: "Password123",
      confirm_password: "Password123",
    });
    expect(screen.getByTestId("authenticated")).toHaveTextContent("false");
  });
});
