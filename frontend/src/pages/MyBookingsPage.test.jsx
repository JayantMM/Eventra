import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import MyBookingsPage from "./MyBookingsPage";

vi.mock("../api/bookingsApi", () => ({
  listMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}));

import { cancelBooking, listMyBookings } from "../api/bookingsApi";

const SAMPLE_BOOKINGS = [
  {
    id: 101,
    booking_reference: "EVT-1111AAAA",
    event_id: 1,
    event_name: "AI Builders Conf",
    event_date: "2028-08-20T17:00:00Z",
    venue: "Silicon Arena",
    ticket_quantity: 2,
    unit_price: 75,
    total_price: 150,
    booked_at: "2026-12-01T12:00:00Z",
    status: "CONFIRMED",
    cancelled_at: null,
  },
  {
    id: 102,
    booking_reference: "EVT-2222BBBB",
    event_id: 2,
    event_name: "Indie Rock Live",
    event_date: "2028-09-10T20:00:00Z",
    venue: "Harmony Theater",
    ticket_quantity: 1,
    unit_price: 50,
    total_price: 50,
    booked_at: "2026-12-02T12:00:00Z",
    status: "CANCELLED",
    cancelled_at: "2026-12-03T09:00:00Z",
  },
];

describe("MyBookingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders booking history and filters by status", async () => {
    const user = userEvent.setup();
    listMyBookings.mockResolvedValue(SAMPLE_BOOKINGS);

    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("AI Builders Conf")).toBeInTheDocument();
    expect(screen.getByText("Indie Rock Live")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^cancelled/i }));
    expect(screen.queryByText("AI Builders Conf")).not.toBeInTheDocument();
    expect(screen.getByText("Indie Rock Live")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^confirmed/i }));
    expect(screen.getByText("AI Builders Conf")).toBeInTheDocument();
    expect(screen.queryByText("Indie Rock Live")).not.toBeInTheDocument();
  });

  it("cancels a confirmed booking after dialog confirmation", async () => {
    const user = userEvent.setup();
    listMyBookings.mockResolvedValue([SAMPLE_BOOKINGS[0]]);
    cancelBooking.mockResolvedValue({
      ...SAMPLE_BOOKINGS[0],
      status: "CANCELLED",
      cancelled_at: "2026-12-12T01:00:00Z",
    });

    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>
    );

    await screen.findByText("AI Builders Conf");
    await user.click(screen.getByRole("button", { name: /cancel booking/i }));

    expect(
      screen.getByRole("heading", { name: /cancel booking\?/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(cancelBooking).toHaveBeenCalledWith(101);
    });

    expect(await screen.findByText(/has been cancelled/i)).toBeInTheDocument();
    expect(screen.getByText("CANCELLED")).toBeInTheDocument();
  });
});
