import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { extractApiError } from "../api/client";
import { listEvents } from "../api/eventsApi";
import ErrorMessage from "../components/ErrorMessage";
import EventCard from "../components/EventCard";
import EventFilters from "../components/EventFilters";
import LoadingSpinner from "../components/LoadingSpinner";
import SearchBar from "../components/SearchBar";

const INITIAL_FILTERS = {
  search: "",
  category: "",
  start_date: "",
  end_date: "",
  min_price: "",
  max_price: "",
  sort_by: "event_date",
  sort_order: "asc",
  page: 1,
  page_size: 9,
};

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    search: searchParams.get("search") || "",
    category: searchParams.get("category") || "",
  }));
  const [searchDraft, setSearchDraft] = useState(
    () => searchParams.get("search") || ""
  );
  const [data, setData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 9,
    total_pages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const queryParams = {
        search: filters.search,
        category: filters.category,
        start_date: filters.start_date
          ? `${filters.start_date}T00:00:00Z`
          : undefined,
        end_date: filters.end_date
          ? `${filters.end_date}T23:59:59Z`
          : undefined,
        min_price: filters.min_price,
        max_price: filters.max_price,
        sort_by: filters.sort_by,
        sort_order: filters.sort_order,
        page: filters.page,
        page_size: filters.page_size,
      };
      const result = await listEvents(queryParams);
      setData(result);
    } catch (err) {
      setError(extractApiError(err, "Unable to fetch events."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const updateFilters = (patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1,
    }));
  };

  const handleSearchSubmit = (query) => {
    const trimmed = query.trim();
    updateFilters({ search: trimmed });
    const nextParams = new URLSearchParams(searchParams);
    if (trimmed) {
      nextParams.set("search", trimmed);
    } else {
      nextParams.delete("search");
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleReset = () => {
    setSearchDraft("");
    setFilters(INITIAL_FILTERS);
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Discover Upcoming Events
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Search by event name or venue, filter by category, date, or price, and
          book your seats directly.
        </p>
      </div>

      <div className="space-y-4">
        <SearchBar
          value={searchDraft}
          onChange={setSearchDraft}
          onSubmit={handleSearchSubmit}
          onClear={() => handleSearchSubmit("")}
        />

        <EventFilters
          filters={filters}
          onFilterChange={(patch) => {
            updateFilters(patch);
            if (patch.category !== undefined) {
              const nextParams = new URLSearchParams(searchParams);
              if (patch.category) {
                nextParams.set("category", patch.category);
              } else {
                nextParams.delete("category");
              }
              setSearchParams(nextParams, { replace: true });
            }
          }}
          onReset={handleReset}
        />
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingSpinner label="Searching events..." />
        ) : error ? (
          <ErrorMessage message={error} onRetry={loadEvents} />
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <h2 className="text-lg font-bold text-slate-900">
              No matching events found
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting your search keywords, date range, or price filters.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm font-medium text-slate-600">
              Showing{" "}
              <strong className="text-slate-900">{data.items.length}</strong> of{" "}
              <strong className="text-slate-900">{data.total}</strong> upcoming{" "}
              {data.total === 1 ? "event" : "events"}
            </p>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>

            {data.total_pages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-10 flex items-center justify-center gap-3"
              >
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => updateFilters({ page: data.page - 1 })}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm font-medium text-slate-600">
                  Page {data.page} of {data.total_pages}
                </span>
                <button
                  type="button"
                  disabled={data.page >= data.total_pages}
                  onClick={() => updateFilters({ page: data.page + 1 })}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
