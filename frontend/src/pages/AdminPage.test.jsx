import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import AdminPage from "./AdminPage";

vi.mock("../api/eventsApi", () => ({
  listEvents: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));

import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "../api/eventsApi";

const EXISTING_EVENT = {
  id: 1,
  event_code: "EVT-2027-001",
  name: "Global Tech Summit",
  description: "Engineering and AI conference.",
  venue: "Grand Convention Center",
  category: "Technology",
  event_date: "2028-06-20T14:30:00Z",
  ticket_price: 99,
  total_seats: 200,
  available_seats: 180,
};

describe("AdminPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads existing events and creates a new event", async () => {
    const user = userEvent.setup();
    listEvents
      .mockResolvedValueOnce({ items: [EXISTING_EVENT], total: 1 })
      .mockResolvedValueOnce({
        items: [
          EXISTING_EVENT,
          {
            id: 2,
            event_code: "EVT-2028-002",
            name: "Jazz Gala",
            description: "Live jazz evening.",
            venue: "Symphony Hall",
            category: "Music",
            event_date: "2028-09-15T19:00:00Z",
            ticket_price: 65,
            total_seats: 150,
            available_seats: 150,
          },
        ],
        total: 2,
      });

    createEvent.mockResolvedValue({
      id: 2,
      event_code: "EVT-2028-002",
      name: "Jazz Gala",
    });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Global Tech Summit")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "evt-2028-002");
    await user.type(screen.getByLabelText(/event name/i), "Jazz Gala");
    await user.selectOptions(screen.getByLabelText(/category/i), "Music");
    await user.type(screen.getByLabelText(/venue/i), "Symphony Hall");
    await user.type(screen.getByLabelText(/event date/i), "2028-09-15T19:00");
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), "65");
    await user.clear(screen.getByLabelText(/total seats/i));
    await user.type(screen.getByLabelText(/total seats/i), "150");
    await user.type(screen.getByLabelText(/description/i), "Live jazz evening.");

    await user.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event_code: "EVT-2028-002",
          name: "Jazz Gala",
          category: "Music",
          venue: "Symphony Hall",
          ticket_price: 65,
          total_seats: 150,
          description: "Live jazz evening.",
        })
      );
    });

    expect(await screen.findByText(/created successfully/i)).toBeInTheDocument();
  });

  it("edits and deletes an existing event", async () => {
    const user = userEvent.setup();
    listEvents
      .mockResolvedValueOnce({ items: [EXISTING_EVENT], total: 1 })
      .mockResolvedValueOnce({
        items: [{ ...EXISTING_EVENT, name: "Global Tech Summit 2.0" }],
        total: 1,
      })
      .mockResolvedValueOnce({ items: [], total: 0 });

    updateEvent.mockResolvedValue({
      ...EXISTING_EVENT,
      name: "Global Tech Summit 2.0",
    });
    deleteEvent.mockResolvedValue({ message: "Event deleted successfully" });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    await screen.findByText("Global Tech Summit");

    await user.click(
      screen.getByRole("button", { name: /edit global tech summit/i })
    );

    const nameInput = screen.getByLabelText(/event name/i);
    expect(nameInput).toHaveValue("Global Tech Summit");
    await user.clear(nameInput);
    await user.type(nameInput, "Global Tech Summit 2.0");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(updateEvent).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ name: "Global Tech Summit 2.0" })
      );
    });

    await user.click(
      screen.getByRole("button", { name: /delete global tech summit 2.0/i })
    );
    await user.click(screen.getByRole("button", { name: /yes, delete event/i }));

    await waitFor(() => {
      expect(deleteEvent).toHaveBeenCalledWith(1);
    });
    expect(await screen.findByText(/deleted successfully/i)).toBeInTheDocument();
  });
});
