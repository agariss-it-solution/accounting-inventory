"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useMemo, useState } from "react";
import {
  CirclePlus,
  Download,
  MoreVertical,
  Printer,
  Search,
  SlidersHorizontal,
  Truck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import AmountText from "@/components/ui/AmountText";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";
import { downloadExcelWorkbook } from "@/lib/excelExport";
import { useToast } from "@/components/ui/ToastProvider";

type Business = { id: string; firms?: { id: string; name: string }[] };
type Row = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const money = (n: unknown) => (
  <AmountText
    value={n}
    formatted={`₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
  />
);
const prettyDate = (value: unknown) => {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "—";
};

export default function DeliveryChallansPage() {
  const router = useRouter();
  const today = new Date();
  const { settings } = useBusinessName();
  const { confirm } = useToast();
  const [business, setBusiness] = useState<Business | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [firm, setFirm] = useState("all");
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(() =>
    iso(new Date(today.getFullYear(), today.getMonth(), 1)),
  );
  const [endDate, setEndDate] = useState(() =>
    iso(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  );
  const [entry, setEntry] = useState(false);
  const [draft, setDraft] = useState<Row | null>(null);
  const [menu, setMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [customer, setCustomer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = async (active?: Business | null) => {
    const current = active || business;
    if (!current) return;
    const response = await fetch(
      `/api/v1/delivery-challans?businessId=${encodeURIComponent(current.id)}`,
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load delivery challans.");
    setRows((result.data || []).filter((row: Row) => row.status === "ACTIVE"));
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
        setError(cause instanceof Error ? cause.message : "Could not load delivery challans."),
      )
      .finally(() => setLoading(false));
  }, []);
  const choosePeriod = (value: string) => {
    setPeriod(value);
    const now = new Date();
    let start = new Date(now.getFullYear(), now.getMonth(), 1),
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    if (value === "Today") start = end = now;
    if (value === "Last Month") {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0);
    }
    if (value === "This Quarter") {
      start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
      end = new Date(now.getFullYear(), start.getMonth() + 3, 0);
    }
    if (value === "This Year") {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31);
    }
    if (value !== "Custom") {
      setStartDate(iso(start));
      setEndDate(iso(end));
    }
  };
  const visible = useMemo(
    () =>
      rows.filter((row) => {
        const p = row.payload;
        return (
          String(p.date || "") >= startDate &&
          String(p.date || "") <= endDate &&
          (firm === "all" || row.firmId === firm) &&
          `${row.title} ${p.party || ""} ${p.invoiceNo || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [rows, startDate, endDate, firm, query],
  );
  const openSale = async (row: Row) => {
    if (!business) return;
    try {
      const response = await fetch(`/api/v1/transactions/${row.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          resource: "delivery-challans",
          action: "convert-sale",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not convert this challan.");
      setDraft(result.data);
      setMenu(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not convert this challan.");
    }
  };
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-delivery-menu]")) return;
      setMenu(null);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  const attach = () => {
    const eligible = rows.filter(
      (row) =>
        selected.includes(row.id) && (!customer || String(row.payload.party || "") === customer),
    );
    if (!eligible.length) return setError("Select at least one challan for the chosen customer.");
    const first = eligible[0];
    const items = eligible.flatMap((row) =>
      Array.isArray(row.payload.items) ? (row.payload.items as unknown[]) : [],
    );
    setDraft({
      ...first,
      payload: {
        ...first.payload,
        items,
        sourceDeliveryChallanId: first.id,
        invoiceNo: `SALE-${Date.now()}`,
        paymentMode: "Credit",
        paymentStatus: "Unpaid",
        paid: 0,
        due: eligible.reduce((sum, row) => sum + Number(row.payload.total || 0), 0),
      },
    });
    setBulkOpen(false);
  };
  const removeConfirmed = async (row: Row) => {
    if (!business) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/delivery-challans/${row.id}?businessId=${encodeURIComponent(business.id)}`,
      { method: "DELETE" },
    );
    if (!response.ok) return setError("Could not delete delivery challan.");
    setMenu(null);
    await load();
  };
  const remove = (row: Row) =>
    confirm("Delete this delivery challan?", "Delete", () => void removeConfirmed(row));
  const total = visible.reduce((sum, row) => sum + Number(row.payload.total || 0), 0);
  return (
    <main className="flex min-h-[calc(100vh-64px)] flex-col bg-[#f3f5f8] p-3 text-[#202b38]">
      <header className="shrink-0 px-1 pb-2">
        <h1 className="m-0 text-lg font-semibold">Delivery Challan</h1>
        <p className="mt-0.5 text-sm text-[#64748b]">Sale › Delivery Challan</p>
      </header>
      {rows.length === 0 && !loading ? (
        <section className="mt-[10px] flex min-h-[calc(100vh-144px)] flex-1 items-center justify-center rounded-[4px] border border-[#d5dce2] bg-white shadow-sm">
          <div className="flex flex-col items-center px-5 pb-2 text-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 280 210"
              className="h-[190px] w-[260px]"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M21 105C25 51 76 19 127 15c47-4 116 7 132 55 17 50-10 107-58 122-52 16-142 7-169-29-12-16-13-36-11-58Z"
                fill="#DDEEFF"
              />
              <path d="M103 26h58v86h-58z" fill="#f3f5f8" />
              <path
                d="M112 43h32m-32 9h39m-39 8h39m-39 8h39m-39 8h39m-39 8h39"
                stroke="#AEB5BC"
                strokeWidth="2"
              />
              <text x="110" y="39" fill="#525963" fontSize="13" fontWeight="700">
                BILL
              </text>
              <g transform="rotate(-13 115 93)">
                <rect
                  x="99"
                  y="89"
                  width="34"
                  height="15"
                  rx="7.5"
                  stroke="#F04444"
                  strokeWidth="2"
                />
                <text x="103" y="100" fill="#F04444" fontSize="9" fontWeight="700">
                  PAID
                </text>
              </g>
              <path
                d="m61 129 17-26c4-6 10-4 10 2l-4 14 15-23c4-6 11-2 8 4l-11 19 12-14c4-5 10-1 7 4l-12 17 8-8c4-4 9 1 6 5l-16 22c-6 8-19 10-29 3l-11-8Z"
                fill="#FFD0AE"
              />
              <path
                d="M113 104h90a5 5 0 0 1 5 5v42h-99v-42a5 5 0 0 1 4-5Z"
                fill="#A7E16F"
                stroke="#24313B"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path
                d="M208 117h24l13 16v18h-37v-34Z"
                fill="#F7C84B"
                stroke="#24313B"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path d="M213 121h15l8 11h-23v-11Z" fill="#B9E6FF" stroke="#24313B" strokeWidth="3" />
              <path
                d="m148 128 12 12 23-24"
                stroke="#263238"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M103 151h141" stroke="#24313B" strokeWidth="5" strokeLinecap="round" />
              <circle cx="130" cy="155" r="14" fill="#434C54" />
              <circle cx="130" cy="155" r="6" fill="#AEB7BE" />
              <circle cx="221" cy="155" r="14" fill="#434C54" />
              <circle cx="221" cy="155" r="6" fill="#AEB7BE" />
            </svg>
            <p className="mb-0 mt-4 text-[16px] text-[#72829a]">
              Make &amp; share delivery challan with your customers &amp; convert it to sale
              whenever you want.
            </p>
            <button
              onClick={() => setEntry(true)}
              className="mt-6 rounded-[4px] bg-[#f5a623] px-4 py-3 text-[14px] font-semibold text-white shadow-md transition-colors hover:bg-[#e99a16]"
            >
              Add Your First Delivery Challan
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <CustomSelect
                value={period}
                onChange={(e) => choosePeriod(e.target.value)}
                className="h-8 rounded border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
              >
                <option>Today</option>
                <option>This Month</option>
                <option>Last Month</option>
                <option>This Quarter</option>
                <option>This Year</option>
                <option>Custom</option>
              </CustomSelect>
              <div className="flex h-8 items-center gap-2 text-sm text-[#64748b]">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setPeriod("Custom");
                    setStartDate(e.target.value);
                  }}
                  className="h-8 rounded border border-[#dce2ea] bg-white px-2 outline-none focus:border-[#47698c]"
                />
                <span>To</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setPeriod("Custom");
                    setEndDate(e.target.value);
                  }}
                  className="h-8 rounded border border-[#dce2ea] bg-white px-2 outline-none focus:border-[#47698c]"
                />
              </div>
              <CustomSelect
                value={firm}
                onChange={(e) => setFirm(e.target.value)}
                className="h-8 min-w-32 rounded border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
              >
                <option value="all">ALL FIRMS</option>
                {business?.firms?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </CustomSelect>
            </div>
            <div className="flex gap-2 text-sm">
              <button
                className="flex h-8 items-center gap-1.5 rounded border border-[#dce2ea] px-3 text-[#334e68] hover:bg-[#f7faff]"
                onClick={() =>
                  downloadExcelWorkbook("delivery-challans", {
                    sheetName: "Delivery Challans",
                    headers: ["Date", "Party", "Challan No", "Total"],
                    rows: visible.map((row) => [
                      String(row.payload.date || ""),
                      String(row.payload.party || ""),
                      String(row.payload.invoiceNo || row.title),
                      Number(row.payload.total || 0),
                    ]),
                  })
                }
              >
                <Download size={14} />
                Excel Report
              </button>
              <button
                className="flex h-8 items-center gap-1.5 rounded border border-[#dce2ea] px-3 text-[#334e68] hover:bg-[#f7faff]"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                Print
              </button>
            </div>
          </section>
          <section className="relative flex-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce2ea] px-3 py-2">
              <h2 className="text-sm font-semibold">Transactions</h2>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-8 w-40 items-center gap-2 rounded border border-[#dce2ea] px-2 text-sm text-[#7d8fa5]">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search"
                    className="w-full outline-none"
                  />
                </label>
                <button
                  onClick={() => setBulkOpen(true)}
                  disabled={!selected.length}
                  className="h-8 rounded border border-[#dce2ea] px-3 text-sm font-medium text-[#47698c] disabled:opacity-40"
                >
                  Bulk Convert To Sale
                </button>
                <button
                  onClick={() => setEntry(true)}
                  className="flex h-8 items-center gap-1.5 rounded bg-[#47698c] px-3 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
                >
                  <CirclePlus size={15} />
                  Add Delivery Challan
                </button>
              </div>
            </div>
            {error && <p className="px-4 text-sm text-red-600">{error}</p>}
            {!visible.length ? (
              <div className="grid h-[540px] place-items-center text-center">
                <div>
                  <div className="mx-auto grid h-40 w-64 place-items-center rounded-[50%] bg-blue-100 text-[#58a3eb]">
                    <Truck size={88} />
                  </div>
                  <p className="mt-6 text-xl text-slate-500">
                    Make &amp; share delivery challan with your customers &amp; convert it to sale
                    whenever you want.
                  </p>
                  <button
                    onClick={() => setEntry(true)}
                    className="mt-7 rounded bg-[#f5a623] px-6 py-3 font-semibold text-white shadow"
                  >
                    Add Your First Delivery Challan
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] border-collapse text-sm">
                  <thead className="bg-[#f1f3f6] text-xs text-[#47698c]">
                    <tr>
                      <th className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={
                            visible.length > 0 && visible.every((row) => selected.includes(row.id))
                          }
                          onChange={() =>
                            setSelected(
                              visible.every((row) => selected.includes(row.id))
                                ? []
                                : visible.map((row) => row.id),
                            )
                          }
                        />
                      </th>
                      {[
                        "DATE",
                        "PARTY",
                        "CHALLAN NO.",
                        "DUE DATE",
                        "TOTAL AMOUNT",
                        "STATUS",
                        "ACTION",
                        "",
                      ].map((heading, index) => (
                        <th key={`${heading}-${index}`} className="px-3 py-2 text-left font-medium">
                          <span className="flex items-center justify-between">
                            {heading}
                            {heading && !["ACTION"].includes(heading) && (
                              <SlidersHorizontal size={14} />
                            )}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => {
                      const convertedInvoiceNo = String(row.payload.convertedToInvoiceNo || "");
                      const convertedSaleId = String(row.payload.convertedToSale || "");
                      const isConverted = Boolean(convertedInvoiceNo && convertedSaleId);
                      return (
                        <tr key={row.id} className="border-t border-[#e6ebf1] hover:bg-[#f8fafc]">
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={selected.includes(row.id)}
                              onChange={() => toggle(row.id)}
                            />
                          </td>
                          <td className="px-3 py-2.5">{prettyDate(row.payload.date)}</td>
                          <td className="px-3 py-2.5 font-medium">
                            {String(row.payload.party || "—")}
                          </td>
                          <td className="px-3 py-2.5 text-[#47698c]">
                            {String(row.payload.invoiceNo || row.title)}
                          </td>
                          <td className="px-3 py-2.5">
                            {prettyDate(row.payload.dueDate || row.payload.date)}
                          </td>
                          <td className="px-3 py-2.5 text-right">{money(row.payload.total)}</td>
                          <td className="px-3 py-2.5">
                            {isConverted ? (
                              <span>
                                Closed{" "}
                                <span className="ml-1 text-xs text-slate-400">
                                  {prettyDate(row.payload.convertedAt)}
                                </span>
                              </span>
                            ) : (
                              String(row.payload.paymentStatus || "Open")
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {isConverted ? (
                              <button
                                onClick={() =>
                                  router.push(
                                    `/workspace/sale-invoices/${encodeURIComponent(convertedSaleId)}/preview`,
                                  )
                                }
                                className="text-sm text-[#47698c] hover:underline"
                              >
                                Converted To Invoice No. {convertedInvoiceNo}
                              </button>
                            ) : (
                              <button
                                onClick={() => void openSale(row)}
                                className="text-sm text-[#47698c] hover:underline"
                              >
                                CONVERT TO SALE
                              </button>
                            )}
                          </td>
                          <td data-delivery-menu className="px-3 py-2.5">
                            <button
                              data-delivery-menu
                              onClick={(event) => {
                                if (menu?.id === row.id) {
                                  setMenu(null);
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                setMenu({
                                  id: row.id,
                                  top: Math.min(rect.bottom + 6, window.innerHeight - 152),
                                  left: Math.max(
                                    12,
                                    Math.min(rect.right - 176, window.innerWidth - 188),
                                  ),
                                });
                              }}
                            >
                              <MoreVertical size={18} />
                            </button>
                            {menu?.id === row.id && (
                              <div
                                data-delivery-menu
                                className="fixed z-[120] w-44 overflow-hidden rounded-md border border-[#dce2ea] bg-white py-1 shadow-xl"
                                style={{ top: menu.top, left: menu.left }}
                              >
                                <button
                                  className="block w-full px-4 py-2 text-left hover:bg-slate-50"
                                  onClick={() => {
                                    setDraft(row);
                                    setMenu(null);
                                  }}
                                >
                                  View / Edit
                                </button>
                                <button
                                  className="block w-full px-4 py-2 text-left hover:bg-slate-50"
                                  onClick={() =>
                                    router.push(`/workspace/delivery-challans/${row.id}/preview`)
                                  }
                                >
                                  Preview / Print
                                </button>
                                <button
                                  className="block w-full px-4 py-2 text-left text-red-600 hover:bg-red-50"
                                  onClick={() => void remove(row)}
                                >
                                  Delete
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
            )}
            <footer className="absolute inset-x-0 bottom-0 border-t border-[#dce2ea] bg-white px-3 py-2 text-sm">
              Total Amount: <span className="font-semibold text-[#202b38]">{money(total)}</span>
            </footer>
          </section>
        </>
      )}
      {entry && (
        <TransactionEntryModal
          kind="delivery-challan"
          onClose={() => {
            setEntry(false);
            void load();
          }}
        />
      )}{" "}
      {draft && (
        <TransactionEntryModal
          kind={draft.payload.sourceDeliveryChallanId ? "sale" : "delivery-challan"}
          conversionDraft={
            draft.payload.sourceDeliveryChallanId ? { payload: draft.payload } : undefined
          }
          existingRecord={draft.payload.sourceDeliveryChallanId ? undefined : draft}
          onClose={() => {
            setDraft(null);
            void load();
          }}
        />
      )}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4">
          <section className="w-full max-w-3xl rounded-lg bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b px-6 py-5">
              <h2 className="text-2xl font-semibold">Select challans to attach</h2>
              <button onClick={() => setBulkOpen(false)}>
                <X size={28} />
              </button>
            </header>
            <div className="p-5">
              <label className="block max-w-sm text-sm font-semibold text-blue-600">
                Customer
                <CustomSelect
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  className="mt-1 block h-11 w-full rounded border border-blue-500 px-3 text-slate-800"
                >
                  <option value="">All selected customers</option>
                  {[
                    ...new Set(rows.map((row) => String(row.payload.party || "")).filter(Boolean)),
                  ].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </CustomSelect>
              </label>
              <div className="mt-5 overflow-hidden border">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-3">Select</th>
                      <th>Date</th>
                      <th>Challan No.</th>
                      <th>Due Date</th>
                      <th>Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter(
                        (row) =>
                          selected.includes(row.id) &&
                          (!customer || String(row.payload.party || "") === customer),
                      )
                      .map((row) => (
                        <tr key={row.id} className="border-t">
                          <td className="p-3 text-center">
                            <input type="checkbox" checked readOnly />
                          </td>
                          <td>{prettyDate(row.payload.date)}</td>
                          <td>{String(row.payload.invoiceNo || row.title)}</td>
                          <td>{prettyDate(row.payload.dueDate || row.payload.date)}</td>
                          <td>{money(row.payload.total)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
            <footer className="flex justify-end gap-3 border-t p-4">
              <button
                onClick={() => setBulkOpen(false)}
                className="rounded-full px-5 py-3 font-semibold text-slate-500"
              >
                Cancel
              </button>
              <button
                onClick={attach}
                className="rounded-full bg-[#47698c] px-6 py-3 font-semibold text-white"
              >
                Attach {selected.length} Challans
              </button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
