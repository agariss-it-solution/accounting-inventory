"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import AmountText from "@/components/ui/AmountText";

import { useEffect, useMemo, useState } from "react";
import {
  CirclePlus,
  Download,
  MoreVertical,
  Printer,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";
import { useToast } from "@/components/ui/ToastProvider";
import { downloadExcelWorkbook } from "@/lib/excelExport";
import FirstUseEmptyState from "@/components/ui/FirstUseEmptyState";

type Business = { id: string; firms?: { id: string; name: string }[] };
type Row = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
type ReturnLine = {
  name: string;
  qty: number;
  returnQty: number;
  unit: string;
  price: number;
  discount: number;
  discountPercent: number;
  tax: number;
  selected: boolean;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const money = (value: unknown) => (
  <AmountText
    value={value}
    formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
  />
);
const date = (value: unknown) => {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "—";
};

function CreditNotePicker({
  business,
  onClose,
  onSaved,
}: {
  business: Business;
  onClose: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<Row | null>(null);
  const [items, setItems] = useState<ReturnLine[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`/api/v1/sale-invoices?businessId=${encodeURIComponent(business.id)}`)
      .then((r) => r.json())
      .then((result) =>
        setInvoices((result.data || []).filter((row: Row) => row.status === "ACTIVE")),
      )
      .catch(() => setError("Could not load sale invoices."));
  }, [business.id]);
  const visible = invoices.filter((row) =>
    `${row.title} ${row.payload.party || ""} ${row.payload.invoiceNo || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const choose = (row: Row) => {
    setSource(row);
    setItems(
      (Array.isArray(row.payload.items) ? row.payload.items : [])
        .map((entry) => {
          const item = entry as Record<string, unknown>;
          const linkedItem = item.item && typeof item.item === "object"
            ? (item.item as Record<string, unknown>)
            : {};
          const itemName = String(
            item.name || item.itemName || item.title || linkedItem.name || linkedItem.title || "",
          ).trim();
          return {
            name: itemName,
            qty: Number(item.qty || 0),
            returnQty: Number(item.qty || 0),
            unit: String(item.unit || "NONE"),
            price: Number(item.price || 0),
            discount: Number(item.discount || 0),
            discountPercent: Number(item.discountPercent || 0),
            tax: Number(item.tax || 0),
            selected: Boolean(itemName) && Number(item.qty || 0) > 0,
          };
        })
        .filter((item) => item.name),
    );
  };
  const save = async () => {
    if (!source) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/transactions/${source.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          resource: "sale-invoices",
          action: "convert-return",
          reason,
          items: items
            .filter((item) => item.selected && item.returnQty > 0)
            .map(({ returnQty, selected: _selected, ...item }) => ({ ...item, qty: returnQty })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create credit note.");
      onSaved();
      router.push(`/workspace/sale-returns/${result.data.id}/preview`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create credit note.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-[12000] grid place-items-center bg-black/45 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="flex h-[min(640px,calc(100vh-32px))] w-full max-w-[1120px] flex-col overflow-hidden rounded-md bg-[#f3f5f8] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-[#dce2ea] bg-white px-5 py-3">
          <div>
            <h2 className="text-base font-semibold text-[#202b38]">Add Credit Note</h2>
            <p className="mt-0.5 text-xs text-[#64748b]">
              Sale › Sale Return / Credit Note › Add Credit Note
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-xl text-[#71839a] hover:text-[#202b38]"
          >
            <X size={18} />
          </button>
        </header>
        <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[310px_minmax(0,1fr)]">
          <aside className="flex min-h-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="border-b border-[#dce2ea] p-3">
              <h3 className="text-sm font-semibold">Select invoice</h3>
              <label className="mt-2 flex h-8 items-center rounded border border-[#dce2ea] px-2">
                <Search size={14} className="text-[#71839a]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search invoice or customer"
                  className="w-full border-0 px-2 text-xs outline-none"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#f1f3f6] text-[#526b89]">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">INVOICE</th>
                    <th className="px-3 py-2 text-left font-medium">CUSTOMER</th>
                    <th className="px-3 py-2 text-right font-medium">AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => choose(row)}
                      className={`cursor-pointer border-t border-[#e6ebf1] hover:bg-[#f7faff] ${source?.id === row.id ? "bg-[#eef3f8] shadow-[inset_2px_0_0_#47698c]" : ""}`}
                    >
                      <td className="px-3 py-2.5 text-[#47698c]">
                        {String(row.payload.invoiceNo || row.title)}
                      </td>
                      <td className="px-3 py-2.5">{String(row.payload.party || "Cash Sale")}</td>
                      <td className="px-3 py-2.5 text-right">{money(row.payload.total)}</td>
                    </tr>
                  ))}
                  {!visible.length && (
                    <tr>
                      <td colSpan={3} className="p-8 text-center text-[#71839a]">
                        No sale invoice found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </aside>
          <section className="flex min-h-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <header className="shrink-0 border-b border-[#dce2ea] px-4 py-3">
              <h3 className="text-sm font-semibold">Add Credit Note</h3>
              {source && (
                <p className="mt-0.5 text-xs text-[#64748b]">
                  {String(source.payload.party || "Cash Sale")} · Invoice{" "}
                  {String(source.payload.invoiceNo || source.title)}
                </p>
              )}
            </header>
            {error && <p className="px-4 pt-3 text-sm text-red-600">{error}</p>}
            {source ? (
              <>
                <div className="min-h-0 flex-1 overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-[#f1f3f6] text-xs text-[#526b89]">
                      <tr>
                        <th className="w-8 px-3 py-2" />
                        <th className="px-3 py-2 text-left font-medium">ITEM</th>
                        <th className="px-3 py-2 text-right font-medium">SOLD</th>
                        <th className="px-3 py-2 text-right font-medium">RETURN QTY</th>
                        <th className="px-3 py-2 text-right font-medium">PRICE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => (
                        <tr key={`${item.name}-${index}`} className="border-t border-[#e6ebf1]">
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(e) =>
                                setItems((current) =>
                                  current.map((line, lineIndex) =>
                                    lineIndex === index
                                      ? { ...line, selected: e.target.checked }
                                      : line,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <b className="font-medium">{item.name}</b>
                            <span className="ml-2 text-xs text-slate-400">{item.unit}</span>
                          </td>
                          <td className="px-3 py-2.5 text-right">{item.qty}</td>
                          <td className="px-3 py-2.5 text-right">
                            <input
                              type="number"
                              min="0"
                              max={item.qty}
                              value={item.returnQty}
                              onChange={(e) =>
                                setItems((current) =>
                                  current.map((line, lineIndex) =>
                                    lineIndex === index
                                      ? {
                                          ...line,
                                          returnQty: Math.max(
                                            0,
                                            Math.min(line.qty, Number(e.target.value || 0)),
                                          ),
                                        }
                                      : line,
                                  ),
                                )
                              }
                              className="h-7 w-20 rounded border border-[#dce2ea] px-2 text-right text-sm outline-none focus:border-[#47698c]"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right">{money(item.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <label className="shrink-0 border-t border-[#dce2ea] px-4 py-3 text-xs font-medium text-[#344b68]">
                  Reason
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-1 block h-8 w-full rounded border border-[#dce2ea] px-2.5 text-sm font-normal outline-none focus:border-[#47698c]"
                    placeholder="e.g. Damaged item"
                  />
                </label>
              </>
            ) : (
              <div className="grid min-h-0 flex-1 place-items-center text-center text-sm text-[#71839a]">
                Select an invoice to choose returned items.
              </div>
            )}
          </section>
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-[#dce2ea] bg-white px-4 py-3">
          <button
            onClick={onClose}
            className="h-8 rounded border border-[#dce2ea] px-3 text-xs font-medium text-[#344b68]"
          >
            Cancel
          </button>
          <button
            disabled={busy || !items.some((item) => item.selected && item.returnQty > 0)}
            onClick={() => void save()}
            className="h-8 rounded bg-[#47698c] px-3 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save Credit Note"}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default function SaleReturnsPage() {
  const router = useRouter();
  const { settings } = useBusinessName();
  const { confirm } = useToast();
  const now = new Date();
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(() =>
    iso(new Date(now.getFullYear(), now.getMonth(), 1)),
  );
  const [endDate, setEndDate] = useState(() =>
    iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  );
  const [showEntry, setShowEntry] = useState(false);
  const [menuId, setMenuId] = useState("");
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-sale-return-menu]")) return;
      setMenuId("");
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [error, setError] = useState("");
  const load = async (current?: Business | null) => {
    const active = current || business;
    if (!active) return;
    const response = await fetch(
      `/api/v1/sale-returns?businessId=${encodeURIComponent(active.id)}`,
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load credit notes.");
    setRecords((result.data || []).filter((row: Row) => row.status === "ACTIVE"));
  };
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((r) => r.json())
      .then(async (result) => {
        const current = result.data?.[0] as Business | undefined;
        if (!current) return;
        setBusiness(current);
        await load(current);
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load credit notes."),
      );
  }, []);
  const selectPeriod = (value: string) => {
    setPeriod(value);
    const today = new Date();
    let start = new Date(today.getFullYear(), today.getMonth(), 1);
    let end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    if (value === "Today") start = end = today;
    if (value === "Last Month") {
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
    }
    if (value === "This Quarter") {
      start = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1);
      end = new Date(today.getFullYear(), start.getMonth() + 3, 0);
    }
    if (value === "This Year") {
      start = new Date(today.getFullYear(), 0, 1);
      end = new Date(today.getFullYear(), 11, 31);
    }
    if (value !== "Custom") {
      setStartDate(iso(start));
      setEndDate(iso(end));
    }
  };
  const visible = useMemo(
    () =>
      records.filter((record) => {
        const p = record.payload;
        return (
          String(p.date || "") >= startDate &&
          String(p.date || "") <= endDate &&
          `${record.title} ${p.invoiceNo || ""} ${p.party || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [records, startDate, endDate, query],
  );
  const total = visible.reduce((sum, record) => sum + Number(record.payload.total || 0), 0);
  const balance = visible.reduce((sum, record) => sum + Number(record.payload.due ?? 0), 0);
  const removeConfirmed = async (record: Row) => {
    if (!business) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/sale-returns/${record.id}?businessId=${encodeURIComponent(business.id)}`,
      { method: "DELETE" },
    );
    if (!response.ok) return setError("Could not delete credit note.");
    setMenuId("");
    await load();
  };
  const remove = (record: Row) =>
    confirm("Delete this credit note?", "Delete", () => void removeConfirmed(record));
  const exportCsv = () => {
    downloadExcelWorkbook("credit-notes", {
      sheetName: "Credit Notes",
      headers: ["Date", "Ref No.", "Party", "Type", "Total", "Balance"],
      rows: visible.map((record) => [
        String(record.payload.date || ""),
        String(record.payload.invoiceNo || record.title),
        String(record.payload.party || ""),
        "Credit Note",
        Number(record.payload.total || 0),
        Number(record.payload.due ?? 0),
      ]),
    });
  };
  return (
    <main className="flex min-h-[calc(100vh-72px)] flex-col bg-[#e7edf5] p-3 text-[#173659]">
      <section className="mb-3 flex flex-wrap items-center justify-between gap-4 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <CustomSelect
            value={period}
            onChange={(e) => selectPeriod(e.target.value)}
            className="border-0 bg-transparent text-xl font-semibold outline-none"
          >
            <option>Today</option>
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Quarter</option>
            <option>This Year</option>
            <option>Financial Year</option>
            <option>Custom</option>
          </CustomSelect>
          <div className="flex h-9 items-center overflow-hidden rounded border border-[#d0d0d0] text-sm">
            <span className="h-full bg-[#a9a9a9] px-3 py-2 font-semibold text-white">Between</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPeriod("Custom");
                setStartDate(e.target.value);
              }}
              className="w-[128px] px-2 outline-none"
            />
            <span className="text-slate-600">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPeriod("Custom");
                setEndDate(e.target.value);
              }}
              className="w-[128px] px-2 outline-none"
            />
          </div>
        </div>
        <div className="flex gap-5 pr-1 text-center text-[11px]">
          <button onClick={exportCsv} className="flex flex-col items-center gap-0.5">
            <Download size={19} />
            Excel Report
          </button>
          <button onClick={() => window.print()} className="flex flex-col items-center gap-0.5">
            <Printer size={19} />
            Print
          </button>
        </div>
      </section>
      <section className="relative min-h-[520px] flex-1 bg-white">
        <div className="flex items-center justify-between px-3 py-3">
          <label className="flex h-9 w-[265px] items-center gap-2 border border-[#d2d2d2] px-3 text-sm text-slate-400">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full border-0 outline-none"
            />
          </label>
          <button
            onClick={() => setShowEntry(true)}
            className="flex h-9 items-center gap-2 rounded-xl bg-[#47698c] px-4 text-sm font-semibold text-white shadow"
          >
            <CirclePlus size={18} />
            Add Credit Note
          </button>
        </div>
        {error && <p className="px-4 text-sm text-red-600">{error}</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-sm">
            <thead className="bg-[#f8f9fb] text-xs text-[#657080]">
              <tr>
                {[
                  "#",
                  "DATE",
                  "REF NO.",
                  "PARTY NAME",
                  "CATEGORY NAME",
                  "TYPE",
                  "TOTAL",
                  "RECEIVED/PAID",
                  "BALANCE",
                  "PRINT / SHARE",
                  "",
                ].map((heading, index) => (
                  <th
                    key={`${heading}-${index}`}
                    className="border border-[#d9dee6] px-3 py-4 text-left font-semibold"
                  >
                    <span className="flex items-center justify-between gap-2">
                      {heading}
                      {heading && !["#", "PRINT / SHARE"].includes(heading) && (
                        <SlidersHorizontal size={14} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((record, index) => (
                <tr key={record.id} className="hover:bg-blue-50">
                  <td className="border border-[#e1e5ea] px-3 py-3.5">{index + 1}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">{date(record.payload.date)}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">{String(record.payload.invoiceNo || record.title)}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">{String(record.payload.party || "-")}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">{String(record.payload.category || "")}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">Credit Note</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5 text-right">{money(record.payload.total)}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5 text-right">{money(record.payload.paid)}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5 text-right">{money(record.payload.due ?? 0)}</td>
                  <td className="border border-[#e1e5ea] px-3 py-3.5">
                    <span className="flex gap-4">
                      <button
                        onClick={() =>
                          window.open(`/workspace/sale-returns/${record.id}/preview`, "_blank")
                        }
                      >
                        <Printer size={20} />
                      </button>
                      <button
                        onClick={() => router.push(`/workspace/sale-returns/${record.id}/preview`)}
                      >
                        <Share2 size={20} />
                      </button>
                    </span>
                  </td>
                  <td data-sale-return-menu className="relative border border-[#e1e5ea] px-3 py-3.5">
                    <button onClick={() => setMenuId(menuId === record.id ? "" : record.id)}>
                      <MoreVertical size={18} />
                    </button>
                    {menuId === record.id && (
                      <div className="absolute right-2 top-10 z-30 w-52 rounded-xl bg-white py-2 shadow-xl ring-1 ring-black/5">
                        <button
                          className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                          onClick={() =>
                            router.push(`/workspace/sale-returns/${record.id}/preview`)
                          }
                        >
                          View / Edit
                        </button>
                        <button
                          className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                          onClick={() =>
                            window.open(`/workspace/sale-returns/${record.id}/preview`, "_blank")
                          }
                        >
                          Open PDF
                        </button>
                        <button
                          className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                          onClick={() => window.print()}
                        >
                          Print
                        </button>
                        <button
                          className="block w-full px-5 py-2 text-left text-red-600 hover:bg-red-50"
                          onClick={() => void remove(record)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={11} className="p-0">
                    <FirstUseEmptyState
                      title="Create your first credit note"
                      description="Select an original sale invoice and record returned items or a credit adjustment."
                      actionLabel="Add Credit Note"
                      onAction={() => setShowEntry(true)}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="absolute inset-x-0 bottom-0 flex justify-between border-t bg-white px-2 py-3 text-lg">
          Total Amount: <span className="text-[#00a99d]">{money(total)}</span>
          <span>
            Balance: <span className="text-[#00a99d]">{money(balance)}</span>
          </span>
        </footer>
      </section>
      {showEntry && business && (
        <CreditNotePicker
          business={business}
          onClose={() => setShowEntry(false)}
          onSaved={() => {
            setShowEntry(false);
            void load();
          }}
        />
      )}
    </main>
  );
}
