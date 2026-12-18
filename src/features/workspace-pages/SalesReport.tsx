"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
  MoreVertical,
  Plus,
  Printer,
  Search,
  Settings,
  Share2,
  X,
} from "lucide-react";
import { downloadExcelWorkbook } from "@/lib/excelExport";

type ReportInvoice = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  createdAt?: string;
  payload: Record<string, unknown>;
};
type ReportBusiness = { id: string; firms?: { id: string; name: string }[] };
type ReportUser = { id: string; name: string; email?: string };
const isoDate = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
const formatDate = (value: unknown) => {
  const date = new Date(`${String(value || "").slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB");
};
const amount = (value: unknown) => Number(value || 0);
const money = (value: unknown) =>
  `₹ ${amount(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function SalesReport({ kind = "sale" }: { kind?: "sale" | "purchase" }) {
  const isPurchase = kind === "purchase";
  const resource = isPurchase ? "purchase-bills" : "sale-invoices";
  const reportTitle = isPurchase ? "Purchase" : "Sale";
  const addLabel = isPurchase ? "Add Purchase" : "Add Sale";
  const router = useRouter();
  const [business, setBusiness] = useState<ReportBusiness | null>(null);
  const [invoices, setInvoices] = useState<ReportInvoice[]>([]);
  const [users, setUsers] = useState<ReportUser[]>([]);
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState(() => {
    const now = new Date();
    return isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  });
  const [firmId, setFirmId] = useState("all");
  const [userId, setUserId] = useState("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuId, setMenuId] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/v1/businesses");
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load business data.");
        const current = result.data?.[0] as ReportBusiness | undefined;
        if (!current || !active) return;
        setBusiness(current);
        const [invoiceResponse, userResponse] = await Promise.all([
          fetch(`/api/v1/${resource}?businessId=${encodeURIComponent(current.id)}`),
          fetch(`/api/v1/businesses/${encodeURIComponent(current.id)}/users`),
        ]);
        const [invoiceResult, userResult] = await Promise.all([
          invoiceResponse.json(),
          userResponse.json(),
        ]);
        if (!invoiceResponse.ok)
          throw new Error(invoiceResult.error || `Could not load ${reportTitle.toLowerCase()}.`);
        if (!active) return;
        setInvoices(
          (invoiceResult.data || []).filter((row: ReportInvoice) => row.status === "ACTIVE"),
        );
        setUsers(userResponse.ok ? userResult.data || [] : []);
      } catch (cause) {
        if (active)
          setError(cause instanceof Error ? cause.message : "Could not load the sales report.");
      }
    })();
    return () => {
      active = false;
    };
  }, [resource, reportTitle]);

  const visible = useMemo(
    () =>
      invoices
        .filter((row) => {
          const p = row.payload;
          const rawDate = String(p.date || row.createdAt || "").slice(0, 10);
          if (rawDate && (rawDate < startDate || rawDate > endDate)) return false;
          if (firmId !== "all" && row.firmId !== firmId) return false;
          if (userId !== "all" && String(p.createdByUserId || "") !== userId) return false;
          const text =
            `${p.invoiceNo || row.title} ${p.party || p.partyName || ""} ${p.transactionType || "Sale"} ${p.paymentMode || p.paymentType || "Cash"}`.toLowerCase();
          return text.includes(query.toLowerCase());
        })
        .sort((a, b) => String(a.payload.date || "").localeCompare(String(b.payload.date || ""))),
    [invoices, startDate, endDate, firmId, userId, query],
  );

  const totals = useMemo(
    () =>
      visible.reduce(
        (sum, row) => {
          const total = amount(row.payload.total);
          const paid = amount(
            row.payload.paid ?? (row.payload.paymentStatus === "Paid" ? total : 0),
          );
          return {
            total: sum.total + total,
            received: sum.received + paid,
            balance: sum.balance + amount(row.payload.due ?? Math.max(0, total - paid)),
          };
        },
        { total: 0, received: 0, balance: 0 },
      ),
    [visible],
  );

  function applyPeriod(value: string) {
    setPeriod(value);
    const now = new Date();
    if (value === "Custom") return;
    if (value === "Today") {
      setStartDate(isoDate(now));
      setEndDate(isoDate(now));
    }
    if (value === "This Month") {
      setStartDate(isoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    }
    if (value === "Last Month") {
      setStartDate(isoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setEndDate(isoDate(new Date(now.getFullYear(), now.getMonth(), 0)));
    }
    if (value === "This Year") {
      setStartDate(isoDate(new Date(now.getFullYear(), 0, 1)));
      setEndDate(isoDate(new Date(now.getFullYear(), 11, 31)));
    }
  }

  function downloadCsv() {
    const headings = [
      "Date",
      "Invoice no",
      "Party Name",
      "Transaction",
      "Payment Type",
      "Amount",
      "Balance",
    ];
    const lines = visible.map((row) => {
      const p = row.payload;
      const total = amount(p.total);
      const paid = amount(p.paid ?? (p.paymentStatus === "Paid" ? total : 0));
      return [
        formatDate(p.date || row.createdAt),
        p.invoiceNo || row.title,
        p.party || p.partyName || "",
        p.transactionType || "Sale",
        p.paymentMode || p.paymentType || "Cash",
        total,
        amount(p.due ?? Math.max(0, total - paid)),
      ];
    });
    downloadExcelWorkbook("sales-report", {
      headers: headings,
      rows: lines,
      sheetName: "Sales Report",
    });
  }

  async function shareInvoice(row: ReportInvoice) {
    const url = `${window.location.origin}/workspace/${resource}/${encodeURIComponent(row.id)}/preview`;
    if (navigator.share)
      await navigator.share({
        title: `${isPurchase ? "Purchase Bill" : "Sale Invoice"} ${row.payload.invoiceNo || row.title}`,
        url,
      });
    else if (navigator.clipboard) await navigator.clipboard.writeText(url);
  }
  const tableHeadings = isPurchase
    ? ["Date", "Bill no.", "Supplier Name", "Transaction", "Payment Type", "Amount", "Balance"]
    : ["Date", "Invoice no.", "Party Name", "Transaction", "Payment Type", "Amount", "Balance"];

  return (
    <div
      data-report-kind={kind}
      className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] p-3 text-[#202b38]"
    >
      <header className="flex shrink-0 items-center justify-between px-1 pb-3">
        <div>
          <h1 className="m-0 text-lg font-semibold">{reportTitle}</h1>
          <p className="mt-0.5 text-sm text-[#64748b]">Reports › {reportTitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push(`/workspace/${resource}`)}
            className="flex h-9 items-center gap-2 rounded-md bg-[#47698c] px-3.5 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
          >
            <Plus size={16} />
            {addLabel}
          </button>
          <button
            title="Report settings"
            onClick={() => setSettingsOpen((open) => !open)}
            className="grid h-9 w-9 place-items-center rounded-md border border-[#dce2ea] bg-white text-[#64748b] hover:bg-[#f8fafc]"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>
      <section className="mb-3 flex min-h-[56px] shrink-0 flex-wrap items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 py-2 text-sm">
        <span className="mr-1 font-semibold text-[#334155]">Filter by</span>
        <CustomSelect
          value={period}
          onChange={(event) => applyPeriod(event.target.value)}
          className="h-8 rounded border border-[#dce2ea] bg-white px-2.5 text-sm outline-none"
        >
          <option>Today</option>
          <option>This Month</option>
          <option>Last Month</option>
          <option>This Year</option>
          <option>Custom</option>
        </CustomSelect>
        <span className="flex h-8 items-center gap-2 rounded border border-[#dce2ea] bg-white px-2">
          <CalendarDays size={14} className="text-[#64748b]" />
          <input
            aria-label="Start date"
            type="date"
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              setPeriod("Custom");
            }}
            className="w-[118px] bg-transparent text-xs outline-none"
          />
          <span className="text-xs text-[#64748b]">To</span>
          <input
            aria-label="End date"
            type="date"
            value={endDate}
            onChange={(event) => {
              setEndDate(event.target.value);
              setPeriod("Custom");
            }}
            className="w-[118px] bg-transparent text-xs outline-none"
          />
        </span>
        <CustomSelect
          aria-label="Firm"
          value={firmId}
          onChange={(event) => setFirmId(event.target.value)}
          className="h-8 min-w-[112px] rounded border border-[#dce2ea] bg-white px-2 text-sm outline-none"
        >
          <option value="all">All Firms</option>
          {business?.firms?.map((firm) => (
            <option key={firm.id} value={firm.id}>
              {firm.name}
            </option>
          ))}
        </CustomSelect>
        <CustomSelect
          aria-label="User"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          className="h-8 min-w-[112px] rounded border border-[#dce2ea] bg-white px-2 text-sm outline-none"
        >
          <option value="all">All Users</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </CustomSelect>
      </section>
      <section className="grid min-h-[96px] shrink-0 grid-cols-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm sm:grid-cols-3">
        <div className="border-b border-[#dce2ea] p-4 sm:border-b-0 sm:border-r">
          <p className="m-0 text-sm text-[#64748b]">
            {isPurchase ? "Total Purchase Amount" : "Total Sales"}
          </p>
          <p className="mt-1 text-xl font-semibold text-[#202b38]">{money(totals.total)}</p>
        </div>
        <div className="border-b border-[#dce2ea] p-4 sm:border-b-0 sm:border-r">
          <p className="m-0 text-sm text-[#64748b]">{isPurchase ? "Paid" : "Received"}</p>
          <p className="mt-1 text-xl font-semibold text-[#202b38]">{money(totals.received)}</p>
        </div>
        <div className="p-4">
          <p className="m-0 text-sm text-[#64748b]">{isPurchase ? "Unpaid" : "Balance"}</p>
          <p className="mt-1 text-xl font-semibold text-[#202b38]">{money(totals.balance)}</p>
        </div>
      </section>
      <section className="flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
        <div className="flex h-[56px] shrink-0 items-center justify-between border-b px-4">
          <h2 className="m-0 text-base font-semibold">Transactions</h2>
          <div className="flex items-center gap-2 text-[#75849a]">
            {searchOpen && (
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search transactions"
                className="h-8 w-56 rounded border border-slate-200 px-2 text-sm outline-none"
              />
            )}
            <button
              aria-label="Search transactions"
              onClick={() => {
                setSearchOpen((open) => !open);
                setQuery("");
              }}
              className="grid h-8 w-8 place-items-center rounded hover:bg-slate-100"
            >
              <Search size={19} />
            </button>
            <button
              aria-label="Chart"
              className="grid h-8 w-8 place-items-center rounded hover:bg-slate-100"
            >
              <BarChart3 size={19} />
            </button>
            <button
              aria-label="Export to Excel"
              onClick={downloadCsv}
              className="grid h-8 w-8 place-items-center rounded text-emerald-600 hover:bg-emerald-50"
            >
              <FileSpreadsheet size={18} />
            </button>
            <button
              aria-label="Print report"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded hover:bg-slate-100"
            >
              <Printer size={19} />
            </button>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="m-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#f7f8fa] text-xs text-[#66758a]">
              <tr>
                {[...tableHeadings].map((title) => (
                  <th
                    key={title}
                    className="border-b border-r border-[#e3e5e8] px-3 py-3 font-medium"
                  >
                    {title}
                  </th>
                ))}
                <th className="w-[110px] border-b px-3 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => {
                const p = row.payload;
                const total = amount(p.total);
                const paid = amount(p.paid ?? (p.paymentStatus === "Paid" ? total : 0));
                const balance = amount(p.due ?? Math.max(0, total - paid));
                const preview = `/workspace/${resource}/${encodeURIComponent(row.id)}/preview`;
                return (
                  <tr
                    key={row.id}
                    className={`h-[48px] border-b border-slate-100 ${index % 2 ? "bg-[#f3f5f8]" : "bg-white"} hover:bg-[#eef3f8]`}
                  >
                    <td className="border-r px-3 py-3">{formatDate(p.date || row.createdAt)}</td>
                    <td className="border-r px-3 py-3">{String(p.invoiceNo || row.title)}</td>
                    <td className="border-r px-3 py-3">{String(p.party || p.partyName || "—")}</td>
                    <td className="border-r px-3 py-3">
                      {String(p.transactionType || (isPurchase ? "Purchase" : "Sale"))}
                    </td>
                    <td className="border-r px-3 py-3">
                      {String(p.paymentMode || p.paymentType || "Cash")}
                    </td>
                    <td className="border-r px-3 py-3 text-right">{money(total)}</td>
                    <td className="border-r px-3 py-3 text-right">{money(balance)}</td>
                    <td data-sale-report-row className="relative px-2 py-2">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          aria-label="Print invoice"
                          onClick={() => window.open(preview, "_blank")}
                          className="text-[#75849a] hover:text-[#47698c]"
                        >
                          <Printer size={17} />
                        </button>
                        <button
                          aria-label="Share invoice"
                          onClick={() => void shareInvoice(row)}
                          className="text-[#75849a] hover:text-[#47698c]"
                        >
                          <Share2 size={17} />
                        </button>
                        <button
                          aria-label="More invoice actions"
                          aria-expanded={menuId === row.id}
                          onClick={() => setMenuId((current) => (current === row.id ? "" : row.id))}
                          className="grid h-7 w-7 place-items-center rounded text-[#75849a] hover:bg-white"
                        >
                          <MoreVertical size={17} />
                        </button>
                      </div>
                      {menuId === row.id && (
                        <div
                          data-sale-report-row
                          className="absolute right-2 top-9 z-30 w-40 rounded-lg bg-white py-1 shadow-xl ring-1 ring-black/10"
                        >
                          <button
                            onClick={() => router.push(preview)}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                          >
                            View {isPurchase ? "Bill" : "Invoice"}
                          </button>
                          <button
                            onClick={() => {
                              setMenuId("");
                              void shareInvoice(row);
                            }}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                          >
                            Share
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!visible.length && (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-sm text-[#6285a8]">
                    No {isPurchase ? "purchase bills" : "sale invoices"} for this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {settingsOpen && (
          <div className="absolute right-6 top-[145px] z-40 w-64 rounded-lg bg-white p-4 shadow-xl ring-1 ring-black/10">
            <div className="mb-3 flex items-center justify-between font-semibold">
              Report Settings
              <button aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <p className="m-0 text-xs text-slate-500">
              Choose the date, firm and user filters above to update this report.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
