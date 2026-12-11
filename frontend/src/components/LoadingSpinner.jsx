export default function LoadingSpinner({ label = "Loading..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 py-12 text-slate-600"
    >
      <div
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-orange-600"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
