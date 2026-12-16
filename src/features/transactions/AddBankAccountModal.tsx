"use client";

import { useState } from "react";
import { X } from "lucide-react";
import IfscCodeField, { type IfscDetails } from "./IfscCodeField";

export default function AddBankAccountModal({
  businessId,
  firmId,
  onClose,
  onSaved,
}: {
  businessId: string;
  firmId: string;
  onClose: () => void;
  onSaved: (accountName: string) => void;
}) {
  const [displayName, setDisplayName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [ifscDetails, setIfscDetails] = useState<IfscDetails | null>(null);
  const [upiId, setUpiId] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [printUpiQr, setPrintUpiQr] = useState(false);
  const [printBankDetails, setPrintBankDetails] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError("Enter an account display name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/bank-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          firmId: firmId || null,
          title: name,
          payload: {
            displayName: name,
            openingBalance: Number(openingBalance) || 0,
            asOfDate,
            bankName,
            accountNumber,
            ifsc,
            upiId,
            accountHolderName,
            printUpiQr,
            printBankDetails,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save bank account.");
      onSaved(name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save bank account.");
    } finally {
      setBusy(false);
    }
  }

  const fieldClass =
    "h-[38px] w-full rounded border border-[#dce2ea] bg-white px-3 text-[13px] text-[#202b38] outline-none placeholder:text-[#98a3b7] focus:border-[#47698c]";
  const labelClass = "mb-1.5 block text-[13px] text-[#64748b]";

  return (
    <div
      className="fixed inset-0 z-[19000] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-bank-account-title"
        onSubmit={save}
        className="relative flex max-h-[82vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-lg bg-white shadow-2xl"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#e5e7eb] px-4">
          <h2 id="add-bank-account-title" className="text-[20px] font-semibold text-[#172033]">
            Add Bank Account
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded p-1 text-[#999] hover:bg-slate-100"
          >
            <X size={21} />
          </button>
        </header>
        <div className="min-h-[250px] flex-1 overflow-y-auto px-5 py-4">
          <div className="grid gap-5 md:grid-cols-3">
            <label>
              <span className={labelClass}>
                Account Display Name <b className="text-rose-500">*</b>
              </span>
              <input
                autoFocus
                required
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className={fieldClass}
                placeholder="Enter Account Display Name"
              />
            </label>
            <label>
              <span className={labelClass}>Opening Balance</span>
              <input
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(event) => setOpeningBalance(event.target.value)}
                className={fieldClass}
                placeholder="Enter Opening Balance"
              />
            </label>
            <label>
              <span className={labelClass}>As of Date</span>
              <input
                type="date"
                value={asOfDate}
                onChange={(event) => setAsOfDate(event.target.value)}
                className={fieldClass}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => setShowMoreFields((shown) => !shown)}
            className="mt-5 text-sm font-medium text-[#0784ed]"
          >
            ＋ {showMoreFields ? "Hide additional fields" : "Add more fields"}
          </button>
          {showMoreFields && (
            <div className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-3">
              <label>
                <span className={labelClass}>Account Number</span>
                <input
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter Account Number"
                />
              </label>
              <label>
                <span className={labelClass}>IFSC Code</span>
                <IfscCodeField
                  value={ifsc}
                  onChange={setIfsc}
                  onBankName={setBankName}
                  onDetails={setIfscDetails}
                  className={fieldClass}
                />
              </label>
              <label>
                <span className={labelClass}>UPI ID for QR Code</span>
                <input
                  value={upiId}
                  onChange={(event) => setUpiId(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter UPI ID"
                />
              </label>
              <label>
                <span className={labelClass}>Bank Name</span>
                <input
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter Bank Name"
                />
                {ifscDetails && (
                  <div className="mt-2 rounded-md border border-[#dce2ea] bg-[#f8fafc] px-3 py-2 text-sm text-[#475569]">
                    <span className="font-medium text-[#202b38]">{ifscDetails.bankName}</span>
                    <span className="ml-1 text-[#64748b]">
                      —{" "}
                      {[ifscDetails.branch, ifscDetails.city, ifscDetails.state]
                        .filter(Boolean)
                        .join(" · ") || "Branch details found"}
                    </span>
                  </div>
                )}
              </label>
              <label>
                <span className={labelClass}>Account Holder Name</span>
                <input
                  value={accountHolderName}
                  onChange={(event) => setAccountHolderName(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter Account Holder Name"
                />
              </label>
            </div>
          )}
          {/* <div className="mt-5 space-y-3 text-[13px] text-[#4b556b]"> */}
          {/* <label className="flex items-center gap-2"><input type="checkbox" checked={printUpiQr} onChange={(event) => setPrintUpiQr(event.target.checked)} className="accent-[#47698c]" />Print offline UPI QR on Invoices (Only UPI, No automatic reconciliation) <span title="Prints a static UPI QR on invoices." className="text-[#64748b]">ⓘ</span></label> */}
          {/* <label className="flex items-center gap-2"><input type="checkbox" checked={printBankDetails} onChange={(event) => setPrintBankDetails(event.target.checked)} className="accent-[#47698c]" />Print Bank Details on Invoices <span title="Prints this account's bank details on invoices." className="text-[#64748b]">ⓘ</span></label> */}
          {/* </div> */}
          {error && (
            <p role="alert" className="mt-4 text-sm text-rose-600">
              {error}
            </p>
          )}
        </div>
        <footer className="flex h-16 shrink-0 items-center justify-end gap-3 border-t border-slate-100 px-4 shadow-[0_-5px_14px_rgba(0,0,0,0.04)]">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-full bg-[#f3f5f8] px-5 py-2.5 text-[13px] text-[#526078] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !businessId}
            className="rounded-full bg-[#991b1b] px-5 py-2.5 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save Details"}
          </button>
        </footer>
      </form>
    </div>
  );
}
