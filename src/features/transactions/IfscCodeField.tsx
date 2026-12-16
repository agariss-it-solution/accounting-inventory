"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";

export type IfscDetails = { bankName: string; branch: string; city: string; state: string };

export default function IfscCodeField({
  value,
  onChange,
  onBankName,
  onDetails,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onBankName: (value: string) => void;
  onDetails?: (details: IfscDetails | null) => void;
  className: string;
}) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState<IfscDetails | null>(null);

  useEffect(() => {
    const code = value.trim().toUpperCase();
    if (!code || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      setLoading(false);
      setDetails(null);
      onDetails?.(null);
      setStatus(code.length >= 11 ? "Enter a valid 11-character IFSC code." : "");
      return;
    }

    setDetails(null);
    onDetails?.(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setStatus("Looking up IFSC…");
      try {
        const response = await fetch(`/api/v1/ifsc-lookup?ifsc=${encodeURIComponent(code)}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not look up IFSC.");
        if (!cancelled) {
          const nextDetails: IfscDetails = {
            bankName: String(result.data.bankName || ""),
            branch: String(result.data.branch || ""),
            city: String(result.data.city || ""),
            state: String(result.data.state || ""),
          };
          onBankName(nextDetails.bankName);
          onDetails?.(nextDetails);
          setDetails(nextDetails);
          setStatus("");
        }
      } catch (error) {
        if (!cancelled) {
          setDetails(null);
          onDetails?.(null);
          setStatus(error instanceof Error ? error.message : "IFSC lookup failed.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, onBankName, onDetails]);

  return (
    <div>
      <span className="relative block">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase().replace(/\s/g, ""))}
          className={`${className} pr-10`}
          placeholder="Enter IFSC"
          autoCapitalize="characters"
        />
        {loading ? (
          <LoaderCircle
            size={18}
            className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#47698c]"
          />
        ) : (
          <Search
            size={19}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#47698c]"
          />
        )}
      </span>
      {status && (
        <span
          aria-live="polite"
          className={`mt-1 block text-[12px] ${status.startsWith("Could not") || status.startsWith("IFSC code") || status.startsWith("Enter a valid") ? "text-rose-600" : "text-[#6285a8]"}`}
        >
          {status}
        </span>
      )}
    </div>
  );
}
