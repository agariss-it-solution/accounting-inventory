"use client";

import { X } from "lucide-react";

export type HistoryEvent = { id: string; title: string; timestamp?: string; detail?: string };

export function HistoryDialog({
  open,
  title = "History",
  subtitle,
  events,
  onClose,
}: {
  open: boolean;
  title?: string;
  subtitle?: string;
  events: HistoryEvent[];
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-[#0f172a]/45 p-4"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        className="w-full max-w-[440px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-[0_20px_50px_rgba(15,23,42,.28)]"
      >
        <header className="flex items-start justify-between border-b border-[#e2e8f0] px-5 py-4">
          <div>
            <h2 id="history-title" className="text-base font-semibold text-[#202b38]">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm text-[#64748b]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Close history"
            onClick={onClose}
            className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="max-h-[55vh] overflow-y-auto px-5 py-4">
          {events.length ? (
            <ol className="ml-1 border-l border-[#cbd5e1] pl-5">
              {events.map((event) => (
                <li key={event.id} className="relative pb-5 last:pb-0">
                  <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#47698c] ring-1 ring-[#47698c]" />
                  <p className="text-sm font-medium text-[#334155]">{event.title}</p>
                  {event.timestamp ? (
                    <p className="text-xs text-[#64748b]">{event.timestamp}</p>
                  ) : null}
                  {event.detail ? (
                    <p className="mt-1 text-sm text-[#64748b]">{event.detail}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-5 text-center text-sm text-[#64748b]">No history found.</p>
          )}
        </div>
        <footer className="flex justify-end border-t border-[#e2e8f0] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#47698c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
          >
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}
