import { useEffect, useId, useRef } from "react";

export default function ConfirmationDialog({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "danger",
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!isOpen && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [isOpen]);

  const handleCancelEvent = (event) => {
    event.preventDefault();
    if (!isLoading) {
      onCancel();
    }
  };

  const confirmClasses =
    confirmVariant === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-700"
      : "bg-slate-900 text-white hover:bg-slate-800";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={handleCancelEvent}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
    >
      <h1 id={titleId} className="text-lg font-bold text-slate-900">
        {title}
      </h1>
      <p id={descId} className="mt-2 text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          autoFocus
          disabled={isLoading}
          onClick={onCancel}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={onConfirm}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${confirmClasses}`}
        >
          {isLoading ? "Processing..." : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
