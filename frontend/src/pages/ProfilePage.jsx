import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, RefreshCw, ShieldCheck, User } from "lucide-react";
import { extractApiError } from "../api/client";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import { formatEventDateTime } from "../utils/formatters";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const handleRefresh = async () => {
    setRefreshing(true);
    setError("");
    setStatusMessage("");
    try {
      await refreshUser();
      setStatusMessage("Profile synced with server.");
    } catch (err) {
      setError(extractApiError(err, "Unable to refresh profile."));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-orange-400">
              <User aria-hidden="true" className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
                Account Profile
              </h1>
              <p className="text-sm text-slate-600">
                Your verified Eventra identity and access level.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Syncing..." : "Refresh profile"}</span>
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
            />
            <span>{statusMessage}</span>
          </div>
        )}

        <ErrorMessage message={error} className="mt-5" />

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Full Name
            </dt>
            <dd className="mt-1 text-base font-bold text-slate-950">
              {user?.full_name}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Email Address
            </dt>
            <dd className="mt-1 text-base font-medium text-slate-900">
              {user?.email}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Account Role
            </dt>
            <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              {user?.role === "admin" ? (
                <>
                  <ShieldCheck
                    aria-hidden="true"
                    className="h-4 w-4 text-orange-600"
                  />
                  <span>Administrator</span>
                </>
              ) : (
                <span>Standard User</span>
              )}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Member Since
            </dt>
            <dd className="mt-1 text-sm text-slate-700">
              {formatEventDateTime(user?.created_at)}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
          <Link
            to="/dashboard"
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Go to Dashboard
          </Link>
          <Link
            to="/my-bookings"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            View My Bookings
          </Link>
        </div>
      </div>
    </div>
  );
}
