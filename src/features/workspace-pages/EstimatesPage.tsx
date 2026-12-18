"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useMemo, useState } from "react";
import { MoreVertical, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import AmountText from "@/components/ui/AmountText";
import FirstUseEmptyState from "@/components/ui/FirstUseEmptyState";

type Estimate = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
type Business = { id: string; firms?: { id: string; name: string }[] };
type BusinessUser = { id: string; name: string; email: string };
const money = (value: unknown) => (
  <AmountText
    value={value}
    formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
  />
);
const iso = (value: Date) => value.toISOString().slice(0, 10);

type QuotePageProps = {
  resource?: "estimates" | "proforma-invoices" | "sale-orders";
  entryKind?: "estimate" | "proforma" | "sale-order";
  title?: string;
  addLabel?: string;
  summaryLabel?: string;
};

export default function EstimatesPage({
  resource = "estimates",
  entryKind = "estimate",
  title = "Estimate/Quotation",
  addLabel = "Add Estimate",
  summaryLabel = "Total Quotations",
}: QuotePageProps) {
  const router = useRouter();
  const now = new Date();
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<Estimate[]>([]);
  const [showEntry, setShowEntry] = useState(false);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(() =>
    iso(new Date(now.getFullYear(), now.getMonth(), 1)),
  );
  const [endDate, setEndDate] = useState(() => iso(now));
  const [menu, setMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-quote-menu]")) return;
      setMenu(null);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [firmFilter, setFirmFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [users, setUsers] = useState<BusinessUser[]>([]);
  const load = async (current?: Business | null) => {
    const selected = current || business;
    if (!selected) return;
    const response = await fetch(
      `/api/v1/${resource}?businessId=${encodeURIComponent(selected.id)}`,
    );
    const result = await response.json();
    if (response.ok)
      setRecords((result.data || []).filter((row: Estimate) => row.status === "ACTIVE"));
  };
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((result) => {
        const selected = result.data?.[0] as Business | undefined;
        if (selected) {
          setBusiness(selected);
          void load(selected);
          fetch(`/api/v1/businesses/${selected.id}/users`)
            .then((response) => response.json())
            .then((usersResult) => setUsers(usersResult.data || []))
            .catch(() => setUsers([]));
        }
      });
  }, [resource]);
  const setRange = (value: string) => {
    setPeriod(value);
    const date = new Date();
    if (value === "Today") {
      setStartDate(iso(date));
      setEndDate(iso(date));
    }
    if (value === "This Month") {
      setStartDate(iso(new Date(date.getFullYear(), date.getMonth(), 1)));
      setEndDate(iso(date));
    }
    if (value === "This Year") {
      setStartDate(iso(new Date(date.getFullYear(), 0, 1)));
      setEndDate(iso(date));
    }
  };
  const visible = useMemo(
    () =>
      records.filter((record) => {
        const p = record.payload;
        return (
          String(p.date || "") >= startDate &&
          String(p.date || "") <= endDate &&
          (firmFilter === "all" || record.firmId === firmFilter) &&
          (userFilter === "all" || String(p.createdByUserId || "") === userFilter) &&
          `${record.title} ${p.party || ""}`.toLowerCase().includes(query.toLowerCase())
        );
      }),
    [records, startDate, endDate, query, firmFilter, userFilter],
  );
  const summary = useMemo(
    () =>
      visible.reduce(
        (total, record) => {
          total.amount += Number(record.payload.total || 0);
          if (record.payload.convertedToSale) total.converted += Number(record.payload.total || 0);
          else total.open += Number(record.payload.total || 0);
          return total;
        },
        { amount: 0, converted: 0, open: 0 },
      ),
    [visible],
  );
  const convert = async (record: Estimate, action: "convert-sale" | "convert-sale-order") => {
    if (!business) return;
    const response = await fetch(`/api/v1/transactions/${record.id}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId: business.id, resource, action }),
    });
    const result = await response.json();
    if (response.ok)
      router.push(
        action === "convert-sale"
          ? `/workspace/sale-invoices/${result.data.id}/preview`
          : "/workspace/sale-orders",
      );
  };
  const toggleMenu = (recordId: string, target: HTMLElement) => {
    if (menu?.id === recordId) {
      setMenu(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    setMenu({
      id: recordId,
      top: Math.min(rect.bottom + 6, window.innerHeight - 176),
      left: Math.max(12, Math.min(rect.right - 208, window.innerWidth - 220)),
    });
  };
  return (
    <main className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] p-3 text-[#202b38]">
      <section className="flex shrink-0 items-center px-1 pb-2">
        <div>
          <h1 className="m-0 text-lg font-semibold">{title}</h1>
          <p className="mt-0.5 text-sm text-[#64748b]">Sale › {title}</p>
        </div>
      </section>
      <section className="shrink-0 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <b className="text-sm">Filter by</b>
          <CustomSelect
            value={period}
            onChange={(event) => setRange(event.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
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
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
          />
          <span className="text-sm text-[#64748b]">To</span>
          <input
            type="date"
            value={endDate}
            onChange={(event) => {
              setPeriod("Custom");
              setEndDate(event.target.value);
            }}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
          />
          <CustomSelect
            value={firmFilter}
            onChange={(event) => setFirmFilter(event.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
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
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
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
      <section className="mt-3 shrink-0 overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="grid grid-cols-1 divide-y divide-[#dce2ea] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            [summaryLabel, summary.amount],
            ["Converted", summary.converted],
            ["Open", summary.open],
          ].map(([label, amount]) => (
            <div key={String(label)} className="px-4 py-3">
              <p className="m-0 text-sm text-[#64748b]">{label}</p>
              <p className="mb-0 mt-1 text-xl font-semibold text-[#202b38]">
                {money(Number(amount))}
              </p>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-3 flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="flex shrink-0 flex-wrap gap-2 items-center justify-between border-b border-[#dce2ea] px-4 py-2.5">
          <h2 className="m-0 text-sm font-semibold">Transactions</h2>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <label className="flex min-w-0 flex-auto h-9 items-center rounded-md border border-[#dce2ea] px-2">
              <Search size={18} className="text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="min-w-0 w-40 border-0 px-2 text-sm outline-none"
              />
            </label>
            <button
              onClick={() => setShowEntry(true)}
              className="flex h-9 items-center gap-1 rounded-md bg-[#47698c] px-3 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
            >
              <Plus size={16} /> {addLabel}
            </button>
          </div>
        </div>
        {visible.length ? (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-[#47698c]">
                <tr>
                  {[
                    "Date",
                    "Reference no",
                    "Party Name",
                    "Amount",
                    "Balance",
                    "Status",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-3 py-2 text-left text-xs font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((record) => {
                  const p = record.payload;
                  const converted = Boolean(p.convertedToSale);
                  return (
                    <tr key={record.id} className="border-t border-[#e6ebf1] hover:bg-[#f8fafc]">
                      <td className="px-3 py-2.5">
                        {new Date(String(p.date || "")).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 text-[#47698c]">
                        {String(p.invoiceNo || record.title)}
                      </td>
                      <td className="px-3 py-2.5">{String(p.party || "—")}</td>
                      <td className="px-3 py-2.5 text-right">{money(p.total)}</td>
                      <td className="px-3 py-2.5 text-right">{money(converted ? 0 : p.total)}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded px-2 py-1 text-xs font-medium ${converted ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-[#47698c]"}`}
                        >
                          {converted ? "Converted" : "Open"}
                        </span>
                      </td>
                      <td data-quote-menu className="relative px-3 py-2.5">
                        <div className="flex">
                          <button
                            className="rounded p-1 text-[#64748b] hover:bg-[#eef2f7]"
                            onClick={(event) => toggleMenu(record.id, event.currentTarget)}
                          >
                            <MoreVertical size={19} />
                          </button>
                        </div>
                        {menu?.id === record.id && (
                          <div
                            data-quote-menu
                            className="fixed z-50 w-52 rounded-lg bg-white py-2 shadow-xl ring-1 ring-black/5"
                            style={{ top: menu.top, left: menu.left }}
                          >
                            <button
                              onClick={() => {
                                setMenu(null);
                                void convert(record, "convert-sale");
                              }}
                              disabled={converted}
                              className="block w-full px-4 py-2 text-left hover:bg-blue-50 disabled:opacity-50"
                            >
                              Convert to Sale
                            </button>
                            {resource !== "sale-orders" && (
                              <button
                                onClick={() => {
                                  setMenu(null);
                                  void convert(record, "convert-sale-order");
                                }}
                                disabled={converted}
                                className="block w-full px-4 py-2 text-left hover:bg-slate-50 disabled:opacity-50"
                              >
                                Convert to Sale Order
                              </button>
                            )}
                            <div className="my-1 border-t" />
                            <button
                              onClick={() => {
                                setMenu(null);
                                router.push(`/workspace/${resource}/${record.id}/preview`);
                              }}
                              className="block w-full px-4 py-2 text-left hover:bg-slate-50"
                            >
                              View preview
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <FirstUseEmptyState
            title={`Create your first ${title.toLowerCase()}`}
            description="Add a transaction to start tracking customer quotes and conversions here."
            actionLabel={addLabel}
            onAction={() => setShowEntry(true)}
          />
        )}
      </section>
      {showEntry && (
        <TransactionEntryModal
          kind={entryKind}
          onClose={() => {
            setShowEntry(false);
            void load();
          }}
        />
      )}
    </main>
  );
}
