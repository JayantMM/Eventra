import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { cancelBooking, listMyBookings } from "../api/bookingsApi";
import { extractApiError } from "../api/client";
import BookingCard from "../components/BookingCard";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";

const STATUS_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listMyBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load your bookings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === "ALL") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError("");
    try {
      const updated = await cancelBooking(cancelTarget.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setNotice(
        `Booking ${updated.booking_reference} for ${updated.event_name} has been cancelled.`
      );
      setCancelTarget(null);
    } catch (err) {
      setError(extractApiError(err, "Unable to cancel this booking."));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Review your ticket confirmations, references, and cancellation
            options.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter bookings by status"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        >
          {STATUS_FILTERS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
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

      <ErrorMessage message={error} onRetry={loadBookings} className="mt-6" />

      <div className="mt-8">
        {loading ? (
          <LoadingSpinner label="Loading your booking history..." />
        ) : filteredBookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <h2 className="text-lg font-bold text-slate-900">
              {bookings.length === 0
                ? "No bookings yet"
                : `No ${statusFilter.toLowerCase()} bookings`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {bookings.length === 0
                ? "Find an upcoming event and book your tickets in seconds."
                : "Try switching the status filter to view your other bookings."}
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              <span>Browse Events</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onRequestCancel={setCancelTarget}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmationDialog
        isOpen={Boolean(cancelTarget)}
        title="Cancel booking?"
        description={
          cancelTarget
            ? `Are you sure you want to cancel ${cancelTarget.ticket_quantity} ${
                cancelTarget.ticket_quantity === 1 ? "ticket" : "tickets"
              } for ${cancelTarget.event_name} (${cancelTarget.booking_reference})? Seats will be restored to the event.`
            : ""
        }
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        isLoading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => !cancelling && setCancelTarget(null)}
      />
    </div>
  );
}
