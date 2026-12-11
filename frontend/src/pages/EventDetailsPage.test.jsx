import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import EventDetailsPage from "./EventDetailsPage";

vi.mock("../api/eventsApi", () => ({
  getEventById: vi.fn(),
}));

vi.mock("../api/bookingsApi", () => ({
  createBooking: vi.fn(),
}));

const mockUseAuth = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

import { createBooking } from "../api/bookingsApi";
import { getEventById } from "../api/eventsApi";

describe("EventDetailsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ isAuthenticated: false });
  });

  it("loads event details using the :id route parameter", async () => {
    getEventById.mockResolvedValue({
      id: 7,
      event_code: "EVT-2027-007",
      name: "AI Builders Summit",
      description: "Deep dive into AI systems.",
      venue: "Grand Hall",
      category: "Technology",
      event_date: "2027-06-15T18:00:00Z",
      ticket_price: 99,
      total_seats: 100,
      available_seats: 75,
    });

    render(
      <MemoryRouter initialEntries={["/events/7"]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getEventById).toHaveBeenCalledWith("7");
    });

    expect(
      await screen.findByRole("heading", { name: "AI Builders Summit" })
    ).toBeInTheDocument();
    expect(screen.getByText("Grand Hall")).toBeInTheDocument();
  });

  it("also supports :eventId route parameter", async () => {
    getEventById.mockResolvedValue({
      id: 9,
      event_code: "EVT-2027-009",
      name: "Cloud Native Day",
      description: "Kubernetes and cloud systems.",
      venue: "Metro Expo",
      category: "Technology",
      event_date: "2027-07-20T18:00:00Z",
      ticket_price: 80,
      total_seats: 150,
      available_seats: 120,
    });

    render(
      <MemoryRouter initialEntries={["/events/9"]}>
        <Routes>
          <Route path="/events/:eventId" element={<EventDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getEventById).toHaveBeenCalledWith("9");
    });

    expect(
      await screen.findByRole("heading", { name: "Cloud Native Day" })
    ).toBeInTheDocument();
  });

  it("books tickets when authenticated and refreshes seat availability", async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({ isAuthenticated: true });
    getEventById
      .mockResolvedValueOnce({
        id: 7,
        event_code: "EVT-2027-007",
        name: "AI Builders Summit",
        description: "Deep dive into AI systems.",
        venue: "Grand Hall",
        category: "Technology",
        event_date: "2028-06-15T18:00:00Z",
        ticket_price: 99,
        total_seats: 100,
        available_seats: 75,
      })
      .mockResolvedValueOnce({
        id: 7,
        event_code: "EVT-2027-007",
        name: "AI Builders Summit",
        description: "Deep dive into AI systems.",
        venue: "Grand Hall",
        category: "Technology",
        event_date: "2028-06-15T18:00:00Z",
        ticket_price: 99,
        total_seats: 100,
        available_seats: 73,
      });

    createBooking.mockResolvedValue({
      id: 44,
      booking_reference: "EVT-BOOK44",
      event_id: 7,
      event_name: "AI Builders Summit",
      ticket_quantity: 2,
      total_price: 198,
    });

    render(
      <MemoryRouter initialEntries={["/events/7"]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: "AI Builders Summit" });
    await user.click(screen.getByRole("button", { name: /increase ticket quantity/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(createBooking).toHaveBeenCalledWith({
        event_id: 7,
        ticket_quantity: 2,
      });
    });

    expect(
      await screen.findByText(/booking confirmed! \(EVT-BOOK44\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/73 \/ 100 available/i)).toBeInTheDocument();
  });
});
