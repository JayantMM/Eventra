export function formatCurrency(amount) {
  const numeric = Number(amount ?? 0);
  if (Number.isNaN(numeric)) return "$0.00";
  if (numeric === 0) return "Free";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(numeric);
}

export function formatEventDate(isoString) {
  if (!isoString) return "TBD";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatEventDateTime(isoString) {
  if (!isoString) return "TBD";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isEventPast(isoString) {
  if (!isoString) return false;
  const eventTime = new Date(isoString).getTime();
  return !Number.isNaN(eventTime) && eventTime <= Date.now();
}

export function toDateTimeLocalValue(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (num) => String(num).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
