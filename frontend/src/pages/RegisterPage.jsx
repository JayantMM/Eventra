import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { extractApiError } from "../api/client";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const confirmId = useId();
  const pwdHintId = useId();

  const validate = () => {
    const errors = {};
    const trimmedName = form.full_name.trim();
    if (trimmedName.length < 2) {
      errors.full_name = "Full name must be at least 2 characters.";
    } else if (trimmedName.length > 120) {
      errors.full_name = "Full name must be 120 characters or fewer.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
    } else if (form.password.length > 72) {
      errors.password = "Password must be 72 characters or fewer.";
    }
    if (form.confirm_password !== form.password) {
      errors.confirm_password = "Passwords do not match.";
    }
    return errors;
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: "" }));
    }
    if (field === "password" && fieldErrors.confirm_password && value === form.confirm_password) {
      setFieldErrors((prev) => ({ ...prev, confirm_password: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirm_password: form.confirm_password,
      });
      navigate("/login", {
        state: {
          registeredMessage:
            "Account created successfully! Please sign in with your credentials.",
        },
      });
    } catch (err) {
      setServerError(extractApiError(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
          Create your Eventra account
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Join Eventra to book tickets and manage your event passes.
        </p>

        <ErrorMessage message={serverError} className="mt-5" />

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div>
            <label
              htmlFor={nameId}
              className="block text-sm font-semibold text-slate-800"
            >
              Full name
            </label>
            <input
              id={nameId}
              name="full_name"
              type="text"
              autoComplete="name"
              required
              value={form.full_name}
              onChange={handleChange("full_name")}
              aria-invalid={Boolean(fieldErrors.full_name)}
              aria-describedby={fieldErrors.full_name ? `${nameId}-err` : undefined}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900"
            />
            {fieldErrors.full_name && (
              <p
                id={`${nameId}-err`}
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.full_name}
              </p>
            )}
          </div>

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
              value={form.email}
              onChange={handleChange("email")}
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
            <p id={pwdHintId} className="mt-0.5 text-xs text-slate-500">
              Must be at least 8 characters.
            </p>
            <input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={form.password}
              onChange={handleChange("password")}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={`${pwdHintId}${
                fieldErrors.password ? ` ${passwordId}-err` : ""
              }`}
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

          <div>
            <label
              htmlFor={confirmId}
              className="block text-sm font-semibold text-slate-800"
            >
              Confirm password
            </label>
            <input
              id={confirmId}
              name="confirm_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={form.confirm_password}
              onChange={handleChange("confirm_password")}
              aria-invalid={Boolean(fieldErrors.confirm_password)}
              aria-describedby={
                fieldErrors.confirm_password ? `${confirmId}-err` : undefined
              }
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900"
            />
            {fieldErrors.confirm_password && (
              <p
                id={`${confirmId}-err`}
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.confirm_password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:opacity-50"
          >
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            <span>{submitting ? "Creating account..." : "Create account"}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-orange-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
