import { Link } from "react-router-dom";
import { ArrowRight, Calendar, MapPin, Users } from "lucide-react";
import {
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from "../utils/formatters";

export default function EventCard({ event }) {
  const soldOut = event.available_seats <= 0;
  const started = isEventPast(event.event_date);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-lg">
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 ring-1 ring-orange-200/70">
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500">
            {event.event_code}
          </span>
        </div>

        <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-950 transition group-hover:text-orange-700">
          {event.name}
        </h2>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {event.description || "Join us for an unforgettable live experience."}
        </p>

        <dl className="mt-5 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-600" />
            <dt className="visually-hidden">Date and time</dt>
            <dd>{formatEventDateTime(event.event_date)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-600" />
            <dt className="visually-hidden">Venue</dt>
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-600" />
            <dt className="visually-hidden">Seat availability</dt>
            <dd>
              {soldOut ? (
                <span className="font-semibold text-rose-700">Sold out</span>
              ) : (
                <span>
                  <strong className="font-semibold text-slate-900">
                    {event.available_seats}
                  </strong>{" "}
                  of {event.total_seats} seats left
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-4">
        <div>
          <span className="block text-xs font-medium text-slate-500">
            Ticket price
          </span>
          <span className="text-lg font-extrabold text-slate-950">
            {formatCurrency(event.ticket_price)}
          </span>
        </div>

        <Link
          to={`/events/${event.id}`}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            soldOut || started
              ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              : "bg-slate-900 text-white hover:bg-orange-600"
          }`}
        >
          <span>{soldOut || started ? "View details" : "Book tickets"}</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
