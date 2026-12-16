"use client";

import { useEffect, useMemo, useState } from "react";
import { CirclePlus, MoreVertical, Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import AmountText from "@/components/ui/AmountText";

type Business = { id: string };
type PurchaseOrder = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
const money = (value: unknown) => <AmountText value={value} formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />;
const displayDate = (value: unknown) => {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "—";
};

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const [business, setBusiness] = useState<Business | null>(null);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [query, setQuery] = useState("");
  const [showEntry, setShowEntry] = useState(false);
  const [conversionOrder, setConversionOrder] = useState<PurchaseOrder | null>(null);
  const [menuId, setMenuId] = useState("");
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-purchase-order-menu]")) return;
      setMenuId("");
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [error, setError] = useState("");

  async function loadOrders(activeBusiness?: Business | null) {
    const current = activeBusiness || business;
    if (!current) return;
    const response = await fetch(
      `/api/v1/purchase-orders?businessId=${encodeURIComponent(current.id)}`,
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load purchase orders.");
    setOrders((result.data || []).filter((order: PurchaseOrder) => order.status === "ACTIVE"));
  }
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then(async (result) => {
        const current = result.data?.[0] as Business | undefined;
        if (!current) return;
        setBusiness(current);
        await loadOrders(current);
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load purchase orders."),
      );
  }, []);

  const visibleOrders = useMemo(
    () =>
      orders.filter((order) =>
        `${order.title} ${order.payload.invoiceNo || ""} ${order.payload.party || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [orders, query],
  );

  function convertToPurchase(order: PurchaseOrder) {
    setMenuId("");
    setConversionOrder(order);
  }

  return (
    <main className="min-h-full bg-[#dce8f2] text-[#102641]">
      <header className="border-b-2 border-[#9aabba] bg-white py-4 text-center">
        <h1 className="m-0 text-lg font-semibold tracking-wide text-[#9aa0a6]">ORDERS</h1>
      </header>
      <section className="m-[6px] min-h-[calc(100vh-130px)] bg-white px-3 pb-8 pt-5">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="m-0 text-sm font-semibold">TRANSACTIONS</h2>
          <button
            onClick={() => setShowEntry(true)}
            className="flex h-9 items-center gap-2 rounded-[10px] bg-[#47698c] px-4 text-sm font-semibold text-white shadow-md hover:bg-[#0877db]"
          >
            <CirclePlus size={18} /> Add Purchase Order
          </button>
        </div>
        <label className="flex h-9 w-[266px] items-center gap-2 border border-[#d4d8dc] bg-white px-2 text-[#798795] focus-within:border-[#47698c]">
          <Search size={18} />
          <input
            aria-label="Search purchase orders"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 border-0 text-sm outline-none"
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
            <thead className="bg-[#f8f9fb] text-xs font-semibold text-[#657080]">
              <tr>
                {[
                  "PARTY",
                  "NO.",
                  "DATE",
                  "DUE DATE",
                  "TOTAL AMOUNT",
                  "BALANCE",
                  "TYPE",
                  "STATUS",
                  "ACTION",
                  "",
                ].map((heading, index) => (
                  <th key={`${heading}-${index}`} className="h-[52px] border border-[#e2e6eb] px-3">
                    <span className="flex items-center justify-between gap-2 whitespace-nowrap">
                      {heading}
                      {heading && heading !== "ACTION" && (
                        <SlidersHorizontal size={15} strokeWidth={1.6} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => {
                const payload = order.payload;
                const due = Number(
                  payload.due ??
                    Math.max(0, Number(payload.total || 0) - Number(payload.paid || 0)),
                );
                const overdue =
                  Boolean(payload.dueDate) &&
                  String(payload.dueDate) < new Date().toISOString().slice(0, 10) &&
                  due > 0;
                return (
                  <tr
                    key={order.id}
                    className="bg-[#cde8f7] text-[15px] font-medium hover:bg-[#bee1f3]"
                  >
                    <td className="h-[51px] border border-[#dce2ea] px-3">
                      {String(payload.party || "—")}
                    </td>
                    <td className="border border-[#dce2ea] px-3">
                      {String(payload.invoiceNo || order.title)}
                    </td>
                    <td className="border border-[#dce2ea] px-3">{displayDate(payload.date)}</td>
                    <td className="border border-[#dce2ea] px-3">
                      {displayDate(payload.dueDate || payload.date)}
                    </td>
                    <td className="border border-[#dce2ea] px-3 text-right">
                      {money(payload.total)}
                    </td>
                    <td className="border border-[#dce2ea] px-3 text-right">{money(due)}</td>
                    <td className="border border-[#dce2ea] px-3">Purchase Order</td>
                    <td
                      className={`border border-[#dce2ea] px-3 ${overdue ? "text-[#ff9624]" : "text-[#47698c]"}`}
                    >
                      {overdue ? "Order Overdue" : "Order Open"}
                    </td>
                    <td className="border border-[#dce2ea] px-3">
                      <button
                        onClick={() => convertToPurchase(order)}
                        className="border border-[#ccd1d7] bg-[#f7f7f8] px-3 py-1.5 text-xs font-medium text-[#7681de] shadow-sm hover:bg-white"
                      >
                        CONVERT TO PURCHASE
                      </button>
                    </td>
                    <td data-purchase-order-menu className="relative border border-[#dce2ea] px-3 text-center">
                      <button
                        aria-label="Order actions"
                        onClick={() =>
                          setMenuId((current) => (current === order.id ? "" : order.id))
                        }
                      >
                        <MoreVertical size={19} />
                      </button>
                      {menuId === order.id && (
                        <div className="absolute right-2 top-10 z-20 w-36 rounded border bg-white py-1 text-left text-sm font-normal shadow-lg">
                          <button
                            className="block w-full px-3 py-2 hover:bg-slate-50"
                            onClick={() =>
                              router.push(`/workspace/purchase-orders/${order.id}/preview`)
                            }
                          >
                            Preview
                          </button>
                          <button
                            className="block w-full px-3 py-2 hover:bg-slate-50"
                            onClick={() => convertToPurchase(order)}
                          >
                            Convert to purchase
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!visibleOrders.length && (
                <tr>
                  <td colSpan={10} className="h-[420px] text-center text-sm text-[#718096]">
                    No purchase orders yet. Use <b>Add Purchase Order</b> to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {showEntry && (
        <TransactionEntryModal
          kind="purchase-order"
          onClose={() => {
            setShowEntry(false);
            void loadOrders();
          }}
        />
      )}
      {conversionOrder && (
        <TransactionEntryModal
          kind="purchase"
          conversionDraft={{
            payload: {
              ...conversionOrder.payload,
              invoiceNo: "",
              sourcePurchaseOrderId: conversionOrder.id,
            },
          }}
          onClose={() => {
            setConversionOrder(null);
            void loadOrders();
          }}
        />
      )}
    </main>
  );
}
