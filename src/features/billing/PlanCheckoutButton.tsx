"use client";

import { useState } from "react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (
        event: string,
        callback: (response: { error?: { description?: string } }) => void,
      ) => void;
    };
  }
}

export default function PlanCheckoutButton({
  businessId,
  planId,
  onSuccess,
  className,
  children = "Buy plan",
}: {
  businessId: string;
  planId: string;
  onSuccess?: () => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/plans/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, planId }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not start payment.");
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Razorpay checkout could not load."));
          document.body.appendChild(script);
        });
      }
      if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable.");
      const checkout = new window.Razorpay({
        key: body.data.keyId,
        amount: body.data.amount,
        currency: body.data.currency,
        name: "Agariss Bill Desk",
        description: `${body.data.planName} subscription`,
        order_id: body.data.orderId,
        prefill: body.data.payer,
        theme: { color: "#47698c" },
        handler: async (result: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await fetch("/api/v1/plans/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ businessId, ...result }),
            });
            const verification = await verified.json();
            if (!verified.ok)
              throw new Error(verification.error || "Payment could not be verified.");
            onSuccess?.();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Payment verification failed.");
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on("payment.failed", (failure) => {
        setError(failure.error?.description || "Payment failed. Please try again.");
        setBusy(false);
      });
      checkout.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start payment.");
      setBusy(false);
    }
  };
  return (
    <div>
      <button type="button" disabled={busy} onClick={() => void pay()} className={className}>
        {busy ? "Opening secure checkout…" : children}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
