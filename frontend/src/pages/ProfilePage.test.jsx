import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import ProfilePage from "./ProfilePage";

const mockRefreshUser = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    user: {
      id: 7,
      full_name: "Jane Doe",
      email: "jane@example.com",
      role: "user",
      is_active: true,
      created_at: "2026-12-01T08:00:00Z",
    },
    refreshUser: mockRefreshUser,
  }),
}));

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays authenticated user details and refreshes profile on demand", async () => {
    const user = userEvent.setup();
    mockRefreshUser.mockResolvedValue({ id: 7 });

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText(/standard user/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /refresh profile/i }));

    await waitFor(() => {
      expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/profile synced/i)).toBeInTheDocument();
  });
});
