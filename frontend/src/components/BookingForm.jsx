import { useId, useState } from "react";
import { Minus, Plus, TicketCheck } from "lucide-react";
import { formatCurrency, isEventPast } from "../utils/formatters";
import ErrorMessage from "./ErrorMessage";

export default function BookingForm({
  event,
  onSubmit,
  isSubmitting = false,
  serverError = "",
}) {
  const [quantityInput, setQuantityInput] = useState("1");
  const [validationError, setValidationError] = useState("");
  const inputId = useId();
  const errorId = useId();

  const soldOut = event.available_seats <= 0;
  const started = isEventPast(event.event_date);
  const bookingDisabled = soldOut || started || isSubmitting;

  const parsedNumber = Number(quantityInput);
  const isValidPreview =
    quantityInput !== "" &&
    Number.isInteger(parsedNumber) &&
    parsedNumber >= 1 &&
    parsedNumber <= event.available_seats;
  const totalPreview = isValidPreview
    ? parsedNumber * Number(event.ticket_price)
    : 0;

  const validateQuantity = (rawValue) => {
    if (rawValue === "" || rawValue === null || rawValue === undefined) {
      return "Please enter a ticket quantity.";
    }
    const num = Number(rawValue);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      return "Ticket quantity must be a whole number.";
    }
    if (num < 1) {
      return "Ticket quantity must be at least 1.";
    }
    if (num > event.available_seats) {
      return `Only ${event.available_seats} seat${
        event.available_seats === 1 ? "" : "s"
      } remaining.`;
    }
    return "";
  };

  const handleQuantityChange = (nextVal) => {
    setQuantityInput(nextVal);
    if (validationError) {
      setValidationError(validateQuantity(nextVal));
    }
  };

  const adjustQuantity = (delta) => {
    const current = Number.isInteger(parsedNumber) ? parsedNumber : 1;
    const next = Math.max(1, Math.min(event.available_seats, current + delta));
    setQuantityInput(String(next));
    setValidationError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (soldOut || started) return;
    const err = validateQuantity(quantityInput);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError("");
    onSubmit(Number(quantityInput));
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-bold text-slate-950">Reserve Your Seats</h2>
      <p className="mt-1 text-sm text-slate-600">
        Instant digital confirmation with locked-in ticket pricing.
      </p>

      {started && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          This event has already started. Ticket booking is closed.
        </div>
      )}

      {!started && soldOut && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900"
        >
          This event is currently sold out.
        </div>
      )}

      <div className="mt-5">
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-slate-800"
        >
          Ticket quantity
        </label>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={bookingDisabled || parsedNumber <= 1}
            onClick={() => adjustQuantity(-1)}
            aria-label="Decrease ticket quantity"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus aria-hidden="true" className="h-4 w-4" />
          </button>

          <input
            id={inputId}
            name="ticket_quantity"
            type="number"
            min="1"
            max={Math.max(1, event.available_seats)}
            step="1"
            inputMode="numeric"
            disabled={soldOut || started || isSubmitting}
            value={quantityInput}
            onChange={(e) => handleQuantityChange(e.target.value)}
            onBlur={() => setValidationError(validateQuantity(quantityInput))}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? errorId : undefined}
            className="h-11 w-24 rounded-xl border border-slate-300 bg-white text-center text-base font-bold text-slate-900 disabled:bg-slate-100"
          />

          <button
            type="button"
            disabled={bookingDisabled || parsedNumber >= event.available_seats}
            onClick={() => adjustQuantity(1)}
            aria-label="Increase ticket quantity"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {validationError && (
          <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-rose-600">
            {validationError}
          </p>
        )}
      </div>

      <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
        <div className="flex justify-between text-slate-600">
          <dt>Price per ticket</dt>
          <dd className="font-semibold text-slate-900">
            {formatCurrency(event.ticket_price)}
          </dd>
        </div>
        <div className="flex justify-between text-base font-bold text-slate-950">
          <dt>Total amount</dt>
          <dd>{formatCurrency(totalPreview)}</dd>
        </div>
      </dl>

      <ErrorMessage message={serverError} className="mt-4" />

      <button
        type="submit"
        disabled={bookingDisabled}
        className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        <TicketCheck aria-hidden="true" className="h-4 w-4" />
        <span>
          {isSubmitting
            ? "Confirming booking..."
            : soldOut
            ? "Sold Out"
            : started
            ? "Booking Closed"
            : "Confirm Booking"}
        </span>
      </button>
    </form>
  );
}
