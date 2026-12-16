"use client";
import CustomSelect from "@/components/ui/CustomSelect";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TRANSFER_RESOURCES, type TransferResource } from "@/lib/dataTransfer";
import { useBusinessName } from "@/context/BusinessContext";

type Business = { id: string; name: string };
type PreviewRecord = { id: string; title: string; status: string; createdAt: string; firm: string; payload: Record<string, unknown> };
const pageSize = 50;
const label = (resource: string) => resource.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const fieldValue = (payload: Record<string, unknown>, keys: string[]) => keys.map((key) => payload[key]).find((value) => value !== undefined && value !== null && value !== "");
const display = (value: unknown) => value == null || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default function ExportDataPage() {
  const { businessId, businessName, loading: businessLoading } = useBusinessName();
  const [fallbackBusiness, setFallbackBusiness] = useState<Business | null>(null);
  useEffect(() => {
    if (businessLoading || businessId) return;
    let active = true;
    fetch("/api/v1/businesses?minimal=1")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load your business.");
        if (active) setFallbackBusiness(result.data?.[0] || null);
      })
      .catch(() => {
        if (active) setFallbackBusiness(null);
      });
    return () => {
      active = false;
    };
  }, [businessId, businessLoading]);
  const business = useMemo<Business | null>(
    () => (businessId ? { id: businessId, name: businessName } : fallbackBusiness),
    [businessId, businessName, fallbackBusiness],
  );
  const [resource, setResource] = useState<TransferResource>("parties");
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRecord[]>([]);
  const [resourceTotal, setResourceTotal] = useState(0);
  const [previewError, setPreviewError] = useState("");
  const [page, setPage] = useState(0);

  const loadPreview = useCallback(async () => {
    if (!business) return;
    setPreviewBusy(true); setPreviewError("");
    try {
      const query = new URLSearchParams({ businessId: business.id, format: "preview", resource, limit: String(pageSize), offset: String(page * pageSize) });
      const response = await fetch(`/api/v1/data-transfer?${query}`);
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not load the export preview.");
      setPreviewRows(json.data?.records || []);
      setResourceTotal(json.data?.total || 0);
    } catch (cause) { setPreviewError(cause instanceof Error ? cause.message : "Could not load the export preview."); }
    finally { setPreviewBusy(false); }
  }, [business, resource, page]);

  useEffect(() => { void loadPreview(); }, [loadPreview]);

  return (
    <div className="h-full min-h-0 w-full overflow-y-auto overscroll-contain text-[#202b38]">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#dce5ef] pb-5">
        <div><div className="mb-2 text-[11px] font-bold tracking-[0.12em] text-[#6285a8]">WORKSPACE / UTILITIES</div><h1 className="m-0 text-2xl font-semibold tracking-tight text-[#1e2e49]">Export Data</h1><p className="mb-0 mt-2 text-sm leading-6 text-[#667792]">Review the records included in your export before downloading.</p></div>
        <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">{business?.name || "Loading business…"}</span>
      </div>
      {!business && !businessLoading && <div role="alert" className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">No business workspace is available for this account, so exports cannot be prepared.</div>}
      <section className="rounded-xl border border-[#dce2ea] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="m-0 text-xl font-semibold text-[#1e2e49]">Export your data</h2>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[#667792]">JSON includes all supported data types and their original fields. Download the selected type as a formatted Excel workbook or an exchange friendly CSV.</p>
        <a aria-disabled={!business} href={business ? `/api/v1/data-transfer?businessId=${encodeURIComponent(business.id)}&format=json` : undefined} className={`mt-5 flex min-h-[76px] flex-wrap items-center justify-between gap-4 rounded-lg border border-[#cbd9eb] bg-[#f8fbff] p-4 transition-colors hover:border-blue-300 hover:bg-[#f3f8ff] sm:p-5 ${!business ? "pointer-events-none opacity-50" : ""}`}><span><b className="block text-sm text-[#1e2e49]">Complete business archive (JSON)</b><small className="mt-1 block text-sm text-[#667792]">All supported data types in one archive</small></span><span className="rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm">Download JSON</span></a>
        <div className="mt-6 border-t border-[#e7edf4] pt-5"><label className="block text-sm font-semibold text-[#263445]">Export a data type<CustomSelect value={resource} onChange={(event) => { setResource(event.target.value as TransferResource); setPage(0); }} className="mt-2 block h-11 w-full rounded-md border border-[#cbd6e4] bg-white px-3 text-sm font-normal text-[#202b38] shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">{TRANSFER_RESOURCES.map((entry) => <option value={entry} key={entry}>{label(entry)}</option>)}</CustomSelect></label><div className="mt-3 flex flex-wrap gap-3"><a href={business ? `/api/v1/data-transfer?businessId=${encodeURIComponent(business.id)}&format=xlsx&resource=${encodeURIComponent(resource)}` : undefined} className={`inline-flex items-center rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 ${!business ? "pointer-events-none opacity-50" : ""}`}>Download {label(resource)} Excel</a><a href={business ? `/api/v1/data-transfer?businessId=${encodeURIComponent(business.id)}&format=csv&resource=${encodeURIComponent(resource)}` : undefined} className={`inline-flex items-center rounded-md border border-blue-600 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 ${!business ? "pointer-events-none opacity-50" : ""}`}>Download {label(resource)} CSV</a></div></div>
        {/* <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">  <b>Compatibility:</b> each software has its own fields and backup formats. CSV is the common exchange option; protected backups such as .VYB need the vendor’s own export/converter.</div> */}
      </section>

      <section className="mt-5 rounded-xl border border-[#dce2ea] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dce5ef] pb-3"><div><h2 className="m-0 text-lg font-semibold text-[#1e2e49]">{label(resource)} — export preview</h2><p className="mb-0 mt-1 text-sm text-[#667792]">{resourceTotal.toLocaleString()} records · newest first · {pageSize} per page</p></div><div className="flex items-center gap-3"><button onClick={() => void loadPreview()} disabled={previewBusy || !business} className="rounded-md border border-[#cbd6e4] bg-white px-3 py-2 text-sm font-medium text-[#425574] hover:bg-[#f7faff] disabled:opacity-50">{previewBusy ? "Refreshing…" : "↻ Refresh"}</button><span className="text-sm tabular-nums text-[#667792]">{previewBusy ? "Loading…" : `Showing ${resourceTotal ? page * pageSize + 1 : 0}–${Math.min((page + 1) * pageSize, resourceTotal)} of ${resourceTotal}`}</span></div></div>
        {previewError && <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{previewError}</div>}
        <div className="mt-4 overflow-x-auto rounded-lg border border-[#dce5ef]"><table className="w-full min-w-[900px] text-left text-sm"><thead className="sticky top-0 bg-[#f4f7fb] text-xs font-semibold uppercase tracking-wide text-[#536581]">{resource === "parties" ? <tr>{["Party Name", "Phone", "Email", "GSTIN", "State", "Firm", "Status", "Created"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr> : <tr>{["Date", "Party / Name", "Reference No.", "Type", "Amount", "Balance", "Firm", "Status"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr>}</thead><tbody>
          {previewRows.map((record) => { const p = record.payload || {}; const date = fieldValue(p, ["date", "invoiceDate", "billDate", "transactionDate"]) || record.createdAt; return resource === "parties" ? <tr key={record.id} className="border-t border-[#e7edf4] even:bg-[#fbfcfe] hover:bg-blue-50/50"><td className="px-4 py-3 font-semibold text-[#243653]">{record.title}</td><td className="px-4 py-3">{display(fieldValue(p, ["phone", "mobile", "phoneNumber"]))}</td><td className="px-4 py-3">{display(fieldValue(p, ["email", "emailAddress"]))}</td><td className="px-4 py-3">{display(fieldValue(p, ["gstin", "gstNumber", "gstNo"]))}</td><td className="px-4 py-3">{display(fieldValue(p, ["state", "stateName"]))}</td><td className="px-4 py-3">{record.firm || "—"}</td><td className="px-4 py-3">{record.status}</td><td className="whitespace-nowrap px-4 py-3">{date ? new Date(String(date)).toLocaleDateString("en-IN") : "—"}</td></tr> : <tr key={record.id} className="border-t border-[#e7edf4] even:bg-[#fbfcfe] hover:bg-blue-50/50"><td className="whitespace-nowrap px-4 py-3">{date ? new Date(String(date)).toLocaleDateString("en-IN") : "—"}</td><td className="px-4 py-3 font-medium">{display(fieldValue(p, ["party", "partyName", "name", "itemName", "category", "accountName"]) || record.title)}</td><td className="px-4 py-3">{display(fieldValue(p, ["invoiceNo", "billNo", "expenseNo", "referenceNo", "refNo", "number"]) || record.title)}</td><td className="px-4 py-3">{display(fieldValue(p, ["transactionType", "type"]) || label(resource))}</td><td className="px-4 py-3 text-right">{display(fieldValue(p, ["total", "amount", "paid", "received", "price"]))}</td><td className="px-4 py-3 text-right">{display(fieldValue(p, ["due", "balance", "balanceDue"]))}</td><td className="px-4 py-3">{record.firm || "—"}</td><td className="px-4 py-3">{record.status}</td></tr>; })}
          {!previewRows.length && <tr><td colSpan={resource === "parties" ? 8 : 8} className="px-4 py-12 text-center text-sm text-[#6285a8]">{previewBusy ? "Loading export data…" : "No records for this data type."}</td></tr>}
        </tbody></table></div>
        <div className="mt-4 flex items-center justify-between"><span className="text-xs text-[#6285a8]">Page {resourceTotal ? page + 1 : 0} of {Math.ceil(resourceTotal / pageSize)}</span><div className="flex gap-2"><button disabled={page === 0 || previewBusy} onClick={() => setPage((current) => Math.max(0, current - 1))} className="rounded-md border border-[#dce2ea] px-3 py-2 text-sm disabled:opacity-40">Previous</button><button disabled={page + 1 >= Math.ceil(resourceTotal / pageSize) || previewBusy} onClick={() => setPage((current) => current + 1)} className="rounded-md border border-[#dce2ea] px-3 py-2 text-sm disabled:opacity-40">Next</button></div></div>
      </section>
      </div>
    </div>
  );
}
