import { useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, LogIn } from "lucide-react";
import { extractApiError } from "../api/client";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const emailId = useId();
  const passwordId = useId();
  const registeredMessage = location.state?.registeredMessage || "";
  const redirectPath = location.state?.from
    ? `${location.state.from.pathname}${location.state.from.search || ""}`
    : null;

  const validate = () => {
    const errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (!password) {
      errors.password = "Please enter your password.";
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");
    clearSessionNotice();

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      const data = await login({ email: email.trim(), password });
      if (redirectPath) {
        navigate(redirectPath, { replace: true });
      } else if (data?.user?.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setServerError(
        extractApiError(err, "Invalid email or password. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
          Sign in to Eventra
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Access your bookings, reserve seats, and manage events.
        </p>

        {registeredMessage && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
            />
            <span>{registeredMessage}</span>
          </div>
        )}

        {sessionNotice && (
          <ErrorMessage message={sessionNotice} className="mt-5" />
        )}

        <ErrorMessage message={serverError} className="mt-5" />

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div>
            <label
              htmlFor={emailId}
              className="block text-sm font-semibold text-slate-800"
            >
              Email address
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: "" }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? `${emailId}-err` : undefined}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900"
            />
            {fieldErrors.email && (
              <p
                id={`${emailId}-err`}
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor={passwordId}
                className="block text-sm font-semibold text-slate-800"
              >
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                {showPassword ? (
                  <>
                    <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                    Show
                  </>
                )}
              </button>
            </div>
            <input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? `${passwordId}-err` : undefined
              }
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900"
            />
            {fieldErrors.password && (
              <p
                id={`${passwordId}-err`}
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:opacity-50"
          >
            <LogIn aria-hidden="true" className="h-4 w-4" />
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to Eventra?{" "}
          <Link
            to="/register"
            className="font-semibold text-orange-700 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}
