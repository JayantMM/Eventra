import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import RegisterPage from "./RegisterPage";

const mockRegister = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    register: mockRegister,
  }),
}));

function renderRegisterPage() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<div>Login Destination</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits matching payload and redirects to login on success", async () => {
    const user = userEvent.setup();
    mockRegister.mockResolvedValue({
      id: 1,
      full_name: "Jane Doe",
      email: "jane@example.com",
      role: "user",
      is_active: true,
    });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), "  Jane Doe  ");
    await user.type(screen.getByLabelText(/email address/i), "  jane@example.com ");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        full_name: "Jane Doe",
        email: "jane@example.com",
        password: "Password123!",
        confirm_password: "Password123!",
      });
    });

    expect(await screen.findByText("Login Destination")).toBeInTheDocument();
  });

  it("shows client validation errors for invalid inputs and password mismatch", async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), "A");
    await user.type(screen.getByLabelText(/email address/i), "invalid-email");
    await user.type(screen.getByLabelText(/^password$/i), "short");
    await user.type(screen.getByLabelText(/confirm password/i), "different");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(mockRegister).not.toHaveBeenCalled();
    expect(screen.getByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters long/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it("displays backend error detail when registration fails with 409 conflict", async () => {
    const user = userEvent.setup();
    mockRegister.mockRejectedValue({
      response: {
        status: 409,
        data: { detail: "A user with this email already exists." },
      },
    });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), "Jane Doe");
    await user.type(screen.getByLabelText(/email address/i), "jane@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText("A user with this email already exists.")
    ).toBeInTheDocument();
  });

  it("displays formatted backend 422 validation errors", async () => {
    const user = userEvent.setup();
    mockRegister.mockRejectedValue({
      response: {
        status: 422,
        data: {
          detail: [
            {
              loc: ["body", "email"],
              msg: "value is not a valid email address",
            },
          ],
        },
      },
    });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), "Jane Doe");
    await user.type(screen.getByLabelText(/email address/i), "jane@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText("email: value is not a valid email address")
    ).toBeInTheDocument();
  });
});
