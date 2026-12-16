"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Filter,
  MoreVertical,
  Printer,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";

type CashRow = {
  id: string;
  resource: string;
  title: string;
  payload: Record<string, unknown>;
  type: string;
  name: string;
  date: string;
  amount: number;
  incoming: boolean;
  description?: string;
};
type RecordRow = {
  id: string;
  resource?: string;
  title: string;
  status: string;
  createdAt: string;
  payload: Record<string, unknown>;
};
type HistoryRow = {
  id: string;
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
};
type FilterKey = "type" | "name" | "date" | "amount";
type CashFilter = { operator: string; value: string; secondValue: string; values: string[] };
const blankFilter = (operator = "Contains"): CashFilter => ({
  operator,
  value: "",
  secondValue: "",
  values: [],
});
const displayType = (type: string) =>
  ({
    "payment in": "Payment-In",
    "payment out": "Payment-Out",
    "cash in": "Cash Deposit",
    "cash out": "Cash Withdrawal",
    "add cash": "Cash Increase",
    "reduce cash": "Cash Reduce",
    "increase balance": "Cash Increase",
    "decrease balance": "Cash Reduce",
    cheque: "CHEQUE",
  })[type.trim().toLowerCase()] || type;
const CASH_TRANSACTION_TYPES = [
  "Sale",
  "Purchase",
  "Payment-In",
  "Payment-Out",
  "Expense",
  "Cash Deposit",
  "Cash Withdrawal",
  "Cash Increase",
  "Cash Reduce",
  "Credit Note",
  "CHEQUE",
  "Debit Note",
  "Sale Order",
  "Opening Cash in Hand",
  "Purchase Order",
  "Other Income",
  "Opening Loan",
  "Processing Fee",
  "Loan Adjustment",
  "EMI Paid",
  "Charges on Loan",
  "Party to Party [Received]",
  "Party to Party [Paid]",
  "Manufacture",
  "Sale FA",
  "Purchase FA",
  "Purchase (Job work)",
  "Journal Entry",
  "Sale (e-Invoice)",
  "Credit Note (e-Invoice)",
  "Sale FA (e-Invoice)",
  "Purchase FA (e-Invoice)",
  "Purchase Return",
  "Sale Return",
  "Opening Balance",
  "Bank Transfer",
  "Cash Transfer",
];

const isoToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const money = (value: number) =>
  `₹ ${Math.abs(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (value: string) => {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-GB");
};
const escapePrint = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!,
  );

export default function CashInHandPage() {
  const { businessId, firmId, settings } = useBusinessName();
  const [rows, setRows] = useState<CashRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustType, setAdjustType] = useState<"Add Cash" | "Reduce Cash">("Add Cash");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(isoToday());
  const [description, setDescription] = useState("");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuId, setMenuId] = useState("");
  const [editRow, setEditRow] = useState<CashRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<CashRow | null>(null);
  const [historyRow, setHistoryRow] = useState<CashRow | null>(null);
  const [historyEvents, setHistoryEvents] = useState<HistoryRow[]>([]);
  const [amountSort, setAmountSort] = useState<1 | -1 | 0>(0);
  const [activeFilter, setActiveFilter] = useState<FilterKey | "">("");
  const [filterDraft, setFilterDraft] = useState<CashFilter>(blankFilter());
  const [appliedFilters, setAppliedFilters] = useState<Partial<Record<FilterKey, CashFilter>>>({});
  const [filterPosition, setFilterPosition] = useState({ top: 0, left: 0, width: 208 });

  const load = useCallback(async () => {
    if (!businessId) return;
    setBusy(true);
    setError("");
    try {
      const resources = [
        "cashbook",
        "cash-in-hand",
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "purchase-returns",
        "sale-returns",
        "payment-in",
        "payment-out",
      ];
      const search = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
      const results = await Promise.all(
        resources.map(async (resource) => {
          const response = await fetch(`/api/v1/${resource}?${search}`);
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not load cash transactions.");
          return {
            resource,
            records: (Array.isArray(result.data) ? result.data : []) as RecordRow[],
          };
        }),
      );
      const next: CashRow[] = [];
      const append = (
        record: RecordRow,
        type: string,
        incoming: boolean,
        value: unknown,
        name?: unknown,
      ) => {
        const parsedAmount = Number(value || 0);
        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return;
        const payload = record.payload;
        next.push({
          id: record.id,
          resource: record.resource || "",
          title: record.title,
          payload,
          type,
          name: String(name || payload.party || payload.name || record.title),
          date: String(payload.date || record.createdAt).slice(0, 10),
          amount: parsedAmount,
          incoming,
          description: String(payload.description || payload.notes || ""),
        });
      };
      for (const { resource, records } of results)
        for (const record of records.filter((item) => item.status === "ACTIVE")) {
          record.resource = resource;
          const payload = record.payload;
          if (resource === "cashbook" || resource === "cash-in-hand") {
            const kind = String(payload.transactionType || payload.kind || "");
            const normalized = kind.toLowerCase();
            if (
              String(payload.sourceResource || "") === "loan-accounts" &&
              normalized.includes("processing fee")
            )
              append(record, "Processing Fee", false, payload.amount, payload.name);
            else if (
              String(payload.sourceResource || "") === "loan-transactions" &&
              normalized.includes("emi paid")
            )
              append(record, "EMI Paid", false, payload.amount, payload.name);
            else if (
              normalized.includes("cash out") ||
              normalized.includes("reduce") ||
              normalized.includes("withdraw") ||
              normalized.includes("transfer out") ||
              normalized.includes("decrease")
            )
              append(record, kind || "Cash Out", false, payload.amount, payload.name);
            else if (
              normalized.includes("cash in") ||
              normalized.includes("add cash") ||
              normalized.includes("transfer in") ||
              normalized.includes("opening") ||
              normalized.includes("increase") ||
              normalized.includes("adjust")
            )
              append(
                record,
                kind || "Cash In",
                true,
                payload.amount ?? payload.openingBalance,
                payload.name,
              );
            continue;
          }
          const paymentType = String(payload.paymentType || "Cash").toLowerCase();
          if (paymentType !== "cash") continue;
          if (resource === "sale-invoices") {
            if (String(payload.paymentMode || "Cash").toLowerCase() !== "cash") continue;
            append(
              record,
              "Sale",
              true,
              payload.paid || payload.total,
              payload.party || record.title,
            );
          } else if (resource === "purchase-bills") {
            if (String(payload.paymentMode || "Cash").toLowerCase() !== "cash") continue;
            append(
              record,
              "Purchase",
              false,
              payload.paid || payload.total,
              payload.party || record.title,
            );
          } else if (resource === "expenses")
            append(
              record,
              "Expense",
              false,
              payload.amount || payload.total,
              payload.party || `Cash (${String(payload.category || record.title)})`,
            );
          else if (
            resource === "purchase-returns" &&
            (String(payload.paymentStatus || "") === "Refunded" || Number(payload.paid || 0) > 0)
          )
            append(
              record,
              "Debit Note",
              true,
              payload.paid || payload.total,
              payload.party || record.title,
            );
          else if (
            resource === "sale-returns" &&
            (String(payload.paymentStatus || "") === "Refunded" || Number(payload.paid || 0) > 0)
          )
            append(
              record,
              "Credit Note",
              false,
              payload.paid || payload.total,
              payload.party || record.title,
            );
          else if (resource === "payment-in")
            append(record, "Payment In", true, payload.amount, payload.party || record.title);
          else if (resource === "payment-out")
            append(record, "Payment Out", false, payload.amount, payload.party || record.title);
        }
      next.sort((left, right) => right.date.localeCompare(left.date));
      setRows(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load cash transactions.");
    } finally {
      setBusy(false);
    }
  }, [businessId, firmId]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-cash-row-menu], [data-cash-filter]")) return;
      setMenuId("");
      setActiveFilter("");
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);

  const total = rows.reduce((sum, row) => sum + (row.incoming ? row.amount : -row.amount), 0);
  const typeOptions = useMemo(
    () => [
      ...new Set([
        ...CASH_TRANSACTION_TYPES.filter(
          (type) =>
            type !== "Journal Entry" ||
            (settings.enableAccountingModule !== false && settings.allowJournalEntries !== false),
        ),
        ...rows
          .map((row) => displayType(row.type))
          .filter(
            (type) =>
              type !== "Journal Entry" ||
              (settings.enableAccountingModule !== false && settings.allowJournalEntries !== false),
          ),
      ]),
    ],
    [rows, settings.allowJournalEntries, settings.enableAccountingModule],
  );
  const visible = useMemo(() => {
    const filtered = rows.filter((row) => {
      if (
        !`${row.type} ${row.name} ${row.date} ${row.amount}`
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        return false;
      const typeFilter = appliedFilters.type;
      if (
        typeFilter?.values.length &&
        !typeFilter.values.some(
          (value) => value.toLowerCase() === displayType(row.type).toLowerCase(),
        )
      )
        return false;
      const nameFilter = appliedFilters.name;
      if (nameFilter?.value) {
        const name = row.name.toLowerCase();
        const value = nameFilter.value.toLowerCase();
        if (nameFilter.operator === "Exact match" ? name !== value : !name.includes(value))
          return false;
      }
      const dateFilter = appliedFilters.date;
      if (dateFilter?.value) {
        if (dateFilter.operator === "Equal To" && row.date !== dateFilter.value) return false;
        if (dateFilter.operator === "Less Than" && row.date >= dateFilter.value) return false;
        if (dateFilter.operator === "Greater Than" && row.date <= dateFilter.value) return false;
        if (
          dateFilter.operator === "Range" &&
          (row.date < dateFilter.value ||
            (dateFilter.secondValue && row.date > dateFilter.secondValue))
        )
          return false;
      }
      const amountFilter = appliedFilters.amount;
      const amountValue = Number(amountFilter?.value);
      if (amountFilter?.value && Number.isFinite(amountValue)) {
        if (amountFilter.operator === "Equal To" && row.amount !== amountValue) return false;
        if (amountFilter.operator === "Less Than" && row.amount >= amountValue) return false;
        if (amountFilter.operator === "Greater Than" && row.amount <= amountValue) return false;
        if (amountFilter.operator === "Range") {
          if (row.amount < amountValue) return false;
          const max = Number(amountFilter.secondValue);
          if (Number.isFinite(max) && amountFilter.secondValue && row.amount > max) return false;
        }
      }
      return true;
    });
    if (amountSort) filtered.sort((a, b) => amountSort * (a.amount - b.amount));
    return filtered;
  }, [rows, query, appliedFilters, amountSort]);

  function openFilter(key: FilterKey, button: HTMLButtonElement) {
    const bounds = button.getBoundingClientRect();
    const width = key === "type" ? 178 : 210;
    setFilterPosition({
      top: bounds.bottom + 4,
      left: Math.max(8, Math.min(bounds.right - width, window.innerWidth - width - 8)),
      width,
    });
    setFilterDraft(
      appliedFilters[key]
        ? { ...appliedFilters[key]!, values: [...appliedFilters[key]!.values] }
        : blankFilter(key === "name" ? "Contains" : "Equal To"),
    );
    setActiveFilter((current) => (current === key ? "" : key));
  }

  function applyFilter() {
    const key = activeFilter;
    if (!key) return;
    setAppliedFilters((current) => {
      const next = { ...current };
      if ((key === "type" && filterDraft.values.length) || (key !== "type" && filterDraft.value))
        next[key] = filterDraft;
      else delete next[key];
      return next;
    });
    setActiveFilter("");
  }

  function clearFilter() {
    const key = activeFilter;
    if (!key) return;
    setAppliedFilters((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setFilterDraft(blankFilter(key === "name" ? "Contains" : "Equal To"));
    setActiveFilter("");
  }

  async function saveAdjustment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessId) return;
    const parsedAmount = Number(amount);
    if (!(parsedAmount > 0)) return setError("Enter an amount greater than zero.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/cashbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          firmId: firmId || null,
          title: description.trim() || adjustType,
          payload: {
            kind: "cash-adjustment",
            transactionType: adjustType,
            amount: parsedAmount,
            date,
            description: description.trim(),
            name: description.trim() || adjustType,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save cash adjustment.");
      setAdjustOpen(false);
      setAmount("");
      setDescription("");
      setDate(isoToday());
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save cash adjustment.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCashEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessId || !editRow) return;
    const form = new FormData(event.currentTarget);
    const updatedAmount = Number(form.get("amount"));
    if (!(updatedAmount > 0)) return setError("Enter an amount greater than zero.");
    const payload = { ...editRow.payload };
    const amountKey = [
      "sale-invoices",
      "purchase-bills",
      "sale-returns",
      "purchase-returns",
    ].includes(editRow.resource)
      ? "paid" in payload
        ? "paid"
        : "total"
      : "amount" in payload
        ? "amount"
        : "total";
    payload[amountKey] = updatedAmount;
    payload.date = String(form.get("date") || editRow.date);
    payload.description = String(form.get("description") || "").trim();
    const updatedName = String(form.get("name") || "").trim();
    if ("party" in payload) payload.party = updatedName;
    else payload.name = updatedName;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/${encodeURIComponent(editRow.resource)}/${encodeURIComponent(editRow.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId, title: updatedName || editRow.title, payload }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update cash transaction.");
      setEditRow(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update cash transaction.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCashEntry() {
    if (!businessId || !deleteRow) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/${encodeURIComponent(deleteRow.resource)}/${encodeURIComponent(deleteRow.id)}?businessId=${encodeURIComponent(businessId)}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete cash transaction.");
      setDeleteRow(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete cash transaction.");
    } finally {
      setBusy(false);
    }
  }

  async function editCashEntry(row: CashRow) {
    if (!(await verifyTransactionPasscode(settings))) return;
    setMenuId("");
    setError("");
    setEditRow(row);
  }

  function printCashEntry(row: CashRow) {
    const printWindow = window.open("", "_blank", "width=720,height=560");
    if (!printWindow) return setError("Allow pop-ups to print this transaction.");
    printWindow.document.write(
      `<!doctype html><html><head><title>Cash Transaction</title><style>body{font:14px Arial,sans-serif;color:#202b38;padding:40px}h1{font-size:20px;border-bottom:1px solid #d9e2ec;padding-bottom:12px}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:12px;border-bottom:1px solid #e4e9ef}td:first-child{color:#6285a8;width:35%}</style></head><body><h1>Cash In Hand Transaction</h1><table><tr><td>Type</td><td>${escapePrint(row.type)}</td></tr><tr><td>Name</td><td>${escapePrint(row.name)}</td></tr><tr><td>Date</td><td>${escapePrint(day(row.date))}</td></tr><tr><td>Amount</td><td>${escapePrint(money(row.amount))}</td></tr><tr><td>Description</td><td>${escapePrint(row.description || "—")}</td></tr></table><script>window.onload=()=>window.print()</script></body></html>`,
    );
    printWindow.document.close();
  }

  async function openCashHistory(row: CashRow) {
    if (!businessId) return;
    setError("");
    setMenuId("");
    try {
      const response = await fetch(
        `/api/v1/transaction-history?businessId=${encodeURIComponent(businessId)}${firmId ? `&firmId=${encodeURIComponent(firmId)}` : ""}`,
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load transaction history.");
      const events = (Array.isArray(result.data) ? result.data : []).filter(
        (entry: HistoryRow) => entry.payload.transactionId === row.id,
      ) as HistoryRow[];
      setHistoryEvents(
        events.length
          ? events
          : [
              {
                id: `created-${row.id}`,
                title: "Created",
                createdAt: row.date,
                payload: { event: "Created", at: row.date },
              },
            ],
      );
      setHistoryRow(row);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load transaction history.");
    }
  }

  return (
    <main className="flex h-full min-h-0 flex-col bg-[#f3f5f8] p-4 text-[#202b38]">
      <header className="mb-3 flex shrink-0 items-center justify-between rounded-md border border-[#dce2ea] bg-white px-4 py-3">
        <div>
          <p className="text-sm text-[#64748b]">Cash In Hand</p>
          <h1
            className={`mt-0.5 text-2xl font-semibold ${total < 0 ? "text-rose-500" : "text-[#202b38]"}`}
          >
            {total < 0 ? "− " : ""}
            {money(total)}
          </h1>
        </div>
        <button
          onClick={() => {
            setError("");
            setAdjustType("Add Cash");
            setAdjustOpen(true);
          }}
          className="rounded bg-[#47698c] px-3 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
        >
          <SlidersHorizontal size={15} className="mr-1 inline" />
          Adjust Cash
        </button>
      </header>
      {error && !adjustOpen && !editRow && !deleteRow && !historyRow && (
        <p
          role="alert"
          className="m-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="flex h-[48px] items-center justify-between border-b border-[#dce2ea] px-4">
          {searchOpen ? (
            <label className="flex h-9 w-72 items-center gap-2 rounded border border-[#dce2ea] px-3 text-[#6285a8]">
              <Search size={16} />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search transactions"
                className="min-w-0 flex-1 text-sm outline-none"
              />
            </label>
          ) : (
            <h2 className="m-0 text-base font-medium">Transactions</h2>
          )}
          <button
            aria-label="Search transactions"
            onClick={() => {
              setSearchOpen((open) => !open);
              setQuery("");
            }}
            className="grid h-9 w-9 place-items-center text-[#6285a8] hover:bg-slate-50"
          >
            <Search size={19} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto pb-16">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[19%]" />
              <col className="w-[32%]" />
              <col className="w-[18%]" />
              <col className="w-[27%]" />
              <col className="w-10" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-xs text-[#526b89]">
              <tr>
                {(["type", "name", "date", "amount"] as FilterKey[]).map((key) => (
                  <th
                    key={key}
                    className="border-b border-[#e6ebf1] px-3 py-2 text-left font-medium"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1">
                        {key === "type"
                          ? "Type"
                          : key === "name"
                            ? "Name"
                            : key === "date"
                              ? "Date"
                              : "Amount"}
                        {key === "amount" && (
                          <button
                            type="button"
                            aria-label="Sort by amount"
                            onClick={() =>
                              setAmountSort((sort) => (sort === 0 ? 1 : sort === 1 ? -1 : 0))
                            }
                            className="grid h-5 w-4 place-items-center text-[#65758a]"
                          >
                            <ArrowDownUp size={12} />
                          </button>
                        )}
                      </span>
                      <button
                        type="button"
                        data-cash-filter
                        aria-label={`Filter ${key}`}
                        onClick={(event) => openFilter(key, event.currentTarget)}
                        className={`grid h-6 w-6 place-items-center rounded hover:bg-slate-100 ${appliedFilters[key] ? "text-[#47698c]" : "text-[#69798d]"}`}
                      >
                        <Filter size={13} />
                      </button>
                    </span>
                  </th>
                ))}
                <th className="w-10 border-b border-[#e6ebf1] px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className="h-[52px] border-b border-[#e6ebf1] bg-white hover:bg-[#f8fafc]"
                >
                  <td className="px-3 py-3">{displayType(row.type)}</td>
                  <td className="px-3 py-3">{row.name}</td>
                  <td className="px-3 py-3">{day(row.date)}</td>
                  <td
                    className={`px-3 py-3 text-right font-medium ${row.incoming ? "text-emerald-600" : "text-rose-600"}`}
                  >
                    {money(row.amount)}
                  </td>
                  <td data-cash-row-menu className="relative px-2 py-3">
                    <button
                      type="button"
                      aria-label={`Actions for ${row.type}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setMenuId((current) => (current === row.id ? "" : row.id));
                      }}
                      className="grid h-8 w-8 place-items-center text-slate-500"
                    >
                      <MoreVertical size={17} />
                    </button>
                    {menuId === row.id && (
                      <div className="absolute right-2 top-10 z-30 w-44 rounded-lg bg-white py-2 shadow-xl ring-1 ring-black/10">
                        <button
                          type="button"
                          onClick={() => void editCashEntry(row)}
                          className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          View/Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId("");
                            setError("");
                            setDeleteRow(row);
                          }}
                          className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId("");
                            printCashEntry(row);
                          }}
                          className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          Print
                        </button>
                        <button
                          type="button"
                          onClick={() => void openCashHistory(row)}
                          className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          View History
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={5} className="py-14 text-center text-sm text-slate-400">
                    {busy
                      ? "Loading cash transactions…"
                      : query
                        ? "No matching transactions."
                        : "No cash transactions yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {activeFilter && (
        <div
          data-cash-filter
          style={{
            position: "fixed",
            top: filterPosition.top,
            left: filterPosition.left,
            width: filterPosition.width,
          }}
          className="z-[15000] rounded-lg bg-white p-4 text-[13px] text-[#59627a] shadow-xl ring-1 ring-black/10"
        >
          {activeFilter === "type" ? (
            <>
              <div className="mb-2 text-xs font-medium text-[#64748b]">Select Type</div>
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {typeOptions.map((option) => (
                  <label key={option} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={filterDraft.values.includes(option)}
                      onChange={(event) =>
                        setFilterDraft((current) => ({
                          ...current,
                          values: event.target.checked
                            ? [...current.values, option]
                            : current.values.filter((value) => value !== option),
                        }))
                      }
                      className="h-4 w-4 accent-[#47698c]"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </>
          ) : (
            <>
              <label className="mb-3 block">
                <span className="mb-1.5 block text-xs text-[#64748b]">Select Category</span>
                <CustomSelect
                  value={filterDraft.operator}
                  onChange={(event) =>
                    setFilterDraft((current) => ({ ...current, operator: event.target.value }))
                  }
                  className="h-[38px] w-full rounded-lg border border-[#dce2ea] bg-white px-3 text-[13px] text-[#4b5568] outline-none focus:border-[#47698c]"
                >
                  {(activeFilter === "name"
                    ? ["Contains", "Exact match"]
                    : ["Equal To", "Less Than", "Greater Than", "Range"]
                  ).map((operator) => (
                    <option key={operator}>{operator}</option>
                  ))}
                </CustomSelect>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-[#64748b]">
                  {activeFilter === "name"
                    ? "Name"
                    : activeFilter === "date"
                      ? "Select Date"
                      : "Amount"}
                </span>
                <input
                  type={
                    activeFilter === "date" ? "date" : activeFilter === "amount" ? "number" : "text"
                  }
                  value={filterDraft.value}
                  onChange={(event) =>
                    setFilterDraft((current) => ({ ...current, value: event.target.value }))
                  }
                  placeholder={
                    activeFilter === "name"
                      ? "Enter name"
                      : activeFilter === "date"
                        ? "DD/MM/YYYY"
                        : "Enter amount"
                  }
                  className="h-[38px] w-full rounded-lg border border-[#dce2ea] bg-white px-3 text-[13px] text-[#4b5568] outline-none placeholder:text-[#a0a9b9] focus:border-[#47698c]"
                />
              </label>
              {filterDraft.operator === "Range" && (
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-xs text-[#64748b]">
                    {activeFilter === "date" ? "To Date" : "Maximum Amount"}
                  </span>
                  <input
                    type={activeFilter === "date" ? "date" : "number"}
                    value={filterDraft.secondValue}
                    onChange={(event) =>
                      setFilterDraft((current) => ({ ...current, secondValue: event.target.value }))
                    }
                    className="h-[38px] w-full rounded-lg border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#47698c]"
                  />
                </label>
              )}
            </>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={clearFilter}
              className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm font-semibold text-[#7d879b]"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={applyFilter}
              className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {editRow && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setEditRow(null);
          }}
        >
          <form
            onSubmit={saveCashEntry}
            className="w-full max-w-[440px] rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">View/Edit Transaction</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setEditRow(null);
                  setError("");
                }}
              >
                <X size={20} />
              </button>
            </header>
            <div className="space-y-3 p-5">
              <label className="block">
                <span className="mb-1 block text-[13px] text-[#64748b]">Type</span>
                <input
                  readOnly
                  value={displayType(editRow.type)}
                  className="h-[40px] w-full rounded border border-[#dce2ea] bg-slate-50 px-3 text-[13px]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] text-[#64748b]">Name</span>
                <input
                  name="name"
                  defaultValue={editRow.name}
                  className="h-[40px] w-full rounded border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] text-[#64748b]">Date</span>
                <input
                  required
                  name="date"
                  type="date"
                  defaultValue={editRow.date}
                  className="h-[40px] w-full rounded border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] text-[#64748b]">Amount</span>
                <input
                  required
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={editRow.amount}
                  className="h-[40px] w-full rounded border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] text-[#64748b]">Description</span>
                <textarea
                  name="description"
                  defaultValue={editRow.description}
                  className="h-[72px] w-full rounded border border-[#dce2ea] px-3 py-2 text-[13px] outline-none focus:border-[#47698c]"
                />
              </label>
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t px-5 py-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditRow(null);
                  setError("");
                }}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#526078]"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded-full bg-[#47698c] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {deleteRow && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setDeleteRow(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-[400px] rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 className="m-0 text-lg font-semibold">Delete transaction?</h2>
            <p className="my-3 text-sm text-[#66738a]">
              Delete {displayType(deleteRow.type)} for “{deleteRow.name}”?
            </p>
            {error && (
              <p role="alert" className="mb-3 text-sm text-rose-600">
                {error}
              </p>
            )}
            <footer className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleteRow(null);
                  setError("");
                }}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#526078]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void deleteCashEntry()}
                className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </footer>
          </section>
        </div>
      )}

      {historyRow && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryRow(null);
          }}
        >
          <section className="w-full max-w-[440px] rounded-lg bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">Transaction History</h2>
              <button type="button" aria-label="Close" onClick={() => setHistoryRow(null)}>
                <X size={20} />
              </button>
            </header>
            <div className="max-h-80 overflow-auto p-5">
              {historyEvents.map((entry) => (
                <div key={entry.id} className="border-b py-3 last:border-0">
                  <b>{String(entry.payload.event || entry.title || "Updated")}</b>
                  <p className="mb-0 mt-1 text-sm text-slate-500">
                    {day(String(entry.payload.at || entry.createdAt).slice(0, 10))}
                  </p>
                </div>
              ))}
              {!historyEvents.length && (
                <p className="m-0 text-sm text-slate-500">
                  No history recorded for this transaction.
                </p>
              )}
            </div>
            <footer className="flex justify-end border-t px-5 py-3">
              <button
                type="button"
                onClick={() => setHistoryRow(null)}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#526078]"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {adjustOpen && (
        <div
          className="fixed inset-0 z-[19000] grid place-items-center bg-slate-950/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAdjustOpen(false);
          }}
        >
          <form
            onSubmit={saveAdjustment}
            className="w-full max-w-[440px] overflow-hidden rounded-md bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#dce2ea] px-4 py-3">
              <h2 className="m-0 text-lg font-semibold">Adjust Cash</h2>
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                aria-label="Close"
                className="text-[#64748b] hover:text-[#202b38]"
              >
                <X size={17} />
              </button>
            </header>
            <div className="space-y-3 p-4">
              <div className="flex gap-7 text-[14px] text-[#202b38]">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={adjustType === "Add Cash"}
                    onChange={() => setAdjustType("Add Cash")}
                    className="accent-[#47698c]"
                  />
                  Add Cash
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={adjustType === "Reduce Cash"}
                    onChange={() => setAdjustType("Reduce Cash")}
                    className="accent-[#47698c]"
                  />
                  Reduce Cash
                </label>
              </div>
              <label className="block text-[13px] font-medium text-[#202b38]">
                Enter Amount <span className="text-rose-500">*</span>
                <div className="mt-1 flex h-10 items-center rounded border border-[#dce2ea] px-3 text-[#526078] focus-within:border-[#47698c]">
                  ₹
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent pl-1 text-[14px] outline-none"
                    placeholder="0"
                  />
                </div>
              </label>
              <p className="m-0 text-[13px] text-[#64748b]">
                Updated Cash:{" "}
                <b
                  className={
                    total +
                      (adjustType === "Add Cash" ? Number(amount || 0) : -Number(amount || 0)) <
                    0
                      ? "text-rose-500"
                      : "text-[#202b38]"
                  }
                >
                  {money(
                    total +
                      (adjustType === "Add Cash" ? Number(amount || 0) : -Number(amount || 0)),
                  )}
                </b>
              </p>
              <label className="block text-[13px] font-medium text-[#202b38]">
                Adjustment Date
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="mt-1 h-10 w-full rounded border border-[#dce2ea] px-3 text-[14px] text-[#202b38] outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="block text-[13px] font-medium text-[#202b38]">
                Description <span className="font-normal text-[#64748b]">(optional)</span>
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1 h-10 w-full rounded border border-[#dce2ea] px-3 text-[14px] text-[#202b38] outline-none placeholder:text-[#98a3b7] focus:border-[#47698c]"
                  placeholder="Enter Description"
                />
              </label>
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#dce2ea] px-4 py-3">
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                className="rounded border border-[#dce2ea] bg-white px-4 py-2 text-[13px] font-medium text-[#202b38]"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded bg-[#47698c] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
