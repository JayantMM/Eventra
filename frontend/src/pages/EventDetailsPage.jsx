import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Tag,
  Users,
} from "lucide-react";
import { createBooking } from "../api/bookingsApi";
import { extractApiError } from "../api/client";
import { getEventById } from "../api/eventsApi";
import BookingForm from "../components/BookingForm";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatEventDateTime } from "../utils/formatters";

export default function EventDetailsPage() {
  const { id, eventId: paramEventId } = useParams();
  const eventId = paramEventId ?? id;
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getEventById(eventId);
      setEvent(data);
    } catch (err) {
      setLoadError(extractApiError(err, "Unable to load event details."));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleBookTickets = async (ticketQuantity) => {
    setBookingSubmitting(true);
    setBookingError("");
    try {
      const booking = await createBooking({
        event_id: Number(eventId),
        ticket_quantity: ticketQuantity,
      });
      setConfirmedBooking(booking);
      // Refresh seat availability immediately from backend
      const refreshed = await getEventById(eventId);
      setEvent(refreshed);
    } catch (err) {
      setBookingError(
        extractApiError(err, "Unable to complete your booking.")
      );
      try {
        const refreshed = await getEventById(eventId);
        setEvent(refreshed);
      } catch {
        // Keep current view if refresh fails
      }
    } finally {
      setBookingSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingSpinner label="Loading event details..." />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Link
          to="/events"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-orange-600"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to events
        </Link>
        <ErrorMessage
          message={loadError || "Event not found."}
          onRetry={loadEvent}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-orange-600"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        <span>Back to all events</span>
      </Link>

      {confirmedBooking && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600"
              />
              <div>
                <h2 className="text-lg font-bold">
                  Booking Confirmed! ({confirmedBooking.booking_reference})
                </h2>
                <p className="mt-1 text-sm text-emerald-800">
                  Reserved {confirmedBooking.ticket_quantity}{" "}
                  {confirmedBooking.ticket_quantity === 1 ? "ticket" : "tickets"}{" "}
                  for <strong>{confirmedBooking.event_name}</strong> &middot; Total{" "}
                  <strong>{formatCurrency(confirmedBooking.total_price)}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/bookings/${confirmedBooking.id}`}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                View confirmation
              </Link>
              <Link
                to="/my-bookings"
                className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100"
              >
                Go to My Bookings
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3.5 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
                <Tag aria-hidden="true" className="h-3.5 w-3.5" />
                {event.category}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-500">
                Code: {event.event_code}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              {event.name}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600">
              {event.description || "Experience this live Eventra event in person."}
            </p>

            <dl className="mt-8 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Calendar
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 text-orange-600"
                />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Date &amp; Time
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatEventDateTime(event.event_date)}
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
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.venue}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 text-orange-600"
                />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Seat Availability
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.available_seats} / {event.total_seats} available
                  </dd>
                </div>
              </div>

              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Ticket Price
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-slate-950">
                  {formatCurrency(event.ticket_price)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-5">
          {isAuthenticated ? (
            <BookingForm
              event={event}
              onSubmit={handleBookTickets}
              isSubmitting={bookingSubmitting}
              serverError={bookingError}
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-950">
                Sign in to Book Tickets
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Create an account or sign in to reserve seats for{" "}
                <strong>{event.name}</strong> and manage your digital passes.
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
                >
                  Sign in to continue
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Create an account
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
