import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-white"
          >
            <Ticket aria-hidden="true" className="h-5 w-5 text-orange-400" />
            <span>Eventra</span>
          </Link>
          <p className="mt-1 text-sm text-slate-400">
            Discover Events. Book Experiences. Make Memories.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-6 text-sm">
          <Link to="/events" className="transition hover:text-white">
            Explore Events
          </Link>
          <Link to="/my-bookings" className="transition hover:text-white">
            My Bookings
          </Link>
          <Link to="/dashboard" className="transition hover:text-white">
            Dashboard
          </Link>
        </nav>

        <p className="text-xs text-slate-500">
          &copy; {new Date().getFullYear()} Eventra. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
