"use client";

import AmountText from "@/components/ui/AmountText";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { useRouter } from "next/navigation";

type Receipt = { id: string; title: string; payload: Record<string, unknown> };
type Business = { name: string; legalName?: string | null; gstin?: string | null };
const money = (value: unknown) => (
  <AmountText
    value={value}
    formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
  />
);
const words = (value: number) => {
  if (!value) return "Zero Rupees only";
  const names = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  const underHundred = (n: number) =>
    n < 20 ? names[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${names[n % 10]}` : ""}`;
  const underThousand = (n: number) =>
    `${n >= 100 ? `${names[Math.floor(n / 100)]} Hundred ` : ""}${underHundred(n % 100)}`.trim();
  const integer = Math.floor(value);
  return `${integer >= 100000 ? `${underThousand(Math.floor(integer / 100000))} Lakh ` : ""}${integer % 100000 >= 1000 ? `${underThousand(Math.floor((integer % 100000) / 1000))} Thousand ` : ""}${underThousand(integer % 1000)} Rupees only`
    .replace(/\s+/g, " ")
    .trim();
};
function pdf(receipt: Receipt, business: Business | null) {
  const p = receipt.payload;
  const lines = [
    business?.legalName || business?.name || "Agariss Bill Desk",
    "PAYMENT RECEIPT",
    `Receipt No: ${p.receiptNo || receipt.title}`,
    `Date: ${p.date || ""}`,
    `Received From: ${p.party || ""}`,
    `Payment Type: ${p.paymentType || "Cash"}`,
    `Received: Rs. ${Number(p.received || 0).toFixed(2)}`,
    `Amount in words: ${words(Number(p.received || 0))}`,
  ];
  const escape = (value: string) =>
    value
      .replace(/\\/g, "\\\\")
      .replace(/[()]/g, "\\$&")
      .replace(/[^\x20-\x7E]/g, "?");
  const content = `BT /F1 13 Tf 48 790 Td 20 TL ${lines.map((line) => `(${escape(line)}) Tj T*`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let result = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(result.length);
    result += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = result.length;
  result += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([result], { type: "application/pdf" });
}

export default function PaymentReceiptPreview({
  id,
  direction = "in",
}: {
  id: string;
  direction?: "in" | "out";
}) {
  const isOut = direction === "out";
  const resource = `payment-${direction}`;
  const router = useRouter();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [error, setError] = useState("");
  const autoPrintButtonRef = useRef<HTMLButtonElement>(null);
  const autoPrintTriggeredRef = useRef(false);
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then(async (result) => {
        const current = result.data?.[0];
        if (!current) throw new Error("Business not found.");
        setBusiness(current);
        const response = await fetch(
          `/api/v1/${resource}/${id}?businessId=${encodeURIComponent(current.id)}`,
        );
        const payment = await response.json();
        if (!response.ok) throw new Error(payment.error || "Could not load receipt.");
        setReceipt(payment.data);
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load receipt."),
      );
  }, [id]);
  useEffect(() => {
    if (!receipt || !business || autoPrintTriggeredRef.current) return;
    if (new URLSearchParams(window.location.search).get("autoPrint") !== "1") return;
    const timer = window.setTimeout(() => {
      if (!autoPrintButtonRef.current) return;
      autoPrintTriggeredRef.current = true;
      autoPrintButtonRef.current.click();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [receipt, business]);
  if (error) return <main className="p-8 text-red-700">{error}</main>;
  if (!receipt) return <main className="p-8 text-slate-500">Loading receipt…</main>;
  const p = receipt.payload;
  const download = () => {
    const url = URL.createObjectURL(pdf(receipt, business));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${String(p.receiptNo || receipt.title)}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <main className="min-h-[calc(100vh-64px)] bg-[#f3f5f8] print:bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce2ea] bg-white px-3 py-3 sm:px-5 print:hidden">
        <div>
          <button
            onClick={() => router.push(`/workspace/${resource}`)}
            className="flex items-center gap-2 text-sm text-blue-600"
          >
            <ArrowLeft size={17} /> Back to Payment-{isOut ? "Out" : "In"}
          </button>
          <h1 className="mt-2 text-xl font-semibold text-[#202b38]">Preview</h1>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <button
            onClick={download}
            className="flex items-center gap-2 rounded border border-[#47698c] px-4 py-2 text-sm font-semibold text-[#47698c]"
          >
            <Download size={17} /> Download PDF
          </button>
          <button
            ref={autoPrintButtonRef}
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded bg-[#47698c] px-4 py-2 text-sm font-semibold text-white"
          >
            <Printer size={17} /> Print Receipt
          </button>
        </div>
      </header>
      <section className="overflow-x-auto p-3 sm:p-6 print:overflow-visible print:p-0">
        <article className="mx-auto min-h-[720px] min-w-[700px] max-w-[1050px] bg-white p-4 text-sm text-[#202b38] shadow-md print:min-h-0 print:min-w-0 print:max-w-none print:p-0 print:shadow-none">
          <h2 className="mb-2 border border-[#202b38] py-1 text-center text-sm font-bold text-[#202b38]">
            Payment {isOut ? "Voucher" : "Receipt"}
          </h2>
          <header className="grid grid-cols-[minmax(0,1fr)_260px] border border-[#202b38]">
            <div className="min-h-20 p-3">
              <p className="text-lg font-semibold">
                {business?.legalName || business?.name || "Agariss Bill Desk"}
              </p>
              {business?.gstin && <p className="mt-1 text-xs">GSTIN: {business.gstin}</p>}
            </div>
            <div className="border-l border-[#202b38] p-3 text-xs leading-6">
              <p>
                <b>{isOut ? "Payment" : "Receipt"} No.:</b> {String(p.receiptNo || receipt.title)}
              </p>
              <p>
                <b>Date:</b> {String(p.date || "—")}
              </p>
              <p>
                <b>Payment Type:</b> {String(p.paymentType || "Cash")}
              </p>
            </div>
          </header>
          <section className="border-x border-b border-[#202b38] p-3">
            <p className="font-semibold">{isOut ? "Paid To:" : "Received From:"}</p>
            <p className="mt-1 font-semibold">{String(p.party || "—")}</p>
            {Boolean(p.phone) && <p className="mt-1 text-xs">Contact No: {String(p.phone)}</p>}
          </section>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left text-[#202b38]">
                <th className="border border-[#202b38] p-2">Particulars</th>
                <th className="border border-[#202b38] p-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#202b38] p-2">
                  {isOut ? "Paid" : "Received"} via {String(p.paymentType || "Cash")}
                </td>
                <td className="border border-[#202b38] p-2 text-right font-semibold">
                  {money(p.received)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#202b38] p-2 font-semibold">Total</td>
                <td className="border border-[#202b38] p-2 text-right font-semibold">
                  {money(p.received)}
                </td>
              </tr>
            </tbody>
          </table>
          <section className="border-x border-b border-[#202b38] p-3">
            <p className="font-semibold">Amount in Words:</p>
            <p className="mt-1">{words(Number(p.received || 0))}</p>
            {Boolean(p.notes) && (
              <p className="mt-3 text-xs">
                <b>Notes:</b> {String(p.notes)}
              </p>
            )}
            <div className="ml-auto mt-16 w-[42%] min-w-56 border border-[#202b38] p-3 text-center">
              <p className="text-left font-semibold">For {business?.name || "Agariss Bill Desk"}</p>
              <p className="mt-16">Authorized Signatory</p>
            </div>
          </section>
        </article>
      </section>
    </main>
  );
}
