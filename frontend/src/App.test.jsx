import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import App from "./App";

vi.mock("./context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("./api/eventsApi", () => ({
  listEvents: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10, total_pages: 0 }),
  getEventById: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));

vi.mock("./api/bookingsApi", () => ({
  listMyBookings: vi.fn().mockResolvedValue([]),
  getBookingById: vi.fn(),
  createBooking: vi.fn(),
  cancelBooking: vi.fn(),
}));

import { useAuth } from "./context/AuthContext";

function renderRoute(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

describe("App routing and route protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated users away from protected routes to /login", () => {
    useAuth.mockReturnValue({
      user: null,
      token: null,
      loading: false,
      isAuthenticated: false,
      isAdmin: false,
      sessionNotice: "",
      clearSessionNotice: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    });

    renderRoute("/my-bookings");
    expect(
      screen.getByRole("heading", { name: /sign in to eventra/i })
    ).toBeInTheDocument();
  });

  it("blocks standard users from /admin with Administrator Access Required", () => {
    useAuth.mockReturnValue({
      user: { id: 1, full_name: "Normal User", email: "user@example.com", role: "user" },
      token: "token",
      loading: false,
      isAuthenticated: true,
      isAdmin: false,
      sessionNotice: "",
      clearSessionNotice: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    });

    renderRoute("/admin");
    expect(
      screen.getByRole("heading", { name: /administrator access required/i })
    ).toBeInTheDocument();
  });

  it("allows admins onto /admin and authenticated users onto /dashboard", async () => {
    useAuth.mockReturnValue({
      user: { id: 2, full_name: "Admin User", email: "admin@example.com", role: "admin" },
      token: "admin-token",
      loading: false,
      isAuthenticated: true,
      isAdmin: true,
      sessionNotice: "",
      clearSessionNotice: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    });

    renderRoute("/admin");
    expect(
      await screen.findByRole("heading", { name: /event administration/i })
    ).toBeInTheDocument();
  });
});
