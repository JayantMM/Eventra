import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import DashboardPage from "./DashboardPage";

vi.mock("../api/bookingsApi", () => ({
  listMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

import { listMyBookings } from "../api/bookingsApi";
import { useAuth } from "../context/AuthContext";

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: { id: 1, full_name: "Jane Doe", email: "jane@example.com", role: "user" },
      isAdmin: false,
    });
  });

  it("renders user summary stats and recent bookings", async () => {
    listMyBookings.mockResolvedValue([
      {
        id: 11,
        booking_reference: "EVT-AAA111",
        event_id: 3,
        event_name: "Jazz Under Stars",
        event_date: "2028-05-10T19:00:00Z",
        venue: "Skyline Arena",
        ticket_quantity: 2,
        unit_price: 50,
        total_price: 100,
        booked_at: "2026-12-01T10:00:00Z",
        status: "CONFIRMED",
        cancelled_at: null,
      },
      {
        id: 12,
        booking_reference: "EVT-BBB222",
        event_id: 4,
        event_name: "Tech Meetup",
        event_date: "2028-06-15T18:00:00Z",
        venue: "Hub Hall",
        ticket_quantity: 1,
        unit_price: 25,
        total_price: 25,
        booked_at: "2026-12-02T10:00:00Z",
        status: "CANCELLED",
        cancelled_at: "2026-12-03T10:00:00Z",
      },
    ]);

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: /welcome back, jane doe/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Jazz Under Stars")).toBeInTheDocument();
    expect(screen.getAllByText("$100.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("link", { name: /admin console/i })).not.toBeInTheDocument();
  });

  it("shows empty state and admin shortcut when user is an admin", async () => {
    useAuth.mockReturnValue({
      user: { id: 2, full_name: "Admin User", email: "admin@example.com", role: "admin" },
      isAdmin: true,
    });
    listMyBookings.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/you have no bookings yet/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /admin console/i })).toHaveAttribute(
      "href",
      "/admin"
    );
  });
});
