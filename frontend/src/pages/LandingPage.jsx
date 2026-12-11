import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarCheck2, ShieldCheck, Sparkles, Ticket } from "lucide-react";
import { extractApiError } from "../api/client";
import { listEvents } from "../api/eventsApi";
import ErrorMessage from "../components/ErrorMessage";
import EventCard from "../components/EventCard";
import LoadingSpinner from "../components/LoadingSpinner";
import SearchBar from "../components/SearchBar";

const CATEGORIES = [
  { name: "Technology", subtitle: "Conferences & AI summits" },
  { name: "Music", subtitle: "Concerts & live festivals" },
  { name: "Business", subtitle: "Leadership & networking" },
  { name: "Arts", subtitle: "Exhibitions & theater" },
  { name: "Sports", subtitle: "Tournaments & matches" },
  { name: "Workshop", subtitle: "Hands-on masterclasses" },
];

export default function LandingPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const loadUpcoming = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listEvents({
        page: 1,
        page_size: 6,
        sort_by: "event_date",
        sort_order: "asc",
      });
      setEvents(data.items || []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load upcoming events."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpcoming();
  }, []);

  const handleHeroSearch = (query) => {
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/events?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/events");
    }
  };

  const featuredEvent = events[0] || null;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(234,88,12,0.28),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(99,102,241,0.22),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-orange-300 uppercase">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                Live Tickets &amp; Experiences
              </p>
              <h1 className="mt-5 font-serif text-4xl leading-tight font-normal tracking-tight text-white sm:text-6xl">
                Discover Events.{" "}
                <span className="italic text-orange-400">Book Experiences.</span>{" "}
                Make Memories.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Explore curated concerts, technology summits, and live workshops.
                Reserve verified seats in seconds with transparent pricing and
                instant booking confirmations.
              </p>

              <div className="mt-8 max-w-xl rounded-2xl bg-white/95 p-2 shadow-2xl">
                <SearchBar
                  value={searchTerm}
                  onChange={setSearchTerm}
                  onSubmit={handleHeroSearch}
                  onClear={() => setSearchTerm("")}
                  placeholder="Search concerts, conferences, or venues..."
                />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-orange-500"
                >
                  <span>Browse all events</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                >
                  Create free account
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="text-xs font-bold tracking-wider text-orange-300 uppercase">
                    Featured Spotlight
                  </span>
                  <Ticket aria-hidden="true" className="h-5 w-5 text-orange-400" />
                </div>

                {featuredEvent ? (
                  <div className="mt-5">
                    <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
                      {featuredEvent.category}
                    </span>
                    <h2 className="mt-3 text-2xl font-bold text-white">
                      {featuredEvent.name}
                    </h2>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-300">
                      {featuredEvent.description ||
                        "Reserve your seat before capacity fills."}
                    </p>
                    <div className="mt-5 flex items-center justify-between text-sm text-slate-300">
                      <span>{featuredEvent.venue}</span>
                      <span className="font-bold text-orange-300">
                        {featuredEvent.available_seats} seats left
                      </span>
                    </div>
                    <Link
                      to={`/events/${featuredEvent.id}`}
                      className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-orange-400"
                    >
                      <span>Reserve tickets</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3 text-sm text-slate-300">
                    <p>
                      No upcoming spotlight event is published yet. Browse the
                      catalog or sign in as an administrator to publish your
                      first event.
                    </p>
                    <Link
                      to="/events"
                      className="inline-flex items-center gap-2 font-semibold text-orange-300 hover:underline"
                    >
                      Explore events catalog
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <CalendarCheck2
              aria-hidden="true"
              className="mt-0.5 h-6 w-6 shrink-0 text-orange-600"
            />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Real-Time Seat Inventory
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Transactional seat locks prevent overselling and keep availability
                accurate.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Ticket
              aria-hidden="true"
              className="mt-0.5 h-6 w-6 shrink-0 text-orange-600"
            />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Instant Booking Reference
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Receive a unique digital pass and locked-in ticket price on every
                order.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 h-6 w-6 shrink-0 text-orange-600"
            />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Flexible Pre-Event Cancellation
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Cancel eligible bookings directly from your dashboard before doors
                open.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Category Browsing */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Browse by Category
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Jump straight into the experiences you love.
            </p>
          </div>
          <Link
            to="/events"
            className="text-sm font-semibold text-orange-700 hover:underline"
          >
            View full schedule &rarr;
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((category) => (
            <Link
              key={category.name}
              to={`/events?category=${encodeURIComponent(category.name)}`}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
            >
              <p className="text-base font-bold text-slate-950">
                {category.name}
              </p>
              <p className="mt-1 text-xs text-slate-500">{category.subtitle}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Upcoming Events
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live listings directly from the Eventra catalog.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-orange-600"
          >
            <span>See all upcoming events</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6">
          {loading ? (
            <LoadingSpinner label="Loading upcoming events..." />
          ) : error ? (
            <ErrorMessage message={error} onRetry={loadUpcoming} />
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-base font-semibold text-slate-800">
                No upcoming events available yet.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Check back soon or log in as an administrator to create events.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
