"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import AmountText from "@/components/ui/AmountText";

import { useEffect, useMemo, useState } from "react";
import { MoreVertical, Plus, Printer, Search, Share2, FileSpreadsheet, X } from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import { downloadExcelWorkbook } from "@/lib/excelExport";
import FirstUseEmptyState from "@/components/ui/FirstUseEmptyState";

type Invoice = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
type Business = { id: string; firms?: { id: string; name: string }[] };
type BusinessUser = { id: string; name: string; email: string };
type PartyRecord = { id: string; title: string; payload: Record<string, unknown> };
const money = (value: unknown) => (
  <AmountText
    value={value}
    formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
  />
);
const toDate = (value: unknown) => {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN");
};
const isoDate = (value: Date) => value.toISOString().slice(0, 10);
const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

type ReportField =
  | "date"
  | "invoiceNo"
  | "party"
  | "total"
  | "paymentType"
  | "received"
  | "balance"
  | "itemDetails"
  | "description"
  | "paymentStatus"
  | "orderNumber"
  | "phone"
  | "paymentBreakdown"
  | "gstin";

const reportFieldLabels: { key: ReportField; label: string; defaultChecked: boolean }[] = [
  { key: "date", label: "Date", defaultChecked: true },
  { key: "orderNumber", label: "Order No.", defaultChecked: true },
  { key: "invoiceNo", label: "Invoice No.", defaultChecked: true },
  { key: "party", label: "Party Name", defaultChecked: true },
  { key: "gstin", label: "Party's GSTIN", defaultChecked: true },
  { key: "phone", label: "Party's Phone No.", defaultChecked: true },
  { key: "total", label: "Total", defaultChecked: true },
  { key: "paymentType", label: "Payment Type", defaultChecked: true },
  { key: "received", label: "Received/Paid", defaultChecked: true },
  { key: "balance", label: "Balance Due", defaultChecked: true },
  { key: "paymentStatus", label: "Payment Status", defaultChecked: true },
  { key: "itemDetails", label: "Item Details", defaultChecked: true },
  { key: "description", label: "Description", defaultChecked: false },
  { key: "paymentBreakdown", label: "Show Payment Breakup", defaultChecked: false },
];

