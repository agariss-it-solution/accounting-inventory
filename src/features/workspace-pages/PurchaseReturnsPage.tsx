"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CirclePlus,
  Download,
  MoreVertical,
  Printer,
  Search,
  Share2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import AmountText from "@/components/ui/AmountText";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";
import { downloadExcelWorkbook } from "@/lib/excelExport";
import FirstUseEmptyState from "@/components/ui/FirstUseEmptyState";
import { HistoryDialog, type HistoryEvent } from "@/components/ui/HistoryDialog";
import { useToast } from "@/components/ui/ToastProvider";

type Business = { id: string; firms?: { id: string; name: string }[] };
type RecordRow = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
const isoDate = (value: Date) => value.toISOString().slice(0, 10);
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

export default function PurchaseReturnsPage() {
  const router = useRouter();
  const { settings } = useBusinessName();
  const { confirm } = useToast();
  const now = new Date();
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [itemCategories, setItemCategories] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(() =>
    isoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
  );
  const [endDate, setEndDate] = useState(() =>
    isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  );
  const [showEntry, setShowEntry] = useState(false);
  const [menuId, setMenuId] = useState("");
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, openUp: false });
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-purchase-return-menu]")) return;
      setMenuId("");
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [editingRecord, setEditingRecord] = useState<RecordRow | null>(null);
  const [historyEvents, setHistoryEvents] = useState<HistoryEvent[] | null>(null);
  const [error, setError] = useState("");

  function selectPeriod(value: string) {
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
    if (value === "Financial Year") {
      const financialYearStart =
        today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear();
      start = new Date(financialYearStart, 3, 1);
      end = new Date(financialYearStart + 1, 2, 31);
    }
    if (value !== "Custom") {
      setStartDate(isoDate(start));
      setEndDate(isoDate(end));
    }
  }

  async function load(current?: Business | null) {
    const active = current || business;
    if (!active) return;
    const query = `businessId=${encodeURIComponent(active.id)}`;
    const [response, itemsResponse] = await Promise.all([
      fetch(`/api/v1/purchase-returns?${query}`),
      fetch(`/api/v1/items?${query}`),
    ]);
    const [result, itemsResult] = await Promise.all([response.json(), itemsResponse.json()]);
    if (!response.ok) throw new Error(result.error || "Could not load debit notes.");
    setRecords((result.data || []).filter((row: RecordRow) => row.status === "ACTIVE"));
    if (itemsResponse.ok) {
      const categoryByName: Record<string, string> = {};
      for (const item of itemsResult.data || []) {
        const category = String(item.payload?.category || "").trim();
        if (category) categoryByName[String(item.title || "").trim().toLowerCase()] = category;
      }
      setItemCategories(categoryByName);
    }
  }
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then(async (result) => {
        const current = result.data?.[0] as Business | undefined;
        if (!current) return;
        setBusiness(current);
        await load(current);
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load debit notes."),
      );
  }, []);

  const visible = useMemo(
    () =>
      records.filter((record) => {
        const payload = record.payload;
        const recordDate = String(payload.date || "");
        return (
          recordDate >= startDate &&
          recordDate <= endDate &&
          `${record.title} ${payload.invoiceNo || ""} ${payload.party || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [records, startDate, endDate, query],
  );
  const total = visible.reduce((sum, record) => sum + Number(record.payload.total || 0), 0);
  const balance = visible.reduce(
    (sum, record) => sum + Number(record.payload.due ?? record.payload.total ?? 0),
    0,
  );
  function exportCsv() {
    downloadExcelWorkbook("debit-notes", {
      sheetName: "Debit Notes",
      headers: ["Date", "Ref No.", "Party", "Type", "Total", "Balance"],
      rows: visible.map((record) => [
        String(record.payload.date || ""),
        String(record.payload.invoiceNo || record.title),
        String(record.payload.party || ""),
        "Debit Note",
        Number(record.payload.total || 0),
        Number(record.payload.due ?? record.payload.total ?? 0),
      ]),
    });
  }
  async function transactionAction(record: RecordRow, action: "duplicate" | "history") {
    if (!business) return;
    try {
      const response = await fetch(`/api/v1/transactions/${record.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: business.id, resource: "purchase-returns", action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete the action.");
      setMenuId("");
      if (action === "history") {
        setHistoryEvents(
          (result.data || []).map((event: { event: string; at: string }, index: number) => ({
            id: `${event.at}-${index}`,
            title: event.event,
            timestamp: new Date(event.at).toLocaleString("en-IN"),
          })),
        );
      } else {
        await load();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not complete the action.");
    }
  }
  async function deleteRecordConfirmed(record: RecordRow) {
    if (!business) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/purchase-returns/${record.id}?businessId=${encodeURIComponent(business.id)}`,
      { method: "DELETE" },
    );
    const result = await response.json();
    if (!response.ok) return setError(result.error || "Could not delete debit note.");
    setMenuId("");
    await load();
  }
  function deleteRecord(record: RecordRow) {
    confirm("Delete this debit note?", "Delete", () => void deleteRecordConfirmed(record));
  }
  function toggleRecordMenu(event: React.MouseEvent<HTMLButtonElement>, recordId: string) {
    if (menuId === recordId) {
      setMenuId("");
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = 6 * 40 + 16;
    const openUp = window.innerHeight - rect.bottom < menuHeight && rect.top > window.innerHeight - rect.bottom;
    setMenuPosition({
      top: openUp ? Math.max(8, rect.top - menuHeight - 4) : Math.min(rect.bottom + 4, window.innerHeight - menuHeight - 8),
      left: Math.max(8, Math.min(window.innerWidth - 216, rect.right - 208)),
      openUp,
    });
    setMenuId(recordId);
  }
  return (
    <main className="flex min-h-[calc(100vh-72px)] flex-col bg-[#e7edf5] p-3 text-[#173659]">
      <section className="mb-3 flex flex-wrap items-center justify-between gap-4 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <CustomSelect
            aria-label="Date period"
            value={period}
            onChange={(event) => selectPeriod(event.target.value)}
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
              aria-label="From date"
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
              aria-label="To date"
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
          <button onClick={exportCsv} className="flex flex-col items-center gap-0.5 text-[#173659]">
            <Download size={19} />
            Excel Report
          </button>
          <button
            onClick={() => window.print()}
            className="flex flex-col items-center gap-0.5 text-[#173659]"
          >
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
            Add Debit Note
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
                    className="border px-3 py-4 text-left font-semibold"
                  >
                    <span className="flex items-center justify-between gap-2">
                      {heading}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((record, index) => {
                const returnItems = Array.isArray(record.payload.items)
                  ? (record.payload.items as Record<string, unknown>[])
                  : [];
                const categoryName = String(record.payload.category || "").trim() ||
                  [...new Set(returnItems.map((line) => {
                    const itemName = String(line.name || line.itemName || line.title || "").trim().toLowerCase();
                    return itemCategories[itemName] || String(line.category || "").trim();
                  }).filter(Boolean))].join(", ");
                return (
                <tr key={record.id} className="border-b hover:bg-blue-50">
                  <td className="px-3 py-4">{index + 1}</td>
                  <td className="px-3 py-4">{date(record.payload.date)}</td>
                  <td className="px-3 py-4">{String(record.payload.invoiceNo || record.title)}</td>
                  <td className="px-3 py-4">{String(record.payload.party || "—")}</td>
                  <td className="px-3 py-4">{categoryName || "—"}</td>
                  <td className="px-3 py-4">Debit Note</td>
                  <td className="px-3 py-4 text-right">{money(record.payload.total)}</td>
                  <td className="px-3 py-4 text-right">{money(record.payload.paid)}</td>
                  <td className="px-3 py-4 text-right">
                    {money(record.payload.due ?? record.payload.total)}
                  </td>
                  <td className="px-3 py-4">
                    <span className="flex gap-4">
                      <button
                        onClick={() =>
                          window.open(`/workspace/purchase-returns/${record.id}/preview`, "_blank")
                        }
                      >
                        <Printer size={20} />
                      </button>
                      <button
                        onClick={() =>
                          router.push(`/workspace/purchase-returns/${record.id}/preview`)
                        }
                      >
                        <Share2 size={20} />
                      </button>
                    </span>
                  </td>
                  <td data-purchase-return-menu className="relative px-3 py-4">
                    <button onClick={(event) => toggleRecordMenu(event, record.id)}>
                      <MoreVertical size={18} />
                    </button>
                  </td>
                </tr>
              );})}
              {!visible.length && (
                <tr>
                  <td colSpan={11} className="p-0">
                    <FirstUseEmptyState
                      title="Create your first debit note"
                      description="Add a purchase return to record returned items and keep supplier balances accurate."
                      actionLabel="Add Debit Note"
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
      {showEntry && (
        <TransactionEntryModal
          kind="purchase-return"
          onClose={() => {
            setShowEntry(false);
            void load();
          }}
        />
      )}
      {editingRecord && (
        <TransactionEntryModal
          kind="purchase-return"
          existingRecord={editingRecord}
          onClose={() => {
            setEditingRecord(null);
            void load();
          }}
        />
      )}
      <HistoryDialog
        open={historyEvents !== null}
        subtitle="Debit note activity"
        events={historyEvents || []}
        onClose={() => setHistoryEvents(null)}
      />
      {menuId && typeof document !== "undefined" &&
        createPortal(
          <div
            data-purchase-return-menu
            className="fixed z-[15000] max-h-[calc(100vh-16px)] w-52 overflow-y-auto rounded-xl bg-white py-2 shadow-xl ring-1 ring-black/5"
            style={{ top: menuPosition.top, left: menuPosition.left }}
          >
            {records.filter((record) => record.id === menuId).map((record) => (
              <div key={record.id}>
                <button className="block w-full px-5 py-2 text-left hover:bg-slate-50" onClick={() => { setEditingRecord(record); setMenuId(""); }}>View / Edit</button>
                <button className="block w-full px-5 py-2 text-left hover:bg-slate-50" onClick={() => window.open(`/workspace/purchase-returns/${record.id}/preview`, "_blank")}>Open PDF</button>
                <button className="block w-full px-5 py-2 text-left hover:bg-slate-50" onClick={() => window.open(`/workspace/purchase-returns/${record.id}/preview`, "_blank")}>Print</button>
                <button className="block w-full px-5 py-2 text-left text-red-600 hover:bg-red-50" onClick={() => void deleteRecord(record)}>Delete</button>
                <button className="block w-full px-5 py-2 text-left hover:bg-slate-50" onClick={() => void transactionAction(record, "duplicate")}>Duplicate</button>
                <button className="block w-full px-5 py-2 text-left hover:bg-slate-50" onClick={() => void transactionAction(record, "history")}>View History</button>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </main>
  );
}
