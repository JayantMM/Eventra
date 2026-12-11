import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Pencil, PlusCircle, Trash2 } from "lucide-react";
import { extractApiError } from "../api/client";
import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "../api/eventsApi";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import {
  formatCurrency,
  formatEventDateTime,
  toDateTimeLocalValue,
} from "../utils/formatters";

const CATEGORIES = [
  "Technology",
  "Music",
  "Business",
  "Arts",
  "Sports",
  "Workshop",
];

const EMPTY_FORM = {
  event_code: "",
  name: "",
  category: "Technology",
  venue: "",
  event_date: "",
  ticket_price: "0",
  total_seats: "100",
  available_seats: "",
  description: "",
};

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const formHeadingId = useId();
  const tableHeadingId = useId();
  const codeId = useId();
  const nameId = useId();
  const categoryId = useId();
  const venueId = useId();
  const dateId = useId();
  const priceId = useId();
  const totalSeatsId = useId();
  const availSeatsId = useId();
  const descId = useId();

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = await listEvents({
        include_past: true,
        page: 1,
        page_size: 100,
        sort_by: "event_date",
        sort_order: "asc",
      });
      setEvents(Array.isArray(result?.items) ? result.items : []);
    } catch (err) {
      setLoadError(extractApiError(err, "Unable to load events."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const validate = () => {
    const errors = {};
    if (form.event_code.trim().length < 2) {
      errors.event_code = "Event code must be at least 2 characters.";
    }
    if (form.name.trim().length < 2) {
      errors.name = "Event name must be at least 2 characters.";
    }
    if (!form.category.trim()) {
      errors.category = "Please select a category.";
    }
    if (form.venue.trim().length < 2) {
      errors.venue = "Venue must be at least 2 characters.";
    }
    if (!form.event_date) {
      errors.event_date = "Please choose an event date and time.";
    } else {
      const parsedDate = new Date(form.event_date);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
        errors.event_date = "Event date must be in the future.";
      }
    }
    const price = Number(form.ticket_price);
    if (form.ticket_price === "" || Number.isNaN(price) || price < 0) {
      errors.ticket_price = "Ticket price must be 0 or greater.";
    }
    const totalSeats = Number(form.total_seats);
    if (
      form.total_seats === "" ||
      !Number.isInteger(totalSeats) ||
      totalSeats < 1
    ) {
      errors.total_seats = "Total seats must be at least 1.";
    }
    if (form.available_seats !== "") {
      const avail = Number(form.available_seats);
      if (!Number.isInteger(avail) || avail < 0 || avail > totalSeats) {
        errors.available_seats =
          "Available seats must be between 0 and total seats.";
      }
    }
    return errors;
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFieldErrors({});
    setFormError("");
  };

  const handleEditClick = (event) => {
    setEditingId(event.id);
    setForm({
      event_code: event.event_code || "",
      name: event.name || "",
      category: event.category || "Technology",
      venue: event.venue || "",
      event_date: toDateTimeLocalValue(event.event_date),
      ticket_price: String(event.ticket_price ?? 0),
      total_seats: String(event.total_seats ?? 1),
      available_seats: String(event.available_seats ?? ""),
      description: event.description || "",
    });
    setFieldErrors({});
    setFormError("");
    setNotice("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setNotice("");

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const payload = {
      event_code: form.event_code.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category.trim(),
      venue: form.venue.trim(),
      event_date: new Date(form.event_date).toISOString(),
      ticket_price: Number(form.ticket_price),
      total_seats: Number(form.total_seats),
      description: form.description.trim(),
    };

    if (form.available_seats !== "") {
      payload.available_seats = Number(form.available_seats);
    }

    setSubmitting(true);
    try {
      if (editingId !== null) {
        const updated = await updateEvent(editingId, payload);
        setNotice(`Event "${updated.name}" updated successfully.`);
      } else {
        const created = await createEvent(payload);
        setNotice(`Event "${created.name}" created successfully.`);
      }
      resetForm();
      await loadEvents();
    } catch (err) {
      setFormError(
        extractApiError(
          err,
          editingId !== null
            ? "Unable to update event."
            : "Unable to create event."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setLoadError("");
    try {
      await deleteEvent(deleteTarget.id);
      if (editingId === deleteTarget.id) {
        resetForm();
      }
      setNotice(`Event "${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      setLoadError(extractApiError(err, "Unable to delete event."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-bold tracking-wider text-orange-700 uppercase">
          Administrator Console
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Event Administration
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Create new ticketed events, adjust capacities or pricing, and manage
          the live Eventra catalog.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
          />
          <span>{notice}</span>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5" aria-labelledby={formHeadingId}>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2
                id={formHeadingId}
                className="text-xl font-bold text-slate-950"
              >
                {editingId !== null ? "Edit Event" : "Create New Event"}
              </h2>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-950 hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <ErrorMessage message={formError} className="mt-4" />

            <form
              onSubmit={handleSubmit}
              aria-labelledby={formHeadingId}
              noValidate
              className="mt-5 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={codeId}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Event Code
                  </label>
                  <input
                    id={codeId}
                    name="event_code"
                    type="text"
                    required
                    spellCheck={false}
                    value={form.event_code}
                    onChange={handleChange("event_code")}
                    aria-invalid={Boolean(fieldErrors.event_code)}
                    aria-describedby={
                      fieldErrors.event_code ? `${codeId}-err` : undefined
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.event_code && (
                    <p
                      id={`${codeId}-err`}
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.event_code}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={categoryId}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Category
                  </label>
                  <select
                    id={categoryId}
                    name="category"
                    required
                    value={form.category}
                    onChange={handleChange("category")}
                    aria-invalid={Boolean(fieldErrors.category)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor={nameId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  Event Name
                </label>
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleChange("name")}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? `${nameId}-err` : undefined
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                {fieldErrors.name && (
                  <p
                    id={`${nameId}-err`}
                    role="alert"
                    className="mt-1 text-xs font-medium text-rose-600"
                  >
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={venueId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  Venue
                </label>
                <input
                  id={venueId}
                  name="venue"
                  type="text"
                  required
                  value={form.venue}
                  onChange={handleChange("venue")}
                  aria-invalid={Boolean(fieldErrors.venue)}
                  aria-describedby={
                    fieldErrors.venue ? `${venueId}-err` : undefined
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                {fieldErrors.venue && (
                  <p
                    id={`${venueId}-err`}
                    role="alert"
                    className="mt-1 text-xs font-medium text-rose-600"
                  >
                    {fieldErrors.venue}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={dateId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  Event Date &amp; Time
                </label>
                <input
                  id={dateId}
                  name="event_date"
                  type="datetime-local"
                  required
                  value={form.event_date}
                  onChange={handleChange("event_date")}
                  aria-invalid={Boolean(fieldErrors.event_date)}
                  aria-describedby={
                    fieldErrors.event_date ? `${dateId}-err` : undefined
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                {fieldErrors.event_date && (
                  <p
                    id={`${dateId}-err`}
                    role="alert"
                    className="mt-1 text-xs font-medium text-rose-600"
                  >
                    {fieldErrors.event_date}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor={priceId}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Ticket Price ($)
                  </label>
                  <input
                    id={priceId}
                    name="ticket_price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.ticket_price}
                    onChange={handleChange("ticket_price")}
                    aria-invalid={Boolean(fieldErrors.ticket_price)}
                    aria-describedby={
                      fieldErrors.ticket_price ? `${priceId}-err` : undefined
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.ticket_price && (
                    <p
                      id={`${priceId}-err`}
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.ticket_price}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={totalSeatsId}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Total Seats
                  </label>
                  <input
                    id={totalSeatsId}
                    name="total_seats"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.total_seats}
                    onChange={handleChange("total_seats")}
                    aria-invalid={Boolean(fieldErrors.total_seats)}
                    aria-describedby={
                      fieldErrors.total_seats
                        ? `${totalSeatsId}-err`
                        : undefined
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.total_seats && (
                    <p
                      id={`${totalSeatsId}-err`}
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.total_seats}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={availSeatsId}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Available Seats
                  </label>
                  <input
                    id={availSeatsId}
                    name="available_seats"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Auto"
                    value={form.available_seats}
                    onChange={handleChange("available_seats")}
                    aria-invalid={Boolean(fieldErrors.available_seats)}
                    aria-describedby={
                      fieldErrors.available_seats
                        ? `${availSeatsId}-err`
                        : undefined
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.available_seats && (
                    <p
                      id={`${availSeatsId}-err`}
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.available_seats}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor={descId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  Description
                </label>
                <textarea
                  id={descId}
                  name="description"
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={handleChange("description")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                <PlusCircle aria-hidden="true" className="h-4 w-4" />
                <span>
                  {submitting
                    ? editingId !== null
                      ? "Saving changes..."
                      : "Creating event..."
                    : editingId !== null
                    ? "Save changes"
                    : "Create event"}
                </span>
              </button>
            </form>
          </div>
        </section>

        <section className="lg:col-span-7" aria-labelledby={tableHeadingId}>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2
                id={tableHeadingId}
                className="text-xl font-bold text-slate-950"
              >
                Manage Events ({events.length})
              </h2>
            </div>

            <ErrorMessage
              message={loadError}
              onRetry={loadEvents}
              className="mt-4"
            />

            <div className="mt-5">
              {loading ? (
                <LoadingSpinner label="Loading event catalog..." />
              ) : events.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600">
                  No events in the catalog yet. Use the form to publish your
                  first event.
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={tableHeadingId}
                  className="overflow-x-auto rounded-2xl border border-slate-200"
                >
                  <table className="min-w-full border-collapse text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold tracking-wide text-slate-600 uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Event
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Schedule &amp; Venue
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Seats
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Price
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {events.map((event) => (
                        <tr key={event.id} className="hover:bg-slate-50/80">
                          <th
                            scope="row"
                            className="px-4 py-3.5 font-semibold text-slate-950"
                          >
                            <Link
                              to={`/events/${event.id}`}
                              className="hover:text-orange-700 hover:underline"
                            >
                              {event.name}
                            </Link>
                            <div className="mt-0.5 font-mono text-xs font-normal text-slate-500">
                              {event.event_code} &middot; {event.category}
                            </div>
                          </th>
                          <td className="px-4 py-3.5 text-slate-600">
                            <div>{formatEventDateTime(event.event_date)}</div>
                            <div className="text-xs text-slate-500">
                              {event.venue}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-800">
                            {event.available_seats} / {event.total_seats}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">
                            {formatCurrency(event.ticket_price)}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={`Edit ${event.name}`}
                                onClick={() => handleEditClick(event)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                <Pencil
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${event.name}`}
                                onClick={() => setDeleteTarget(event)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                              >
                                <Trash2
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete event?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.event_code})? This action also removes associated bookings.`
            : ""
        }
        confirmLabel="Yes, delete event"
        cancelLabel="Keep event"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
