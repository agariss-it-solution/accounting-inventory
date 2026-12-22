"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
} from "lucide-react";

interface Transaction {
  id: string;
  type: string;
  referenceNo: string;
  partyName: string;
  itemNames: string[];
  date: string;
  dateISO: string;
  searchableText: string;
  total: number;
  received?: number;
  paid?: number;
  balance?: number;
}

const transactionTypes = [
  ["all", "All Transaction"],
  ["sale", "Sale"],
  ["purchase", "Purchase"],
  ["payment-in", "Payment-In"],
  ["payment-out", "Payment-Out"],
  ["credit-note", "Credit Note"],
  ["debit-note", "Debit Note"],
  ["sale-order", "Sale Order"],
  ["purchase-order", "Purchase Order"],
  ["estimate", "Estimate"],
  ["proforma-invoice", "Proforma Invoice"],
  ["delivery-challan", "Delivery Challan"],
  ["expense", "Expense"],
  ["party-to-party-received", "Party to Party (Received)"],
  ["party-to-party-paid", "Party to Party (Paid)"],
  ["manufacture", "Manufacture"],
  ["sale-fa", "Sale FA"],
  ["purchase-fa", "Purchase FA"],
  ["sale-cancelled", "Sale (Cancelled)"],
  ["journal-entry", "Journal Entry"],
  ["purchase-job-work", "Purchase (Job work)"],
  ["sale-repeating", "Sale (Repeating)"],
] as const;
const transactionTypeLabels = Object.fromEntries(transactionTypes) as Record<string, string>;

const transactionResources = [
  ["sale-invoices", "sale"],
  ["purchase-bills", "purchase"],
  ["expenses", "expense"],
  ["payment-in", "payment-in"],
  ["payment-out", "payment-out"],
  ["sale-returns", "credit-note"],
  ["purchase-returns", "debit-note"],
  ["sale-orders", "sale-order"],
  ["purchase-orders", "purchase-order"],
  ["estimates", "estimate"],
  ["proforma-invoices", "proforma-invoice"],
  ["delivery-challans", "delivery-challan"],
  ["cashbook", "journal-entry"],
] as const;

function toLocalDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function TransactionDatePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const selected = value ? new Date(`${value}T00:00:00`) : new Date();
    return new Date(selected.getFullYear(), selected.getMonth(), 1);
  });
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - firstDay.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const today = toLocalDateValue(new Date());
  const displayValue = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB")
    : "DD/MM/YYYY";

  return (
    <div ref={pickerRef} className="relative grid gap-1 text-xs font-medium text-[#64748b]">
      <span>{label}</span>
      <button
        type="button"
        aria-label={`${label} date`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-10 w-[165px] items-center justify-between rounded-md border bg-white px-3 text-left text-sm font-medium shadow-sm outline-none transition ${open ? "border-[#47698c] ring-2 ring-[#47698c]/15" : "border-[#dce2ea] hover:border-[#9aaec3]"}`}
      >
        <span className={value ? "text-[#202b38]" : "text-[#98a696]"}>{displayValue}</span>
        <CalendarDays size={15} className="text-[#47698c]" />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+8px)] z-[120] w-[292px] rounded-md border border-[#dce2ea] bg-white p-3 shadow-[0_16px_40px_rgba(32,43,56,0.18)]">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-semibold text-[#202b38]">
              {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                className="grid h-8 w-8 place-items-center rounded text-[#64748b] transition hover:bg-[#f3f5f8] hover:text-[#47698c]"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                className="grid h-8 w-8 place-items-center rounded text-[#64748b] transition hover:bg-[#f3f5f8] hover:text-[#47698c]"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wide text-[#94a3b8]">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
              <span key={day} className="py-2">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((date) => {
              const dateValue = toLocalDateValue(date);
              const isCurrentMonth = date.getMonth() === month.getMonth();
              const isSelected = dateValue === value;
              const isToday = dateValue === today;
              return (
                <button
                  key={dateValue}
                  type="button"
                  onClick={() => {
                    onChange(dateValue);
                    setOpen(false);
                  }}
                  className={`h-8 rounded text-xs transition ${isSelected ? "bg-[#47698c] font-semibold text-white shadow-sm" : isToday ? "border border-[#aabbd0] font-semibold text-[#47698c]" : isCurrentMonth ? "text-[#334155] hover:bg-[#f3f5f8]" : "text-[#cbd5e1] hover:bg-[#f8fafc]"}`}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[#edf0f4] pt-2">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="rounded px-2 py-1.5 text-xs font-medium text-[#64748b] transition hover:bg-[#f3f5f8] hover:text-[#47698c]"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setMonth(new Date());
                setOpen(false);
              }}
              className="rounded px-2 py-1.5 text-xs font-medium text-[#47698c] transition hover:bg-[#f3f5f8]"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TransactionTypeDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-10 min-w-0 items-center justify-between gap-3 rounded-md border bg-white px-3 text-sm font-medium text-[#202b38] shadow-sm transition sm:min-w-[190px] ${open ? "border-[#47698c] ring-2 ring-[#47698c]/15" : "border-[#dce2ea] hover:border-[#9aaec3]"}`}
      >
        {transactionTypeLabels[value] || "All Transaction"}
        <ChevronDown
          size={16}
          className={`text-[#47698c] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-[calc(100%+8px)] z-[120] max-h-[min(420px,65vh)] w-[260px] overflow-y-auto rounded-md border border-[#dce2ea] bg-white p-1.5 shadow-[0_16px_40px_rgba(32,43,56,0.18)]"
        >
          {transactionTypes.map(([optionValue, label]) => {
            const selected = optionValue === value;
            return (
              <button
                key={optionValue}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(optionValue);
                  setOpen(false);
                }}
                className={`flex min-h-9 w-full items-center justify-between rounded px-3 text-left text-sm transition ${selected ? "bg-[#eef3f8] font-medium text-[#47698c]" : "text-[#334155] hover:bg-[#f3f5f8] hover:text-[#47698c]"}`}
              >
                {label}
                {selected && <Check size={14} className="text-[#47698c]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function GlobalTransactionSearch({ searchQuery }: { searchQuery: string }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    type: "all",
    fromDate: "",
    toDate: "",
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [businessId, setBusinessId] = useState("");

  useEffect(() => {
    // Load business ID
    fetch("/api/v1/businesses")
      .then((r) => r.json())
      .then((j) => {
        const b = j.data?.[0];
        if (b) setBusinessId(b.id);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    performSearch();
  }, [businessId]);

  async function performSearch() {
    if (!businessId) return;

    setLoading(true);
    try {
      const results = await Promise.all(
        transactionResources.map(async ([resource, type]) => {
          try {
            const params = new URLSearchParams({ businessId });
            const response = await fetch(`/api/v1/${resource}?${params}`);
            const data = await response.json();

            if (response.ok && Array.isArray(data.data)) {
              return data.data.map((record: any) => {
                const payload = record.payload || {};
                const itemNames = Array.isArray(payload.items)
                  ? payload.items
                      .map((item: any) =>
                        String(item?.name || item?.itemName || item?.title || "").trim(),
                      )
                      .filter(Boolean)
                  : [];

                return {
                  id: record.id,
                  type,
                  referenceNo: record.title || record.id,
                  partyName: payload.partyName || payload.party || "N/A",
                  itemNames,
                  date: new Date(record.createdAt).toLocaleString("en-IN"),
                  dateISO: new Date(record.createdAt).toISOString().slice(0, 10),
                  searchableText:
                    `${record.title || ""} ${payload.partyName || payload.party || ""} ${itemNames.join(" ")}`.toLowerCase(),
                  total: payload.total || payload.amount || 0,
                  received: payload.received || payload.paid,
                  paid: payload.paid,
                  balance: payload.balance,
                };
              }) as Transaction[];
            }
            return [] as Transaction[];
          } catch (error) {
            console.error(`Failed to fetch ${resource}:`, error);
            return [] as Transaction[];
          }
        }),
      );

      setTransactions(results.flat());
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoading(false);
    }
  }

  const visibleTransactions = useMemo(() => {
    const searchLower = searchQuery.trim().toLowerCase();
    return transactions.filter((transaction) => {
      if (searchLower && !transaction.searchableText.includes(searchLower)) return false;
      if (appliedFilters.type !== "all" && transaction.type !== appliedFilters.type) return false;
      if (appliedFilters.fromDate && transaction.dateISO < appliedFilters.fromDate) return false;
      if (appliedFilters.toDate && transaction.dateISO > appliedFilters.toDate) return false;
      return true;
    });
  }, [transactions, searchQuery, appliedFilters]);
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      sale: "bg-green-100 text-green-800",
      purchase: "bg-red-100 text-red-800",
      expense: "bg-orange-100 text-orange-800",
      "payment-in": "bg-blue-100 text-blue-800",
      "payment-out": "bg-purple-100 text-purple-800",
      "credit-note": "bg-emerald-100 text-emerald-800",
      "debit-note": "bg-amber-100 text-amber-800",
      "sale-order": "bg-teal-100 text-teal-800",
      "purchase-order": "bg-orange-100 text-orange-800",
      estimate: "bg-cyan-100 text-cyan-800",
      "proforma-invoice": "bg-indigo-100 text-indigo-800",
      "delivery-challan": "bg-lime-100 text-lime-800",
      "journal-entry": "bg-slate-100 text-slate-800",
    };
    return colors[type] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="min-h-full w-full bg-[#f3f5f8] p-4 sm:p-5">
      <section className="rounded-md border border-[#dce2ea] bg-white px-4 py-4 shadow-sm sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#202b38]">
              <CalendarDays size={16} className="text-[#47698c]" />
              Filter by date
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              <TransactionDatePicker
                label="From"
                value={filters.fromDate}
                onChange={(fromDate) => setFilters((current) => ({ ...current, fromDate }))}
              />
              <span className="pb-3 text-sm text-[#64748b]">To</span>
              <TransactionDatePicker
                label="To"
                value={filters.toDate}
                onChange={(toDate) => setFilters((current) => ({ ...current, toDate }))}
              />
              <button
                type="button"
                onClick={() => setAppliedFilters(filters)}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#47698c] px-4 text-sm font-medium text-white shadow-sm transition hover:bg-[#3c5b7b] focus:outline-none focus:ring-2 focus:ring-[#47698c]/30 focus:ring-offset-2"
              >
                <Search size={15} />
                Search
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mt-4 overflow-visible rounded-md border border-[#dce2ea] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce2ea] px-4 py-4 sm:px-5">
          <div>
            <h2 className="m-0 text-base font-semibold text-[#202b38]">Transactions</h2>
            <div className="mt-0.5 text-sm text-[#64748b]">
              Browse and filter your business activity
            </div>
          </div>
          <label className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-[#47698c]" />
            <span className="text-sm font-medium text-[#475569]">Type</span>
            <TransactionTypeDropdown
              value={filters.type}
              onChange={(type) => {
                setFilters((current) => ({ ...current, type }));
                setAppliedFilters((current) => ({ ...current, type }));
              }}
            />
          </label>
        </div>

        {visibleTransactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="bg-[#f7f8fa] text-xs font-medium text-[#64748b]">
                <tr>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Reference no.</th>
                  <th className="px-4 py-3 text-left">Party name</th>
                  <th className="px-4 py-3 text-left">Item name</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Received / Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((transaction) => {
                  const matchingItemNames = normalizedSearchQuery
                    ? transaction.itemNames.filter((name) =>
                        name.toLowerCase().includes(normalizedSearchQuery),
                      )
                    : transaction.itemNames;

                  return (
                    <tr
                      key={transaction.id}
                      className="border-t border-[#e7edf4] hover:bg-[#f7f9fc]"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${getTypeColor(transaction.type)}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {transactionTypeLabels[transaction.type] || transaction.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#202b38]">{transaction.referenceNo}</td>
                      <td className="px-4 py-3 text-[#202b38]">{transaction.partyName}</td>
                      <td className="px-4 py-3 text-[#202b38]">
                        {matchingItemNames.length
                          ? matchingItemNames.join(", ")
                          : transaction.itemNames.length
                            ? transaction.itemNames.join(", ")
                            : "—"}
                      </td>
                      <td className="px-4 py-3 text-[#6285a8]">{transaction.date}</td>
                      <td
                        className={`px-4 py-3 text-right font-medium ${transaction.total < 0 ? "text-red-600" : "text-[#202b38]"}`}
                      >
                        ₹ {transaction.total.toLocaleString("en-IN")}
                      </td>
                      <td
                        className={`px-4 py-3 text-right ${Number(transaction.received ?? transaction.paid ?? 0) < 0 ? "text-red-600" : "text-[#6285a8]"}`}
                      >
                        {transaction.received !== undefined || transaction.paid !== undefined
                          ? `₹ ${(transaction.received ?? transaction.paid ?? 0).toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td
                        className={`px-4 py-3 text-right ${Number(transaction.balance ?? 0) < 0 ? "text-red-600" : "text-[#6285a8]"}`}
                      >
                        {transaction.balance !== undefined
                          ? `₹ ${transaction.balance.toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-20 text-center text-sm text-[#64748b]">
            {loading ? "Loading transactions…" : "No transactions found matching your criteria."}
          </div>
        )}
      </section>
    </div>
  );
}
