"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { X } from "lucide-react";
import { Toaster, toast } from "sonner";

type Tone = "success" | "error" | "info";
type Confirmation = { message: string; label: string; run: () => void };
type ToastApi = {
  show: (message: string, tone?: Tone) => void;
  confirm: (message: string, label: string, run: () => void) => void;
};
const ToastContext = createContext<ToastApi | null>(null);

const toastStyles: Record<Tone, { label: string; className: string }> = {
  success: { label: "Success", className: "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]" },
  error: { label: "Error", className: "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]" },
  info: { label: "Info", className: "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]" },
};

function NotificationToast({
  id,
  message,
  tone,
}: {
  id: string | number;
  message: string;
  tone: Tone;
}) {
  const style = toastStyles[tone];
  return (
    <div className="flex w-[min(360px,calc(100vw-2rem))] items-center gap-3 rounded-lg border border-[#dce2ea] bg-white px-3 py-2.5 shadow-[0_10px_26px_rgba(15,23,42,.14)]">
      <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${style.className}`}>
        {style.label}
      </span>
      <p className="min-w-0 flex-1 text-sm text-[#334155]">{message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => toast.dismiss(id)}
        className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function confirmationCopy(message: string) {
  const questionIndex = message.indexOf("?");
  if (questionIndex < 0)
    return { title: message, detail: "This action will affect the selected record." };
  return {
    title: message.slice(0, questionIndex + 1),
    detail:
      message.slice(questionIndex + 1).trim() || "This action will affect the selected record.",
  };
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const show = useCallback((message: string, tone: Tone = "info") => {
    toast.custom((id) => <NotificationToast id={id} message={message} tone={tone} />, {
      duration: 4500,
    });
  }, []);
  const confirm = useCallback((message: string, label: string, run: () => void) => {
    setConfirmation({ message, label, run });
  }, []);
  const copy = confirmation ? confirmationCopy(confirmation.message) : null;
  const destructive = confirmation ? /delete|remove|discard|exit/i.test(confirmation.label) : false;
  const unsaved = confirmation ? /exit|discard/i.test(confirmation.label) : false;
  return (
    <ToastContext.Provider value={{ show, confirm }}>
      {children}
      <Toaster
        position="bottom-right"
        closeButton={false}
        expand={false}
        visibleToasts={4}
        toastOptions={{ duration: 4500, unstyled: true }}
      />
      {confirmation && copy ? (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-[#0f172a]/45 p-4"
          role="presentation"
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            className="w-full max-w-[430px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-[0_20px_50px_rgba(15,23,42,.28)]"
          >
            <header className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div className="flex items-center gap-2">
                <h2 id="confirmation-title" className="text-base font-semibold text-[#202b38]">
                  {copy.title}
                </h2>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${unsaved ? "bg-[#fffbeb] text-[#b45309]" : destructive ? "bg-[#fef2f2] text-[#b91c1c]" : "bg-[#eff6ff] text-[#1d4ed8]"}`}
                >
                  {unsaved ? "Unsaved changes" : destructive ? "Permanent" : "Confirm"}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setConfirmation(null)}
                className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="px-5 py-4">
              <p className="text-sm leading-6 text-[#64748b]">{copy.detail}</p>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#e2e8f0] px-5 py-3">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="rounded-md border border-[#dce2ea] bg-white px-3.5 py-2 text-sm font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmation.run;
                  setConfirmation(null);
                  action();
                }}
                className={`rounded-md px-3.5 py-2 text-sm font-semibold text-white ${destructive && !unsaved ? "bg-[#dc2626] hover:bg-[#b91c1c]" : "bg-[#47698c] hover:bg-[#3c5b7b]"}`}
              >
                {confirmation.label}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside ToastProvider");
  return api;
}
