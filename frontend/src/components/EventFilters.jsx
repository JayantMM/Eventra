const DEFAULT_CATEGORIES = [
  "Technology",
  "Music",
  "Business",
  "Arts",
  "Sports",
  "Workshop",
];

export default function EventFilters({
  filters,
  onFilterChange,
  onReset,
  categories = DEFAULT_CATEGORIES,
}) {
  const handleInputChange = (field) => (event) => {
    onFilterChange({ [field]: event.target.value });
  };

  return (
    <section
      aria-label="Event filters"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label
            htmlFor="filter-category"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            Category
          </label>
          <select
            id="filter-category"
            name="category"
            value={filters.category}
            onChange={handleInputChange("category")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-start-date"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            From Date
          </label>
          <input
            id="filter-start-date"
            name="start_date"
            type="date"
            value={filters.start_date}
            onChange={handleInputChange("start_date")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="filter-end-date"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            To Date
          </label>
          <input
            id="filter-end-date"
            name="end_date"
            type="date"
            value={filters.end_date}
            onChange={handleInputChange("end_date")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="filter-min-price"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            Min Price ($)
          </label>
          <input
            id="filter-min-price"
            name="min_price"
            type="number"
            min="0"
            step="1"
            placeholder="0"
            value={filters.min_price}
            onChange={handleInputChange("min_price")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="filter-max-price"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            Max Price ($)
          </label>
          <input
            id="filter-max-price"
            name="max_price"
            type="number"
            min="0"
            step="1"
            placeholder="500"
            value={filters.max_price}
            onChange={handleInputChange("max_price")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="filter-sort"
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            Sort By
          </label>
          <select
            id="filter-sort"
            name="sort"
            value={`${filters.sort_by}:${filters.sort_order}`}
            onChange={(e) => {
              const [sort_by, sort_order] = e.target.value.split(":");
              onFilterChange({ sort_by, sort_order });
            }}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="event_date:asc">Date: Soonest First</option>
            <option value="event_date:desc">Date: Latest First</option>
            <option value="ticket_price:asc">Price: Low to High</option>
            <option value="ticket_price:desc">Price: High to Low</option>
            <option value="name:asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Reset filters
        </button>
      </div>
    </section>
  );
}
