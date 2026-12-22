"use client";

import AmountText from "@/components/ui/AmountText";

import { useEffect, useRef, useState } from "react";
import { Download, Printer, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useBusinessName } from "@/context/BusinessContext";
import { downloadElementAsPdf } from "@/lib/domPdf";

type Line = {
  name?: unknown;
  qty?: unknown;
  unit?: unknown;
  freeQty?: unknown;
  price?: unknown;
  tax?: unknown;
  discount?: unknown;
  discountPercent?: unknown;
  hsn?: unknown;
  hsnSac?: unknown;
  hsnCode?: unknown;
  customFields?: Record<string, unknown>;
  additionalItemFields?: Record<string, unknown>;
};
type Invoice = { id: string; title: string; payload: Record<string, unknown> };
type Business = { id: string; name: string; legalName?: string | null; gstin?: string | null };
type PartyRecord = { payload?: Record<string, unknown> };
type BankAccount = { title?: string; payload?: Record<string, unknown> };
const money = (value: unknown) => <AmountText value={value} formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />;
const smallNumberWords = (value: number): string => {
  const ones = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  if (value < 20) return ones[value] || "";
  if (value < 100) return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ""}`;
  return `${ones[Math.floor(value / 100)]} Hundred${value % 100 ? ` ${smallNumberWords(value % 100)}` : ""}`;
};
function amountToWords(value: unknown) {
  let amount = Math.max(0, Math.round(Number(value || 0) * 100));
  const paise = amount % 100;
  amount = Math.floor(amount / 100);
  if (!amount) return `${smallNumberWords(0)} Rupees${paise ? ` and ${smallNumberWords(paise)} Paise` : ""} only`;
  const parts: string[] = [];
  const scales: [number, string][] = [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [1, ""]];
  for (const [unit, label] of scales) {
    const chunk = Math.floor(amount / unit);
    if (chunk) {
      parts.push(`${smallNumberWords(chunk)}${label ? ` ${label}` : ""}`);
      amount %= unit;
    }
  }
  return `${parts.join(" ")} Rupees${paise ? ` and ${smallNumberWords(paise)} Paise` : ""} only`;
}
function invoiceDate(value: unknown) {
  const raw = String(value || "");
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : raw;
}
function formatItemDate(value: unknown, format: unknown) {
  const iso = String(value || "");
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const [, year, month, day] = match;
  return String(format || "dd/mm/yy").replace("yyyy", year).replace("yy", year.slice(-2)).replace("mm", month).replace("dd", day);
}

function itemPrintMeta(line: Line, settings: Record<string, unknown>) {
  const customConfig = (Array.isArray(settings.itemCustomFields) ? settings.itemCustomFields : []) as { name?: string; showInPrint?: boolean }[];
  const customValues = line.customFields || {};
  const custom = customConfig.flatMap((field, index) => field.showInPrint && customValues[String(index)] ? [`${field.name || `Custom Field ${index + 1}`}: ${String(customValues[String(index)])}`] : []);
  const extras = line.additionalItemFields || {};
  const configured: [string, string, string][] = [
    ["itemMrp", "mrp", String(settings.itemMrpName || "MRP")],
    ["serialNumberTracking", "serialNumber", String(settings.serialNumberFieldName || "Serial No.")],
    ["batchNumber", "batchNumber", String(settings.batchNumberFieldName || "Batch No.")],
    ["expiryDate", "expiryDate", String(settings.expiryDateFieldName || "Exp. Date")],
    ["manufacturingDate", "manufacturingDate", String(settings.manufacturingDateFieldName || "Mfg. Date")],
    ["modelNumber", "modelNumber", String(settings.modelNumberFieldName || "Model No.")],
    ["itemSize", "size", String(settings.itemSizeFieldName || "Size")],
  ];
  return [...((settings.itemDescription || settings.printDescription) && extras.description ? [`${String(settings.itemDescriptionText || "Description")}: ${String(extras.description)}`] : []), ...custom, ...configured.flatMap(([enabledKey, valueKey, label]) => {
    if (!settings[enabledKey] || !extras[valueKey]) return [];
    const dateFormat = valueKey === "expiryDate" ? settings.expiryDateFormat : valueKey === "manufacturingDate" ? settings.manufacturingDateFormat : "";
    const value = dateFormat ? formatItemDate(extras[valueKey], dateFormat) : String(extras[valueKey]);
    return [`${label}: ${value}`];
  })].join(" · ");
}

export default function InvoicePreview({
  invoiceId: id,
  resource = "sale-invoices",
  documentTitle = "Tax Invoice",
}: {
  invoiceId: string;
  resource?:
    | "sale-invoices"
    | "purchase-bills"
    | "sale-returns"
    | "estimates"
    | "proforma-invoices"
    | "sale-orders"
    | "purchase-orders"
    | "purchase-returns"
    | "delivery-challans";
  documentTitle?: string;
}) {
  const router = useRouter();
  const { settings, updateSettings, firmId } = useBusinessName();
  const showDeliveryAmounts = resource !== "delivery-challans" || settings.deliveryChallanPrintAmount === true;
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [party, setParty] = useState<PartyRecord | null>(null);
  const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);
  const [error, setError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const invoiceElementRef = useRef<HTMLElement>(null);
  const printRootRef = useRef<HTMLElement>(null);
  const autoPrintButtonRef = useRef<HTMLButtonElement>(null);
  const autoPrintTriggeredRef = useRef(false);
  const [selectedLayout, setSelectedLayout] = useState(String(settings.printLayout || "Tally Theme"));
  const selectedColor = String(settings.printThemeColor || "#202b38");
  const layouts = ["Tally Theme", "Landscape Theme 1", "Landscape Theme 2", "GST Theme 1"];

  useEffect(() => {
    setSelectedLayout(String(settings.printLayout || "Tally Theme"));
  }, [settings.printLayout]);

  useEffect(() => {
    if (!invoice || !business || autoPrintTriggeredRef.current) return;
    const search = new URLSearchParams(window.location.search);
    if (search.get("autoPrint") !== "1") return;
    const returnTo = search.get("returnTo");
    const safeReturnTo = returnTo?.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "";
    const timer = window.setTimeout(() => {
      if (!autoPrintButtonRef.current) return;
      autoPrintTriggeredRef.current = true;
      if (safeReturnTo) {
        window.addEventListener("afterprint", () => router.replace(safeReturnTo), { once: true });
      }
      autoPrintButtonRef.current.click();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [invoice, business, party, bankAccount, router]);

  async function savePrintOption(key: "printLayout", value: string) {
    const next = { ...settings, [key]: value };
    updateSettings(next);
    if (!business?.id) return;
    try {
      const response = await fetch(`/api/v1/settings?businessId=${encodeURIComponent(business.id)}`);
      const result = await response.json();
      const record = (Array.isArray(result.data) ? result.data : []).find((row: { title?: string }) => row.title === "Business Settings");
      const body = { businessId: business.id, title: "Business Settings", payload: next };
      const saved = record?.id
        ? await fetch(`/api/v1/settings/${encodeURIComponent(record.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, firmId: null }) });
      if (!saved.ok) throw new Error("Could not save print settings.");
    } catch (cause) {
      console.error("Could not save the selected invoice design:", cause);
    }
  }

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then(async (businesses) => {
        const current = businesses.data?.[0];
        if (!current) throw new Error("Business not found.");
        setBusiness(current);
        const bankQuery = new URLSearchParams({ businessId: current.id, ...(firmId ? { firmId } : {}) });
        void fetch(`/api/v1/bank-accounts?${bankQuery.toString()}`).then(async (bankResponse) => {
          if (!bankResponse.ok) return;
          const bankResult = await bankResponse.json();
          const accounts = (Array.isArray(bankResult.data) ? bankResult.data : []).filter((row: BankAccount & { status?: string }) => row.status === "ACTIVE");
          const account = accounts.find((row: BankAccount) => row.payload?.printBankDetails) || accounts[0];
          if (account) setBankAccount(account);
        }).catch(() => undefined);
        const response = await fetch(
          `/api/v1/${resource}/${id}?businessId=${encodeURIComponent(current.id)}`,
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load invoice.");
        setInvoice(result.data);
        if (result.data?.payload?.partyId) {
          const partyResponse = await fetch(`/api/v1/parties/${encodeURIComponent(String(result.data.payload.partyId))}?businessId=${encodeURIComponent(current.id)}`);
          const partyResult = await partyResponse.json();
          if (partyResponse.ok) setParty(partyResult.data || null);
        }
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load invoice."),
      );
  }, [id, firmId]);

  if (error) return <main className="p-8 text-red-700">{error}</main>;
  if (!invoice) return <main className="p-8 text-slate-500">Loading invoice…</main>;
  const payload = invoice.payload;
  const invoiceTitle = invoice.title;
  const lines = Array.isArray(payload.items) ? (payload.items as Line[]) : [];
  const inclusiveTax = Boolean(settings.inclusiveExclusiveTaxOnRate || settings.taxInclusive);
  const lineAmounts = lines.map((line) => {
    const toNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0;
    const qty = toNumber(line.qty);
    const gross = qty * toNumber(line.price);
    const discount = toNumber(line.discount) + gross * toNumber(line.discountPercent) / 100;
    const taxable = Math.max(0, gross - discount);
    const rate = toNumber(line.tax);
    const tax = inclusiveTax ? taxable * rate / (100 + rate || 100) : taxable * rate / 100;
    return { qty, gross, discount, taxable: inclusiveTax ? taxable - tax : taxable, rate, tax, amount: inclusiveTax ? taxable : taxable + tax };
  });
  const totalDiscount = lineAmounts.reduce((sum, line) => sum + line.discount, 0) + Number(payload.transactionDiscountAmount || 0);
  const isGstLayout = selectedLayout === "GST Theme 1";
  const isTallyLayout = selectedLayout === "Tally Theme";
  const isLandscapeLayout = selectedLayout.startsWith("Landscape");
  const isLandscapeTheme1 = selectedLayout === "Landscape Theme 1";
  const isLandscapeTheme2 = selectedLayout === "Landscape Theme 2";
  const widePaper = isLandscapeLayout || settings.printOrientation === "Landscape";
  const printTaxSummary = Boolean(settings.printTaxSummary ?? true);
  const printTerms = Boolean(settings.termsAndConditionsEnabled ?? true);
  const taxSummaryRows = Array.from(lineAmounts.reduce((rows, amount, index) => {
    const line = lines[index];
    const hsn = String(line.hsnSac || line.hsnCode || line.hsn || "—");
    const key = `${hsn}:${amount.rate}`;
    const row = rows.get(key) || { hsn, rate: amount.rate, taxable: 0, tax: 0 };
    row.taxable += amount.taxable;
    row.tax += amount.tax;
    rows.set(key, row);
    return rows;
  }, new Map<string, { hsn: string; rate: number; taxable: number; tax: number }>()).values());
  const totalTax = lineAmounts.reduce((sum, line) => sum + line.tax, 0) + Number(payload.transactionTaxAmount || 0);
  const descriptionText = String(payload.description || payload.saleDescription || payload.notes || "");
  const termsText = String(payload.termsAndConditions || settings.termsAndConditions || "");
  async function downloadPdf() {
    if (!invoiceElementRef.current) return;
    setPdfBusy(true);
    setPdfError("");
    const filename = `${String(payload.invoiceNo || invoiceTitle || "invoice").replace(/[^a-z0-9_-]/gi, "-")}.pdf`;
    try {
      await downloadElementAsPdf(invoiceElementRef.current, filename);
    } catch (cause) {
      setPdfError(cause instanceof Error ? cause.message : "Could not create the invoice PDF.");
    } finally {
      setPdfBusy(false);
    }
  }
  const printInvoice = () => {
    const root = printRootRef.current;
    const article = invoiceElementRef.current;
    if (!root || !article) return window.print();

    const saved = {
      width: article.style.width,
      maxWidth: article.style.maxWidth,
      minHeight: article.style.minHeight,
      height: article.style.height,
      padding: article.style.padding,
      boxShadow: article.style.boxShadow,
      transform: article.style.transform,
    };
    article.style.width = "204mm";
    article.style.maxWidth = "none";
    article.style.minHeight = "0";
    article.style.height = "auto";
    article.style.padding = "0";
    article.style.boxShadow = "none";
    article.style.transform = "none";
    const naturalHeight = article.scrollHeight;
    Object.assign(article.style, saved);

    const usablePageHeight = (291 / 25.4) * 96;
    const scale = Math.min(1, usablePageHeight / Math.max(1, naturalHeight));
    root.style.setProperty("--invoice-print-scale", String(scale));
    root.style.setProperty("--invoice-print-layout-height", `${naturalHeight * scale}px`);
    window.addEventListener("afterprint", () => {
      root.style.removeProperty("--invoice-print-scale");
      root.style.removeProperty("--invoice-print-layout-height");
    }, { once: true });
    window.print();
  };
  const invoiceMeta = <div className="text-sm">
    <p><b>{resource === "estimates" ? "Estimate No:" : resource === "proforma-invoices" ? "Proforma Invoice No:" : resource === "sale-orders" ? "Order No:" : resource === "purchase-orders" ? "Purchase Order No:" : resource === "purchase-returns" ? "Debit Note No:" : resource === "delivery-challans" ? "Challan No:" : resource === "sale-returns" ? "Credit Note No:" : "Invoice No:"}</b> {String(payload.invoiceNo || invoice.title)}</p>
    <p className="mt-1"><b>Date:</b> {invoiceDate(payload.date) || "—"}</p>
    {Boolean(payload.transactionTime) && <p className="mt-1"><b>Time:</b> {String(payload.transactionTime)}</p>}
  </div>;
  const companyInfo = <div className={`flex min-w-0 items-center gap-3 ${isGstLayout ? "flex-row-reverse justify-between" : ""}`}>
    {Boolean(settings.printLogo ?? true) && Boolean(settings.printLogoData) && <img src={String(settings.printLogoData)} alt="Business logo" className={`shrink-0 object-contain ${isTallyLayout ? "h-24 w-24" : "h-14 w-16"}`} />}
    <div className="min-w-0">
      <p className={`${isTallyLayout ? "font-bold" : "text-lg font-semibold"}`} style={isTallyLayout ? { fontSize: settings.printCompanyNameSize === "Small" ? "16px" : settings.printCompanyNameSize === "Large" ? "24px" : "20px" } : undefined}>{Boolean(settings.printCompanyName ?? true) ? String(settings.printCompanyNameText || business?.legalName || business?.name || "Agariss Bill Desk") : ""}</p>
      {Boolean(settings.printAddressEnabled ?? true) && Boolean(settings.printAddressText) && <p className="text-sm">{String(settings.printAddressText)}</p>}
      {Boolean(settings.printPhoneEnabled ?? true) && Boolean(settings.printPhoneText) && <p className="text-sm">Phone: {String(settings.printPhoneText)}</p>}
      {Boolean(settings.printEmailEnabled ?? true) && Boolean(settings.printEmailText) && <p className="text-sm">{String(settings.printEmailText)}</p>}
      {business?.gstin && settings.gstinNumber !== false && Boolean(settings.printGstinEnabled ?? true) && <p className="text-sm">GSTIN: {String(settings.printGstinText || business.gstin)}</p>}
    </div>
  </div>;
  const billToInfo = <div>
    <p className="font-semibold text-slate-500">BILL TO</p>
    <p className="mt-2 text-base font-semibold">{String(payload.billingName || payload.party || "Cash Sale")}</p>
    {Boolean(payload.phone) && <p className="mt-1">Phone: {String(payload.phone)}</p>}
    {Boolean(payload.billingAddress) && <p className="mt-1">{String(payload.billingAddress)}</p>}
    {Boolean(settings.shippingAddress && party?.payload?.shippingAddress) && <p className="mt-1"><b>Shipping Address:</b> {String(party?.payload?.shippingAddress)}</p>}
    {(() => { const fields = (Array.isArray(settings.partyAdditionalFields) ? settings.partyAdditionalFields : []) as { name?: string; showInPrint?: boolean }[]; const values = (party?.payload?.additionalFields && typeof party.payload.additionalFields === "object" ? party.payload.additionalFields : {}) as Record<string, unknown>; return fields.map((field, index) => field.showInPrint && values[String(index)] ? <p key={index} className="mt-1"><b>{field.name || `Additional Field ${index + 1}`}:</b> {String(values[String(index)])}</p> : null); })()}
  </div>;
  const printBank = bankAccount?.payload || {};
  const bankFields = <div className="space-y-1 text-xs"><div>Name: {String(printBank.bankName || bankAccount?.title || "—")}</div><div>Account No.: {String(printBank.accountNumber || "—")}</div><div>IFSC code: {String(printBank.ifsc || printBank.ifscCode || "—")}</div><div>Account holder’s name: {String(printBank.accountHolderName || "—")}</div></div>;
  const signerName = String(settings.printCompanyNameText || business?.legalName || business?.name || "Business");
  const amountWords = String(payload.amountInWords || amountToWords(payload.total));

  return (
    <main ref={printRootRef} className="invoice-print-root min-h-[calc(100vh-72px)] bg-[#f3f5f8] print:bg-white">
      <style jsx global>{`
        @page { size: A4 portrait; margin: 0; }
        @media print {
          html { padding: 0 !important; }
          body { padding: 3mm !important; }
          .invoice-print-root { min-height: 0 !important; background: #fff !important; }
          .invoice-print-root > div { display: block !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: visible !important; break-after: avoid-page; page-break-after: avoid; }
          .invoice-print-root > div > aside { display: none !important; }
          .invoice-print-root > div > section { display: block !important; position: static !important; left: auto !important; width: 100% !important; height: var(--invoice-print-layout-height, auto) !important; overflow: visible !important; padding: 0 !important; }
          .invoice-print-root article { width: 204mm !important; max-width: 204mm !important; height: auto !important; min-height: 0 !important; margin: 0 auto !important; padding: 0 !important; box-shadow: none !important; transform: scale(var(--invoice-print-scale, 1)); transform-origin: top center; }
          .invoice-print-root thead { display: table-header-group; }
          .invoice-print-root tr { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>
      <header className="border-b bg-white px-5 py-3 print:hidden">
        <div className="flex items-center justify-between">
          <div>
          <button
            onClick={() => router.push(`/workspace/${resource}`)}
            className="flex items-center gap-2 text-sm text-blue-600"
          >
            <ArrowLeft size={17} /> Back to{" "}
            {resource === "sale-invoices"
              ? "invoices"
              : resource === "purchase-bills"
                ? "purchase bills"
                : resource === "estimates"
                  ? "estimates"
                  : resource === "proforma-invoices"
                    ? "proforma invoices"
                    : resource === "sale-orders"
                      ? "sale orders"
                      : resource === "purchase-orders"
                        ? "purchase orders"
                        : resource === "purchase-returns"
                          ? "debit notes"
                          : resource === "delivery-challans"
                            ? "delivery challans"
                      : "credit notes"}
          </button>
          <h1 className="mt-2 text-xl font-semibold text-slate-800">Preview</h1>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <button
            onClick={() => void downloadPdf()}
            disabled={pdfBusy}
            aria-busy={pdfBusy}
            title={pdfError || undefined}
            className="flex items-center gap-2 rounded border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600"
          >
            <Download size={17} /> {pdfBusy ? "Preparing PDF…" : "Download PDF"}
          </button>
          <button
            ref={autoPrintButtonRef}
            onClick={printInvoice}
            className="flex items-center gap-2 rounded bg-[#47698c] px-4 py-2 text-sm font-semibold text-white"
          >
            <Printer size={17} /> Print Invoice
          </button>
        </div>
        </div>
        {pdfError && <p role="alert" className="mt-2 text-right text-sm text-red-700">{pdfError}</p>}
      </header>
      <div className="grid min-h-[calc(100vh-132px)] grid-cols-1 lg:grid-cols-[25%_minmax(0,1fr)] print:block">
        <aside className="border-r border-[#dce2ea] bg-white print:hidden">
          <h2 className="px-5 py-4 text-sm font-medium text-[#202b38]">Select Theme</h2>
          <div className="border-y border-[#dce2ea]">
            <div className="px-5 py-3 text-xs font-semibold text-[#64748b]">Classic Themes</div>
            {layouts.map((layout) => <button key={layout} type="button" aria-pressed={selectedLayout === layout} onClick={() => { setSelectedLayout(layout); void savePrintOption("printLayout", layout); }} className={`block w-full border-t border-[#e4e4e4] px-7 py-3 text-left text-[13px] ${selectedLayout === layout ? "bg-[#e3f0f5] text-[#173b59]" : "text-[#202b38] hover:bg-slate-50"}`}>{layout}</button>)}
          </div>
          {(isLandscapeTheme1 || isLandscapeTheme2) && <div className="m-1 mt-3 flex items-center gap-3 rounded bg-white p-3 text-xs text-[#202b38] shadow-sm"><span className="text-lg text-amber-500">☼</span>{isLandscapeTheme1 ? "Use this theme when you want to save paper" : "Use this theme for a compact look"}</div>}
        </aside>
        <section className="min-w-0 overflow-x-auto p-3 sm:p-6 print:overflow-visible print:p-0">
          <article ref={invoiceElementRef} className={`mx-auto min-h-[720px] min-w-[700px] bg-white p-4 text-[#202b38] shadow-md print:min-h-0 print:min-w-0 print:p-0 print:shadow-none ${widePaper ? "max-w-[1180px]" : "max-w-[1050px]"}`} style={{ fontSize: settings.printInvoiceTextSize === "Small" || isTallyLayout ? "12px" : settings.printInvoiceTextSize === "Large" ? "16px" : "14px" }}>
        {isGstLayout ? <>
          <header className="flex items-center justify-between border-b py-2" style={{ borderColor: selectedColor }}><div>{companyInfo}</div></header>
          <h2 className="my-3 text-center text-xl font-bold" style={{ color: selectedColor }}>{documentTitle}</h2>
          <div className="mb-3 flex items-start justify-between gap-4 text-sm">{billToInfo}<div className="text-right">{invoiceMeta}</div></div>
        </> : isTallyLayout ? <>
          <h2 className="mb-1 border py-1 text-center text-sm font-bold" style={{ borderColor: selectedColor, color: selectedColor }}>{documentTitle}</h2>
          <header className="grid grid-cols-[minmax(0,1fr)_260px] border" style={{ borderColor: selectedColor }}><div className="p-2">{companyInfo}</div><div className="border-l p-2 text-xs" style={{ borderColor: selectedColor }}>{invoiceMeta}</div></header>
          <div className="mb-2 border-x border-b p-2 text-sm"><b>Bill To:</b><p className="mt-1 font-semibold">{String(payload.billingName || payload.party || "Cash Sale")}</p>{Boolean(payload.phone) && <p className="mt-1">Contact No: {String(payload.phone)}</p>}{Boolean(payload.billingAddress) && <p className="mt-1">{String(payload.billingAddress)}</p>}</div>
        </> : isLandscapeTheme1 ? <>
          <h2 className="mb-1 border py-1 text-center text-sm font-bold" style={{ borderColor: selectedColor, color: selectedColor }}>{documentTitle}</h2>
          <header className="grid grid-cols-[minmax(0,1fr)_260px] border" style={{ borderColor: selectedColor }}><div className="p-2">{companyInfo}</div><div className="border-l p-2 text-xs" style={{ borderColor: selectedColor }}>{invoiceMeta}</div></header>
          <div className="mb-2 border-x border-b p-2 text-sm" style={{ borderColor: selectedColor }}><b>Bill To:</b><p className="mt-1 font-semibold">{String(payload.billingName || payload.party || "Cash Sale")}</p>{Boolean(payload.phone) && <p className="mt-1">Contact No: {String(payload.phone)}</p>}{Boolean(payload.billingAddress) && <p className="mt-1">{String(payload.billingAddress)}</p>}</div>
        </> : isLandscapeTheme2 ? <>
          <h2 className="mb-1 border py-1 text-center text-sm font-bold" style={{ borderColor: selectedColor, color: selectedColor }}>{documentTitle}</h2>
          <header className="grid grid-cols-[minmax(0,1fr)_260px] border" style={{ borderColor: selectedColor }}><div className="p-2">{companyInfo}</div><div className="border-l p-2 text-xs" style={{ borderColor: selectedColor }}>{invoiceMeta}</div></header>
          <div className="mb-2 border-x border-b p-2 text-sm" style={{ borderColor: selectedColor }}><b>Bill To:</b><p className="mt-1 font-semibold">{String(payload.billingName || payload.party || "Cash Sale")}</p>{Boolean(payload.phone) && <p className="mt-1">Contact No: {String(payload.phone)}</p>}{Boolean(payload.billingAddress) && <p className="mt-1">{String(payload.billingAddress)}</p>}</div>
        </> : <>
          <h2 className="mb-2 text-center text-xl font-bold" style={{ color: selectedColor }}>{documentTitle}</h2>
          <header className="flex min-h-20 items-center border p-2" style={{ borderColor: selectedColor }}>{companyInfo}</header>
          <div className="grid grid-cols-1 border-x border-b text-sm md:grid-cols-2" style={{ borderColor: selectedColor }}><div className="border-b md:border-b-0 md:border-r" style={{ borderColor: selectedColor }}><div className="border-b bg-slate-100 px-2 py-1 font-semibold" style={{ borderColor: selectedColor }}>Bill To:</div><div className="p-2"><p className="font-semibold">{String(payload.billingName || payload.party || "Cash Sale")}</p>{Boolean(payload.phone) && <p className="mt-2">Contact No: &nbsp;{String(payload.phone)}</p>}{Boolean(payload.billingAddress) && <p className="mt-1">{String(payload.billingAddress)}</p>}</div></div><div><div className="border-b bg-slate-100 px-2 py-1 font-semibold" style={{ borderColor: selectedColor }}>Invoice Details:</div><div className="p-2">{invoiceMeta}</div></div></div>
        </>}
        <table className="w-full border-collapse text-sm" style={{ color: selectedColor, borderColor: selectedColor }}>
          <thead>
            <tr className="bg-slate-100 text-left">{["#", "Item name", "HSN / SAC", "Quantity", ...(showDeliveryAmounts ? (isTallyLayout ? ["Price/unit", "Discount", "GST", "Amount"] : ["Unit", "Price / Unit (₹)", "Discount (₹)", "Amount (₹)"]) : [])].map((heading, index) => <th key={heading} className={`border p-2 ${index > 2 ? "text-right" : ""}`} style={{ borderColor: selectedColor, backgroundColor: isGstLayout ? selectedColor : `${selectedColor}12`, color: isGstLayout ? "#fff" : selectedColor }}>{heading}</th>)}</tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={index}>
                <td className="border p-2">{index + 1}</td>
                <td className="border p-2">{String(line.name || "")}{itemPrintMeta(line, settings) && <small className="mt-1 block text-slate-500">{itemPrintMeta(line, settings)}</small>}</td>
                <td className="border p-2">{String(line.hsnSac || line.hsnCode || line.hsn || "—")}</td>
                <td className="border p-2 text-right">{String(Number(line.qty || 0) + Number(line.freeQty || 0))}{Number(line.freeQty || 0) > 0 ? ` (${Number(line.freeQty)} free)` : ""}</td>
                {showDeliveryAmounts && (isTallyLayout
                  ? <><td className="border p-2 text-right">{money(line.price)}</td><td className="border p-2 text-right">{money(lineAmounts[index].discount)}{Number(line.discountPercent || 0) ? ` (${Number(line.discountPercent)}%)` : ""}</td><td className="border p-2 text-right">{money(lineAmounts[index].tax)}{lineAmounts[index].rate ? ` (${lineAmounts[index].rate}%)` : ""}</td><td className="border p-2 text-right">{money(lineAmounts[index].amount)}</td></>
                  : <><td className="border p-2 text-right">{String(line.unit || "-")}</td><td className="border p-2 text-right">{money(line.price)}</td><td className="border p-2 text-right">{money(lineAmounts[index].discount)}{Number(line.discountPercent || 0) ? ` (${Number(line.discountPercent)}%)` : ""}</td><td className="border p-2 text-right">{money(lineAmounts[index].amount)}</td></>)}
              </tr>
            ))}
            {showDeliveryAmounts && <tr className="bg-slate-100 font-bold"><td className="border p-2" /><td className="border p-2">Total</td><td className="border p-2" /><td className="border p-2 text-right">{lineAmounts.reduce((sum, line) => sum + line.qty, 0)}</td>{!isTallyLayout && <td className="border p-2" />}<td className="border p-2" /><td className="border p-2 text-right">{money(totalDiscount)}</td>{isTallyLayout && <td className="border p-2 text-right">{money(totalTax)}</td>}<td className="border p-2 text-right">{money(payload.total)}</td></tr>}
          </tbody>
        </table>
        {Boolean(payload.additionalFieldValues) && <div className="mt-4 grid grid-cols-2 gap-2 text-sm">{Object.entries(payload.additionalFieldValues as Record<string, unknown>).filter(([, value]) => Boolean(value)).map(([index, value]) => { const fields = Array.isArray(settings.additionalFields) ? settings.additionalFields as { name?: string; enabled?: boolean }[] : []; const field = fields[Number(index)]; return <p key={index}><b>{field?.name || `Field ${Number(index) + 1}`}:</b> {String(value)}</p>; })}</div>}
        {resource === "sale-returns" && Boolean(payload.returnReason) && (
          <div className="mt-5 rounded border border-amber-200 bg-amber-50 p-3 text-sm">
            <b>Return reason:</b> {String(payload.returnReason)}
          </div>
        )}
        {showDeliveryAmounts && <>
          {isGstLayout ? <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="py-3"><b>Invoice Amount in Words</b><p className="mt-2">{amountWords || ""}</p></div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Sub Total</span><span>{money(payload.subTotal ?? payload.total)}</span></div>
              {totalDiscount > 0 && <div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Discount</span><span>{money(totalDiscount)}</span></div>}
              <div className="flex justify-between bg-[#c90083] px-2 py-1 font-bold text-white"><span>Total</span><span>{money(payload.total)}</span></div>
              <div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Received</span><span>{money(payload.paid)}</span></div>
              <div className="flex justify-between py-1"><span>Balance</span><span>{money(payload.due)}</span></div>
            </div>
          </div> : isLandscapeTheme1 ? <div className="mt-1 border-x border-b text-[10px]" style={{ borderColor: selectedColor }}>
            <div className="grid grid-cols-2 border-b" style={{ borderColor: selectedColor }}><div className="border-r p-1" style={{ borderColor: selectedColor }}>Sub Total: {money(payload.subTotal ?? payload.total)}</div><div className="p-1">Total: {money(payload.total)}{amountWords ? ` (${amountWords})` : ""}</div></div>
            <div className="grid grid-cols-3"><div className="border-r p-1" style={{ borderColor: selectedColor }}>Received: {money(payload.paid)}</div><div className="border-r p-1" style={{ borderColor: selectedColor }}>Balance: {money(payload.due)}</div><div className="p-1">You Saved: {money(totalDiscount)}</div></div>
          </div> : isLandscapeTheme2 ? <div className="mt-1 border text-[10px]" style={{ borderColor: selectedColor }}>
            {([["Sub Total", money(payload.subTotal ?? payload.total)], ["Total", money(payload.total)], ["Invoice Amount in Words", amountWords], ["Received", money(payload.paid)], ["Balance", money(payload.due)], ["You Saved", money(totalDiscount)]] as [string, string][]).map(([label, value]) => <div key={label} className="grid grid-cols-[1fr_20px_minmax(120px,auto)] border-b p-1 last:border-0" style={{ borderColor: selectedColor }}><span>{label}</span><span>:</span><span className="text-right">{value}</span></div>)}
          </div> : isTallyLayout ? <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(230px,0.48fr)] border text-xs" style={{ borderColor: selectedColor }}>
            <div className="border-r p-2" style={{ borderColor: selectedColor }}>{printTaxSummary && <><b>Tax Summary:</b><table className="mt-2 w-full border-collapse text-[0.9em]"><thead><tr className="bg-slate-100">{["HSN / SAC", "Taxable amount", "GST rate", "Tax amount"].map((heading) => <th key={heading} className="border p-1 text-left" style={{ borderColor: selectedColor }}>{heading}</th>)}</tr></thead><tbody>{taxSummaryRows.map((row, index) => <tr key={`${row.hsn}-${row.rate}-${index}`}><td className="border p-1" style={{ borderColor: selectedColor }}>{row.hsn}</td><td className="border p-1 text-right" style={{ borderColor: selectedColor }}>{money(row.taxable)}</td><td className="border p-1 text-right" style={{ borderColor: selectedColor }}>{row.rate}%</td><td className="border p-1 text-right" style={{ borderColor: selectedColor }}>{money(row.tax)}</td></tr>)}<tr className="bg-slate-100 font-bold"><td className="border p-1" style={{ borderColor: selectedColor }}>Total</td><td className="border p-1 text-right" style={{ borderColor: selectedColor }}>{money(taxSummaryRows.reduce((sum, row) => sum + row.taxable, 0))}</td><td className="border p-1" style={{ borderColor: selectedColor }} /><td className="border p-1 text-right" style={{ borderColor: selectedColor }}>{money(totalTax)}</td></tr></tbody></table></>}{descriptionText && <div className="mt-3"><b>Description:</b><p className="mt-1">{descriptionText}</p></div>}</div>
            <div className="space-y-1 p-2"><div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Sub Total</span><span>{money(payload.subTotal ?? payload.total)}</span></div>{totalDiscount > 0 && <div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Discount</span><span>{money(totalDiscount)}</span></div>}{totalTax > 0 && <div className="flex justify-between border-b py-1" style={{ borderColor: selectedColor }}><span>Tax</span><span>{money(totalTax)}</span></div>}<div className="flex justify-between border-b py-1 font-bold" style={{ borderColor: selectedColor }}><span>Total</span><span>{money(payload.total)}</span></div><div className="border-b py-1" style={{ borderColor: selectedColor }}>Invoice Amount in Words:<br /><b>{amountWords}</b></div><div className="flex justify-between py-1"><span>Received</span><span>{money(payload.paid)}</span></div><div className="flex justify-between py-1"><span>Balance</span><span>{money(payload.due)}</span></div></div>
          </div> : <div className="mt-1 border text-xs" style={{ borderColor: selectedColor }}>
            <div className="grid grid-cols-2 border-b" style={{ borderColor: selectedColor }}><div className="border-r p-1" style={{ borderColor: selectedColor }}>Sub Total: {money(payload.subTotal ?? payload.total)}</div><div className="p-1">Total: {money(payload.total)}{amountWords ? ` (${amountWords})` : ""}</div></div>
            <div className="grid grid-cols-2 border-b" style={{ borderColor: selectedColor }}><div className="border-r p-1" style={{ borderColor: selectedColor }}>Invoice Amount in Words: {amountWords}</div><div className="p-1">Received: {money(payload.paid)} &nbsp; Balance: {money(payload.due)}</div></div>
          </div>}
          {isTallyLayout && printTerms && termsText && <div className="mt-2 border p-2 text-xs" style={{ borderColor: selectedColor }}><b>Terms &amp; Conditions:</b><p className="mt-1 whitespace-pre-wrap">{termsText}</p></div>}
          <div className="mt-2 grid grid-cols-2 border text-xs" style={{ borderColor: selectedColor }}>
            <div className="border-r p-2" style={{ borderColor: selectedColor }}><b>Bank Details:</b><div className="mt-2">{bankFields}</div></div>
            <div className="flex min-h-28 flex-col p-2"><div className="w-full border-b pb-1 font-semibold" style={{ borderColor: selectedColor }}>For: {signerName}</div><b className="mt-auto self-center">Authorized Signatory</b></div>
          </div>
        </>}
        {resource === "delivery-challans" && <div className="mt-10 grid grid-cols-3 border text-sm"><div className="min-h-28 border-r p-3"><b>Received By:</b><p className="mt-4">Name:</p><p>Comment:</p><p>Signature:</p></div><div className="min-h-28 border-r p-3"><b>Delivered By:</b><p className="mt-4">Name:</p><p>Comment:</p><p>Signature:</p></div><div className="flex min-h-28 items-end justify-center p-3"><b className="text-slate-600">Authorized Signatory</b></div></div>}
          </article>
        </section>
      </div>
    </main>
  );
}
