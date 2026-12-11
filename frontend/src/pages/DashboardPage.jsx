import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Ticket,
  User,
} from "lucide-react";
import { cancelBooking, listMyBookings } from "../api/bookingsApi";
import { extractApiError } from "../api/client";
import BookingCard from "../components/BookingCard";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, isEventPast } from "../utils/formatters";

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [bookings, setBookings] = useState([]);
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
      setError(extractApiError(err, "Unable to load your dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const stats = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === "CONFIRMED");
    const upcomingConfirmed = confirmed.filter(
      (b) => !isEventPast(b.event_date)
    );
    const totalTickets = confirmed.reduce(
      (sum, b) => sum + Number(b.ticket_quantity || 0),
      0
    );
    const totalSpent = confirmed.reduce(
      (sum, b) => sum + Number(b.total_price || 0),
      0
    );
    return {
      totalBookings: bookings.length,
      upcomingCount: upcomingConfirmed.length,
      totalTickets,
      totalSpent,
    };
  }, [bookings]);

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

  const recentBookings = bookings.slice(0, 3);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-orange-700 uppercase">
            Your Eventra Hub
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Welcome back, {user?.full_name || "Guest"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Track upcoming passes, review booking history, and manage your
            tickets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/events"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            <span>Browse Events</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <User aria-hidden="true" className="h-4 w-4" />
            <span>Profile</span>
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-800 transition hover:bg-orange-100"
            >
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              <span>Admin Console</span>
            </Link>
          )}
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

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Upcoming Passes
          </p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-slate-950">
            <Calendar aria-hidden="true" className="h-5 w-5 text-orange-600" />
            <span>{stats.upcomingCount}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Active Tickets
          </p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-slate-950">
            <Ticket aria-hidden="true" className="h-5 w-5 text-orange-600" />
            <span>{stats.totalTickets}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Confirmed Spend
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {formatCurrency(stats.totalSpent)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Total Orders
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {stats.totalBookings}
          </p>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="recent-bookings-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="recent-bookings-heading"
            className="text-xl font-bold tracking-tight text-slate-950"
          >
            Recent Bookings
          </h2>
          <Link
            to="/my-bookings"
            className="text-sm font-semibold text-orange-700 hover:underline"
          >
            View all bookings &rarr;
          </Link>
        </div>

        <div className="mt-5">
          {loading ? (
            <LoadingSpinner label="Loading your bookings..." />
          ) : recentBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-semibold text-slate-800">
                You have no bookings yet.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Explore upcoming concerts, conferences, and workshops to reserve
                your first pass.
              </p>
              <Link
                to="/events"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <span>Explore events</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {recentBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onRequestCancel={setCancelTarget}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmationDialog
        isOpen={Boolean(cancelTarget)}
        title="Cancel booking?"
        description={
          cancelTarget
            ? `Are you sure you want to cancel ${cancelTarget.ticket_quantity} ${
                cancelTarget.ticket_quantity === 1 ? "ticket" : "tickets"
              } for ${cancelTarget.event_name} (${cancelTarget.booking_reference})? Reserved seats will be released immediately.`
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
