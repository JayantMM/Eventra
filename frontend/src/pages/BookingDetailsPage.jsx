import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Ticket,
  XCircle,
} from "lucide-react";
import { cancelBooking, getBookingById } from "../api/bookingsApi";
import { extractApiError } from "../api/client";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import {
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from "../utils/formatters";

export default function BookingDetailsPage() {
  const { id, bookingId: paramBookingId } = useParams();
  const bookingId = paramBookingId ?? id;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getBookingById(bookingId);
      setBooking(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to load booking details."));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleConfirmCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    setActionError("");
    try {
      const updated = await cancelBooking(booking.id);
      setBooking(updated);
      setNotice(
        `Booking ${updated.booking_reference} has been cancelled and seats were restored.`
      );
      setDialogOpen(false);
    } catch (err) {
      setActionError(extractApiError(err, "Unable to cancel this booking."));
      setDialogOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <LoadingSpinner label="Loading booking confirmation..." />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Link
          to="/my-bookings"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-orange-600"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>Back to My Bookings</span>
        </Link>
        <ErrorMessage
          message={error || "Booking not found."}
          onRetry={loadBooking}
        />
      </div>
    );
  }

  const isConfirmed = booking.status === "CONFIRMED";
  const canCancel = isConfirmed && !isEventPast(booking.event_date);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/my-bookings"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-orange-600"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        <span>Back to My Bookings</span>
      </Link>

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

      <ErrorMessage message={actionError} className="mt-6" />

      <article className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <p className="font-mono text-xs font-bold tracking-wider text-slate-500 uppercase">
              Booking Reference: {booking.booking_reference}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              {booking.event_name}
            </h1>
          </div>

          <span
            className={`inline-flex items-center rounded-full px-3.5 py-1 text-xs font-bold ${
              isConfirmed
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {booking.status}
          </span>
        </div>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <Calendar
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 text-orange-600"
            />
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Event Date &amp; Time
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatEventDateTime(booking.event_date)}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 text-orange-600"
            />
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Venue
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {booking.venue}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Ticket
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 text-orange-600"
            />
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Ticket Breakdown
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {booking.ticket_quantity}{" "}
                {booking.ticket_quantity === 1 ? "ticket" : "tickets"} &times;{" "}
                {formatCurrency(booking.unit_price)}
              </dd>
            </div>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Total Paid
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-slate-950">
              {formatCurrency(booking.total_price)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Booked At
            </dt>
            <dd className="mt-1 text-sm text-slate-700">
              {formatEventDateTime(booking.booked_at)}
            </dd>
          </div>

          {booking.cancelled_at && (
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Cancelled At
              </dt>
              <dd className="mt-1 text-sm text-slate-700">
                {formatEventDateTime(booking.cancelled_at)}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
          <Link
            to={`/events/${booking.event_id}`}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            View event page
          </Link>

          {canCancel && (
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <XCircle aria-hidden="true" className="h-4 w-4" />
              <span>Cancel booking</span>
            </button>
          )}
        </div>
      </article>

      <ConfirmationDialog
        isOpen={dialogOpen}
        title="Cancel booking?"
        description={`Cancel ${booking.ticket_quantity} ${
          booking.ticket_quantity === 1 ? "ticket" : "tickets"
        } for ${booking.event_name} (${booking.booking_reference})?`}
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        isLoading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => !cancelling && setDialogOpen(false)}
      />
    </div>
  );
}