export default function SaleInvoicesPage({
  resource = "sale-invoices",
  kind = "sale",
  title = "Sale Invoices",
  addLabel = "Add Sale",
}: {
  resource?: "sale-invoices" | "purchase-bills" | "purchase-orders";
  kind?: "sale" | "purchase" | "purchase-order";
  title?: string;
  addLabel?: string;
}) {
  const router = useRouter();
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<Invoice[]>([]);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("This Month");
  const [showEntry, setShowEntry] = useState(false);
  const [menuId, setMenuId] = useState("");
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-invoice-action-menu]")) return;
      setMenuId("");
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [error, setError] = useState("");
  const [firmFilter, setFirmFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [users, setUsers] = useState<BusinessUser[]>([]);
  const [parties, setParties] = useState<PartyRecord[]>([]);
  const [showReportOptions, setShowReportOptions] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [reportIntent, setReportIntent] = useState<"excel" | "print">("print");
  const [reportOptions, setReportOptions] = useState<Record<ReportField, boolean>>(
    () =>
      Object.fromEntries(
        reportFieldLabels.map(({ key, defaultChecked }) => [key, defaultChecked]),
      ) as Record<ReportField, boolean>,
  );
  const today = new Date();
  const [startDate, setStartDate] = useState(() =>
    isoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
  );
  const [endDate, setEndDate] = useState(() => isoDate(today));

  const load = async (current?: Business | null) => {
    const activeBusiness = current || business;
    if (!activeBusiness) return;
    const response = await fetch(
      `/api/v1/${resource}?businessId=${encodeURIComponent(activeBusiness.id)}`,
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Could not load ${title.toLowerCase()}.`);
    setRecords((result.data || []).filter((row: Invoice) => row.status === "ACTIVE"));
  };

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((result) => {
        const current = result.data?.[0] as Business | undefined;
        if (!current) return;
        setBusiness(current);
        return load(current);
      })
      .then(() => {
        // The business endpoint is loaded first; users are then resolved for the active business.
        setBusiness((current) => {
          if (current)
            fetch(`/api/v1/businesses/${current.id}/users`)
              .then((response) => response.json())
              .then((result) => setUsers(result.data || []))
              .catch(() => setUsers([]));
          if (current)
            fetch(`/api/v1/parties?businessId=${encodeURIComponent(current.id)}`)
              .then((response) => response.json())
              .then((result) => setParties(result.data || []))
              .catch(() => setParties([]));
          return current;
        });
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load invoices."),
      );
  }, []);

  const changePeriod = (value: string) => {
    setPeriod(value);
    const now = new Date();
    if (value === "Today") {
      setStartDate(isoDate(now));
      setEndDate(isoDate(now));
    }
    if (value === "This Month") {
      setStartDate(isoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(isoDate(now));
    }
    if (value === "This Year") {
      setStartDate(isoDate(new Date(now.getFullYear(), 0, 1)));
      setEndDate(isoDate(now));
    }
  };

  const visible = useMemo(
    () =>
      records.filter((record) => {
        const payload = record.payload;
        const date = String(payload.date || "");
        const term =
          `${record.title} ${payload.invoiceNo || ""} ${payload.party || ""} ${payload.paymentMode || ""}`.toLowerCase();
        return (
          (!startDate || date >= startDate) &&
          (!endDate || date <= endDate) &&
          (firmFilter === "all" || record.firmId === firmFilter) &&
          (userFilter === "all" || String(payload.createdByUserId || "") === userFilter) &&
          term.includes(query.toLowerCase())
        );
      }),
    [records, query, startDate, endDate, firmFilter, userFilter],
  );
  const totals = useMemo(
    () =>
      visible.reduce(
        (result, record) => {
          result.total += Number(record.payload.total || 0);
          result.received += Number(record.payload.paid || 0);
          result.balance += Number(
            record.payload.due ??
              Math.max(0, Number(record.payload.total || 0) - Number(record.payload.paid || 0)),
          );
          return result;
        },
        { total: 0, received: 0, balance: 0 },
      ),
    [visible],
  );
  const activeMenuInvoice = visible.find((record) => record.id === menuId);
  async function convertPurchaseOrder(record: Invoice) {
    if (!business) return;
    setError("");
    try {
      const response = await fetch("/api/v1/purchase-bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          firmId: record.firmId || null,
          title: `PB-${String(record.payload.invoiceNo || record.title)}`,
          payload: {
            ...record.payload,
            invoiceNo: `PB-${String(record.payload.invoiceNo || record.title)}`,
            paymentMode: "Cash",
            paymentStatus: "Unpaid",
            paid: 0,
            due: Number(record.payload.total || 0),
            sourcePurchaseOrderId: record.id,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not convert the purchase order.");
      router.push(`/workspace/purchase-bills/${result.data.id}/preview`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not convert the purchase order.");
    }
  }
  const reportTitle = resource === "purchase-bills" ? "Purchase Report" : "Sale Report";
  const reportMoney = (value: unknown) =>
    `₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const reportHtml = () => {
    const selectedFields = reportFieldLabels.filter(
      ({ key }) => key !== "itemDetails" && reportOptions[key],
    );
    const headers = selectedFields
      .map(({ key, label }) => {
        if (key === "total") return `<th class="num">Total</th>`;
        if (key === "received") return `<th class="num">Received / Paid</th>`;
        if (key === "balance") return `<th class="num">Balance Due</th>`;
        return `<th>${escapeHtml(label)}</th>`;
      })
      .join("");
    const rows = visible
      .map((record) => {
        const payload = record.payload;
        const partyRecord =
          parties.find((party) => party.id === String(payload.partyId || "")) ||
          parties.find(
            (party) => party.title.toLowerCase() === String(payload.party || "").toLowerCase(),
          );
        const total = Number(payload.total || 0);
        const paid = Number(payload.paid || 0);
        const balance = Number(payload.due ?? Math.max(0, total - paid));
        const cell = (key: ReportField) => {
          switch (key) {
            case "date":
              return toDate(payload.date);
            case "invoiceNo":
              return String(payload.invoiceNo || record.title);
            case "party":
              return String(payload.party || partyRecord?.title || "");
            case "total":
              return reportMoney(total);
            case "paymentType":
              return String(payload.paymentMode || "");
            case "received":
              return reportMoney(paid);
            case "balance":
              return reportMoney(balance);
            case "description":
              return String(payload.notes || payload.description || "—");
            case "paymentStatus":
              return String(
                payload.paymentStatus ||
                  (paid >= total && total > 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid"),
              );
            case "orderNumber":
              return String(payload.orderNumber || payload.orderNo || "");
            case "phone":
              return String(payload.phone || partyRecord?.payload.phone || "");
            case "paymentBreakdown":
              return typeof payload.paymentBreakdown === "string"
                ? payload.paymentBreakdown
                : payload.paymentBreakdown
                  ? JSON.stringify(payload.paymentBreakdown)
                  : "";
            case "gstin":
              return String(payload.gstin || partyRecord?.payload.gstin || "");
            default:
              return "";
          }
        };
        const mainRow = `<tr>${selectedFields.map(({ key }) => `<td class="${["total", "received", "balance"].includes(key) ? "num" : ""}">${escapeHtml(cell(key))}</td>`).join("")}</tr>`;
        const lines = Array.isArray(payload.items)
          ? (payload.items as Record<string, unknown>[])
          : [];
        const details =
          reportOptions.itemDetails && lines.length
            ? `<tr><td class="details" colspan="${Math.max(selectedFields.length, 1)}"><table class="items"><thead><tr><th>#</th><th>Item name</th><th>HSN / SAC</th><th class="num">Quantity</th><th>Unit</th><th class="num">Price / Unit</th><th class="num">Amount</th></tr></thead><tbody>${lines
                .map((item, index) => {
                  const qty = Number(item.qty || item.quantity || 0);
                  const price = Number(item.price || item.pricePerUnit || 0);
                  const lineBase = Math.max(
                    0,
                    qty * price -
                      Number(item.discount || 0) -
                      (qty * price * Number(item.discountPercent || 0)) / 100,
                  );
                  const amount = lineBase + (lineBase * Number(item.tax || 0)) / 100;
                  return `<tr><td>${index + 1}</td><td>${escapeHtml(item.name || item.itemName || "")}</td><td>${escapeHtml(item.hsn || item.sac || "")}</td><td class="num">${qty.toLocaleString("en-IN")}</td><td>${escapeHtml(item.unit === "NONE" ? "" : item.unit || "")}</td><td class="num">${reportMoney(price)}</td><td class="num">${reportMoney(amount)}</td></tr>`;
                })
                .join(
                  "",
                )}<tr class="items-total"><td colspan="3">Total</td><td class="num">${lines.reduce((sum, item) => sum + Number(item.qty || item.quantity || 0), 0).toLocaleString("en-IN")}</td><td></td><td></td><td class="num">${reportMoney(
                lines.reduce((sum, item) => {
                  const qty = Number(item.qty || item.quantity || 0);
                  const price = Number(item.price || item.pricePerUnit || 0);
                  const base = Math.max(
                    0,
                    qty * price -
                      Number(item.discount || 0) -
                      (qty * price * Number(item.discountPercent || 0)) / 100,
                  );
                  return sum + base + (base * Number(item.tax || 0)) / 100;
                }, 0),
              )}</td></tr><tr><td colspan="6" class="sub-label">Sub Total</td><td class="num">${reportMoney(Number(payload.subTotal ?? total))}</td></tr></tbody></table></td></tr>`
            : "";
        return (
          mainRow +
          details +
          `<tr class="group-gap"><td colspan="${Math.max(selectedFields.length, 1)}"></td></tr>`
        );
      })
      .join("");
    return `<div class="report"><table class="report-table"><thead><tr>${headers}</tr></thead><tbody>${rows || `<tr><td colspan="${selectedFields.length || 1}" class="empty">No transactions found for this period.</td></tr>`}</tbody></table><h2 class="grand-total">Total ${resource === "purchase-bills" ? "Purchase" : "Sale"}: ${reportMoney(totals.total)}</h2><p class="generated">Generated on ${new Date().toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" })}</p></div>`;
  };
  const reportStyles = `
    .report{font-family:Arial,sans-serif;color:#111;max-width:1400px;margin:30px auto;font-size:13px}.report-table,.items{width:100%;border-collapse:collapse}.report-table th,.report-table td,.items th,.items td{border-bottom:1px solid #888;padding:8px 7px;text-align:left;vertical-align:middle}.report-table th,.items th{background:#d5d5d5;color:#111;font-weight:700;text-transform:uppercase;font-size:12px}.report-table td{font-weight:700}.items{font-size:13px}.items th{text-transform:none}.items td{font-weight:400}.items-total,.items-total td{font-weight:700!important}.group-gap td{height:10px;border-bottom:1px solid #888;padding:0}.num{text-align:right!important;white-space:nowrap}.details{padding:0 0 8px 14%!important;background:#fff}.sub-label{text-align:right!important}.grand-total{text-align:right;margin-top:64px;font-size:20px}.empty{text-align:center!important;padding:24px!important;font-weight:400!important}.generated{margin-top:44px;color:#111;font-size:13px}@media print{body{margin:10mm}.report{max-width:none;margin:0}thead{display:table-header-group}tr{break-inside:avoid}.details{break-inside:avoid}}`;
  const downloadExcel = () => {
    const selectedFields = reportFieldLabels.filter(
      ({ key }) => key !== "itemDetails" && reportOptions[key],
    );
    const rows = visible.flatMap((record) => {
      const payload = record.payload;
      const partyRecord =
        parties.find((party) => party.id === String(payload.partyId || "")) ||
        parties.find(
          (party) => party.title.toLowerCase() === String(payload.party || "").toLowerCase(),
        );
      const total = Number(payload.total || 0),
        paid = Number(payload.paid || 0),
        balance = Number(payload.due ?? Math.max(0, total - paid));
      const values: Record<ReportField, unknown> = {
        date: toDate(payload.date),
        invoiceNo: String(payload.invoiceNo || record.title),
        party: String(payload.party || partyRecord?.title || ""),
        total,
        paymentType: String(payload.paymentMode || ""),
        received: paid,
        balance,
        description: String(payload.notes || payload.description || "—"),
        paymentStatus: String(
          payload.paymentStatus ||
            (paid >= total && total > 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid"),
        ),
        orderNumber: String(payload.orderNumber || payload.orderNo || ""),
        phone: String(payload.phone || partyRecord?.payload.phone || ""),
        paymentBreakdown:
          typeof payload.paymentBreakdown === "string"
            ? payload.paymentBreakdown
            : payload.paymentBreakdown
              ? JSON.stringify(payload.paymentBreakdown)
              : "",
        gstin: String(payload.gstin || partyRecord?.payload.gstin || ""),
        itemDetails: "",
      };
      const base = selectedFields.map(({ key }) => values[key]);
      if (!reportOptions.itemDetails) return [base];
      const lines = Array.isArray(payload.items)
        ? (payload.items as Record<string, unknown>[])
        : [];
      if (!lines.length) return [[...base, ""]];
      return lines.map((item) => {
        const qty = Number(item.qty || item.quantity || 0),
          price = Number(item.price || item.pricePerUnit || 0);
        const lineBase = Math.max(
          0,
          qty * price -
            Number(item.discount || 0) -
            (qty * price * Number(item.discountPercent || 0)) / 100,
        );
        return [
          ...base,
          String(item.name || item.itemName || ""),
          String(item.hsn || item.sac || ""),
          qty,
          String(item.unit === "NONE" ? "" : item.unit || ""),
          price,
          lineBase + (lineBase * Number(item.tax || 0)) / 100,
        ];
      });
    });
    const headers = [
      ...selectedFields.map(({ key, label }) =>
        key === "total"
          ? "Total"
          : key === "received"
            ? "Received / Paid"
            : key === "balance"
              ? "Balance Due"
              : label,
      ),
      ...(reportOptions.itemDetails
        ? ["Item Name", "HSN / SAC", "Quantity", "Unit", "Price / Unit", "Item Amount"]
        : []),
    ];
    downloadExcelWorkbook(`${resource}-report`, { headers, rows, sheetName: reportTitle });
  };
  const openReportWindow = (print: boolean) => {
    const printWindow = window.open("", "_blank", "width=1100,height=800");
    if (!printWindow) return;
    printWindow.document.write(
      `<!doctype html><html><head><title>${escapeHtml(reportTitle)}</title><style>${reportStyles}</style></head><body>${reportHtml()}${print ? "<script>window.onload=()=>{window.print()}</script>" : ""}</body></html>`,
    );
    printWindow.document.close();
  };
  const printReport = () => openReportWindow(true);
  const emailReport = () => {
    const subject = encodeURIComponent(reportTitle);
    const body = encodeURIComponent("Please find the attached report PDF.");
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <main className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] text-[#202b38]">
      {resource === "purchase-bills" && (
        <section className="flex shrink-0 items-center px-4 pb-2 pt-3">
          <div>
            <h1 className="m-0 text-lg font-semibold">Purchase Bills</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Purchase &amp; Expense › Purchase Bills</p>
          </div>
        </section>
      )}
      {kind === "purchase-order" && (
        <section className="flex shrink-0 justify-end px-6 pt-4">
          <button
            onClick={() => setShowEntry(true)}
            className="flex h-9 items-center gap-2 rounded-md border border-[#47698c] bg-[#47698c] px-4 text-[13px] font-semibold text-white"
          >
            <Plus size={18} /> {addLabel}
          </button>
        </section>
      )}
      <section className="mx-3 mt-3 shrink-0 rounded-md border border-[#dce2ea] bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <b className="text-sm">Filter by{resource === "purchase-bills" ? "" : " :"}</b>
          <CustomSelect
            value={period}
            onChange={(event) => changePeriod(event.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-[13px] outline-none"
          >
            <option>Today</option>
            <option>This Month</option>
            <option>This Year</option>
            <option>Custom</option>
          </CustomSelect>
          <input
            type="date"
            value={startDate}
            onChange={(event) => {
              setPeriod("Custom");
              setStartDate(event.target.value);
            }}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-[13px]"
          />
          <span>To</span>
          <input
            type="date"
            value={endDate}
            onChange={(event) => {
              setPeriod("Custom");
              setEndDate(event.target.value);
            }}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-[13px]"
          />
          <CustomSelect
            value={firmFilter}
            onChange={(event) => setFirmFilter(event.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-[13px]"
          >
            <option value="all">All Firms</option>
            {business?.firms?.map((firm) => (
              <option key={firm.id} value={firm.id}>
                {firm.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            value={userFilter}
            onChange={(event) => setUserFilter(event.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-[13px]"
          >
            <option value="all">All Users</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </CustomSelect>
        </div>
      </section>
      <section className="mx-3 mt-3 shrink-0 overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        {resource === "purchase-bills" ? (
          <div className="grid grid-cols-1 divide-y divide-[#dce2ea] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              ["Paid", totals.received],
              ["Unpaid", totals.balance],
              ["Total", totals.total],
            ].map(([label, amount]) => (
              <div key={String(label)} className="min-w-0 px-5 py-4">
                <p className="m-0 text-[13px] text-[#6285a8]">{label}</p>
                <p className="mb-0 mt-1 whitespace-nowrap text-xl font-semibold text-[#202b38]">
                  {money(Number(amount))}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-[#dce2ea] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex min-w-0 items-start justify-between px-5 py-4">
              <div className="min-w-0">
                <p className="m-0 text-[13px] text-[#6285a8]">Total Sales Amount</p>
                <p className="mb-0 mt-1 whitespace-nowrap text-xl font-semibold text-[#202b38]">
                  {money(totals.total)}
                </p>
              </div>
              {/* <span className="ml-3 shrink-0 rounded-full bg-[#dcfce7] px-2 py-1 text-[11px] font-medium text-[#166534]">Live ↑</span> */}
            </div>
            <div className="min-w-0 px-5 py-4">
              <p className="m-0 text-[13px] text-[#6285a8]">Received</p>
              <p className="mb-0 mt-1 whitespace-nowrap text-xl font-semibold text-[#202b38]">
                {money(totals.received)}
              </p>
            </div>
            <div className="min-w-0 px-5 py-4">
              <p className="m-0 text-[13px] text-[#6285a8]">Balance</p>
              <p className="mb-0 mt-1 whitespace-nowrap text-xl font-semibold text-[#202b38]">
                {money(totals.balance)}
              </p>
            </div>
          </div>
        )}
      </section>
      <section className="mx-3 mb-3 mt-3 flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="flex shrink-0 flex-wrap gap-2 items-center justify-between border-b border-[#dce2ea] px-5 py-3">
          <h2 className="m-0 text-[15px] font-semibold">Transactions</h2>
          <div className="flex max-w-full flex-wrap items-center gap-3">
            <label className="flex min-w-0 flex-auto h-9 items-center rounded-md border border-[#dce2ea] px-2">
              <Search size={18} className="text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="min-w-0 w-40 border-0 px-2 text-sm outline-none"
              />
            </label>
            {/* <button
              onClick={() => { setReportIntent("excel"); setShowReportOptions(true); }}
              title="Create formatted report"
              aria-label="Create report"
            >
              <FileSpreadsheet className="text-emerald-600" />
            </button> */}
            <button
              type="button"
              onClick={downloadExcel}
              title="Export Excel report"
              aria-label="Export Excel report"
              className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
            >
              <FileSpreadsheet size={18} />
            </button>
            <button
              onClick={() => {
                setReportIntent("print");
                setShowReportOptions(true);
              }}
              title="Print report"
              aria-label="Print report"
              className="rounded p-1 text-[#64748b] hover:bg-[#f1f5f9]"
            >
              <Printer size={18} />
            </button>
          </div>
        </div>
        {error && <p className="mb-3 text-red-600">{error}</p>}
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[930px] border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-[#47698c]">
              <tr>
                {[
                  "Date",
                  "Invoice no",
                  "Party Name",
                  ...(resource === "purchase-bills" ? [] : ["Transaction"]),
                  "Payment Type",
                  "Amount",
                  "Balance",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className={`${resource === "purchase-bills" ? "px-3 py-2 text-xs font-medium" : "border border-slate-200 px-3 py-4 font-semibold"}`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => {
                const payload = record.payload;
                const balance = Number(
                  payload.due ??
                    Math.max(0, Number(payload.total || 0) - Number(payload.paid || 0)),
                );
                return (
                  <tr
                    key={record.id}
                    className={`${resource === "purchase-bills" ? "border-t border-[#e6ebf1] hover:bg-[#f8fafc]" : "hover:bg-blue-50"}`}
                  >
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5" : "border border-slate-100 px-3 py-4"}`}
                    >
                      {toDate(payload.date)}
                    </td>
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5 text-[#47698c]" : "border border-slate-100 px-3 py-4 text-right"}`}
                    >
                      {String(payload.invoiceNo || record.title)}
                    </td>
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5" : "border border-slate-100 px-3 py-4"}`}
                    >
                      {String(payload.party || "Cash Sale")}
                    </td>
                    {resource !== "purchase-bills" && (
                      <td className="border border-slate-100 px-3 py-4">
                        {resource === "purchase-orders" ? "Purchase Order" : "Sale"}
                      </td>
                    )}
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5" : "border border-slate-100 px-3 py-4"}`}
                    >
                      {String(payload.paymentMode || "Cash")}
                    </td>
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5 text-right" : "border border-slate-100 px-3 py-4 text-right"}`}
                    >
                      {money(payload.total)}
                    </td>
                    <td
                      className={`${resource === "purchase-bills" ? "px-3 py-2.5 text-right" : "border border-slate-100 px-3 py-4 text-right"}`}
                    >
                      {money(balance)}
                    </td>
                    <td
                      className={`${resource === "purchase-bills" ? "relative px-3 py-2.5" : "relative border border-slate-100 px-3 py-4"}`}
                    >
                      <div className="flex items-center gap-2 text-[#64748b]">
                        {resource === "purchase-orders" && (
                          <button
                            className="rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                            onClick={() => void convertPurchaseOrder(record)}
                          >
                            Convert to Purchase
                          </button>
                        )}
                        <button
                          aria-label="Print invoice"
                          onClick={() => router.push(`/workspace/${resource}/${record.id}/preview`)}
                        >
                          <Printer size={resource === "purchase-bills" ? 15 : 19} />
                        </button>
                        <button
                          aria-label="Preview invoice"
                          onClick={() => router.push(`/workspace/${resource}/${record.id}/preview`)}
                        >
                          <Share2 size={resource === "purchase-bills" ? 15 : 19} />
                        </button>
                        <button
                          data-invoice-action-menu
                          aria-label="Invoice actions"
                          onClick={(event) => {
                            if (menuId === record.id) return setMenuId("");
                            const bounds = event.currentTarget.getBoundingClientRect();
                            setMenuPosition({
                              top: bounds.bottom + 4,
                              left: Math.max(8, bounds.right - 168),
                            });
                            setMenuId(record.id);
                          }}
                        >
                          <MoreVertical size={resource === "purchase-bills" ? 16 : 19} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visible.length && (
                <tr>
                  <td colSpan={8} className="px-3 py-16 text-center text-slate-400">
                    <FirstUseEmptyState
                      title={`Create your first ${title.toLowerCase().replace(/s$/, "")}`}
                      description={
                        resource === "purchase-orders"
                          ? "Create a purchase order for your supplier, then convert it to a purchase bill when it is received."
                          : `Add a ${title.toLowerCase().replace(/s$/, "")} to start tracking transactions here.`
                      }
                      actionLabel={resource === "purchase-orders" ? "Add Purchase Order" : addLabel}
                      onAction={() => setShowEntry(true)}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {activeMenuInvoice && (
        <div
          data-invoice-action-menu
          className="fixed z-[14000] w-40 rounded bg-white py-2 shadow-xl ring-1 ring-black/10"
          style={{ top: menuPosition.top, left: menuPosition.left }}
        >
          <button
            className="block w-full px-4 py-2 text-left hover:bg-slate-50"
            onClick={() => {
              setMenuId("");
              router.push(`/workspace/${resource}/${activeMenuInvoice.id}/preview`);
            }}
          >
            View invoice
          </button>
          <button
            className="block w-full px-4 py-2 text-left hover:bg-slate-50"
            onClick={() => {
              setMenuId("");
              window.open(`/workspace/${resource}/${activeMenuInvoice.id}/preview`, "_blank");
            }}
          >
            Print / Download
          </button>
        </div>
      )}
      {showReportOptions && (
        <div
          className="fixed inset-0 z-[15000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setShowReportOptions(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-options-title"
            className="w-full max-w-xl overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#dce2ea] px-5 py-4">
              <h2 id="report-options-title" className="text-lg font-semibold text-[#202b38]">
                Select Report Options
              </h2>
              <button
                aria-label="Close report options"
                onClick={() => setShowReportOptions(false)}
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={22} />
              </button>
            </header>
            <div className="grid grid-cols-1 gap-x-6 gap-y-1 p-5 sm:grid-cols-2">
              {reportFieldLabels.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-[#334155] hover:bg-[#f1f5f9]"
                >
                  <input
                    type="checkbox"
                    checked={reportOptions[key]}
                    onChange={(event) =>
                      setReportOptions((current) => ({ ...current, [key]: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[#47698c]"
                  />
                  {label}
                </label>
              ))}
            </div>
            <footer className="flex justify-end border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-4">
              <button
                onClick={() => {
                  setShowReportOptions(false);
                  setShowReportPreview(true);
                  if (reportIntent === "excel") setTimeout(downloadExcel, 0);
                }}
                className="rounded-md bg-[#47698c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Generate Report
              </button>
            </footer>
          </section>
        </div>
      )}
      {showReportPreview && (
        <div
          className="fixed inset-0 z-[15000] grid place-items-center bg-slate-950/55 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setShowReportPreview(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-preview-title"
            className="flex max-h-[92vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-[#dce2ea] px-5 py-4">
              <h2 id="report-preview-title" className="text-lg font-semibold text-[#202b38]">
                Preview
              </h2>
              <button
                aria-label="Close report preview"
                onClick={() => setShowReportPreview(false)}
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div
              className="min-h-0 flex-1 overflow-auto p-6"
              dangerouslySetInnerHTML={{ __html: `<style>${reportStyles}</style>${reportHtml()}` }}
            />
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-3">
              <button
                onClick={() => openReportWindow(false)}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Open PDF
              </button>
              <button
                onClick={printReport}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Print
              </button>
              <button
                onClick={printReport}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Save PDF
              </button>
              {/* <button
                onClick={emailReport}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Email PDF
              </button> */}
              <button
                onClick={() => setShowReportPreview(false)}
                className="rounded-md bg-[#47698c] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
      {showEntry && (
        <TransactionEntryModal
          kind={kind}
          onClose={() => {
            setShowEntry(false);
            void load();
          }}
        />
      )}
    </main>
  );
}
