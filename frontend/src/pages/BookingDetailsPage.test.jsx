import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import BookingDetailsPage from "./BookingDetailsPage";

vi.mock("../api/bookingsApi", () => ({
  getBookingById: vi.fn(),
  cancelBooking: vi.fn(),
}));

import { cancelBooking, getBookingById } from "../api/bookingsApi";

const CONFIRMED_BOOKING = {
  id: 55,
  booking_reference: "EVT-5555CCCC",
  user_id: 1,
  event_id: 8,
  event_name: "Symphony Gala",
  event_date: "2028-11-12T19:30:00Z",
  venue: "Royal Concert Hall",
  ticket_quantity: 3,
  unit_price: 40,
  total_price: 120,
  booked_at: "2026-12-10T10:00:00Z",
  status: "CONFIRMED",
  cancelled_at: null,
};

function renderPage(initialPath = "/bookings/55") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/bookings/:id" element={<BookingDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("BookingDetailsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays full booking confirmation details and allows cancellation", async () => {
    const user = userEvent.setup();
    getBookingById.mockResolvedValue(CONFIRMED_BOOKING);
    cancelBooking.mockResolvedValue({
      ...CONFIRMED_BOOKING,
      status: "CANCELLED",
      cancelled_at: "2026-12-12T01:30:00Z",
    });

    renderPage();

    await waitFor(() => {
      expect(getBookingById).toHaveBeenCalledWith("55");
    });

    expect(await screen.findByText("Symphony Gala")).toBeInTheDocument();
    expect(
      screen.getByText(/Booking Reference:\s*EVT-5555CCCC/)
    ).toBeInTheDocument();
    expect(screen.getByText("$120.00")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /cancel booking/i }));
    await user.click(screen.getByRole("button", { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(cancelBooking).toHaveBeenCalledWith(55);
    });

    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
  });

  it("shows an error state when booking lookup fails", async () => {
    getBookingById.mockRejectedValue({
      response: {
        status: 404,
        data: { detail: "Booking with id 55 was not found" },
      },
    });

    renderPage();

    expect(
      await screen.findByText("Booking with id 55 was not found")
    ).toBeInTheDocument();
  });
});
