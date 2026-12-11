import { Link } from "react-router-dom";
import { Calendar, MapPin, Ticket, XCircle } from "lucide-react";
import {
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from "../utils/formatters";

export default function BookingCard({ booking, onRequestCancel }) {
  const isConfirmed = booking.status === "CONFIRMED";
  const eventStarted = isEventPast(booking.event_date);
  const canCancel = isConfirmed && !eventStarted;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold tracking-wider text-slate-600">
            REF: {booking.booking_reference}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
              isConfirmed
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {booking.status}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-950">
          {booking.event_name}
        </h2>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar aria-hidden="true" className="h-4 w-4 text-orange-600" />
            <dt className="visually-hidden">Event date</dt>
            <dd>{formatEventDateTime(booking.event_date)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin aria-hidden="true" className="h-4 w-4 text-orange-600" />
            <dt className="visually-hidden">Venue</dt>
            <dd>{booking.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Ticket aria-hidden="true" className="h-4 w-4 text-orange-600" />
            <dt className="visually-hidden">Tickets and total</dt>
            <dd>
              {booking.ticket_quantity}{" "}
              {booking.ticket_quantity === 1 ? "ticket" : "tickets"} &middot;{" "}
              <strong className="font-bold text-slate-950">
                {formatCurrency(booking.total_price)}
              </strong>
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <Link
          to={`/bookings/${booking.id}`}
          className="text-sm font-semibold text-slate-900 underline-offset-4 hover:text-orange-600 hover:underline"
        >
          View booking details
        </Link>

        {canCancel && onRequestCancel && (
          <button
            type="button"
            onClick={() => onRequestCancel(booking)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <XCircle aria-hidden="true" className="h-4 w-4" />
            <span>Cancel booking</span>
          </button>
        )}
      </div>
    </article>
  );
}
