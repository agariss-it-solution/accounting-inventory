"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownUp, Filter, MoreVertical, Search, X } from "lucide-react";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";

type ChequeRow = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  payload: Record<string, unknown>;
};
type HistoryRow = {
  id: string;
  title: string;
  createdAt: string;
  payload: Record<string, unknown>;
};
type Business = { id: string; firms?: { id: string; name: string }[] };
type BankAccount = { id: string; title: string; status: string };
const amountText = (amount: unknown) =>
  `₹ ${Number(amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function ChequesPage() {
  const { settings } = useBusinessName();
  const [business, setBusiness] = useState<Business | null>(null);
  const [rows, setRows] = useState<ChequeRow[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState("");
  const [removeTarget, setRemoveTarget] = useState<ChequeRow | null>(null);
  const [historyRow, setHistoryRow] = useState<ChequeRow | null>(null);
  const [historyEvents, setHistoryEvents] = useState<HistoryRow[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [ascending, setAscending] = useState(false);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [activeCheque, setActiveCheque] = useState<ChequeRow | null>(null);
  const [transferAccount, setTransferAccount] = useState("cash");
  const [transferDate, setTransferDate] = useState(today());
  const [description, setDescription] = useState("");
  const [savingTransfer, setSavingTransfer] = useState(false);
  const [showAddCheque, setShowAddCheque] = useState(false);
  const [chequeType, setChequeType] = useState<"Received" | "Issued">("Received");
  const [chequeName, setChequeName] = useState("");
  const [chequeNo, setChequeNo] = useState("");
  const [chequeAmount, setChequeAmount] = useState("");
  const [chequeDate, setChequeDate] = useState(today());
  const [savingCheque, setSavingCheque] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        businessId: business.id,
        ...(business.firms?.[0]?.id ? { firmId: business.firms[0].id } : {}),
      });
      const response = await fetch(`/api/v1/cheques?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load cheque details.");
      setRows(Array.isArray(result.data) ? result.data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load cheque details.");
    } finally {
      setBusy(false);
    }
  }, [business]);

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((result) => setBusiness(result.data?.[0] || null))
      .catch(() => setError("Could not load business details."));
  }, []);
  useEffect(() => {
    if (!business) return;
    const params = new URLSearchParams({
      businessId: business.id,
      ...(business.firms?.[0]?.id ? { firmId: business.firms[0].id } : {}),
    });
    fetch(`/api/v1/bank-accounts?${params}`)
      .then((response) => response.json())
      .then((result) => {
        setAccounts(
          (Array.isArray(result.data) ? result.data : []).filter(
            (account: BankAccount) => account.status === "ACTIVE",
          ),
        );
      })
      .catch(() => undefined);
  }, [business]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const dismiss = (event: MouseEvent) => {
      if (!(event.target as Element).closest("[data-cheque-menu]")) setMenuId("");
    };
    document.addEventListener("mousedown", dismiss);
    return () => document.removeEventListener("mousedown", dismiss);
  }, []);

  const visibleRows = useMemo(() => {
    const filtered = rows.filter((row) => {
      const p = row.payload;
      return `${row.title} ${p.name || ""} ${p.party || ""} ${p.chequeNo || ""} ${p.referenceNo || ""} ${p.status || ""} ${p.chequeType || ""}`
        .toLowerCase()
        .includes(query.toLowerCase());
    });
    return filtered.sort(
      (a, b) =>
        (ascending ? 1 : -1) *
        String(a.payload.date || a.createdAt).localeCompare(String(b.payload.date || b.createdAt)),
    );
  }, [rows, query, ascending]);

  async function archive(row: ChequeRow) {
    if (!business) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/cheques/${row.id}?businessId=${encodeURIComponent(business.id)}`,
      { method: "DELETE" },
    );
    const result = await response.json();
    if (!response.ok) return setError(result.error || "Could not remove cheque record.");
    setRows((current) => current.filter((item) => item.id !== row.id));
    setMenuId("");
    setRemoveTarget(null);
  }

  async function openHistory(row: ChequeRow) {
    if (!business) return;
    setMenuId("");
    setError("");
    try {
      const params = new URLSearchParams({
        businessId: business.id,
        ...(business.firms?.[0]?.id ? { firmId: business.firms[0].id } : {}),
      });
      const response = await fetch(`/api/v1/transaction-history?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load cheque history.");
      const events = (Array.isArray(result.data) ? result.data : []).filter(
        (event: HistoryRow) => event.payload.transactionId === row.id,
      ) as HistoryRow[];
      setHistoryEvents(
        events.length
          ? events
          : [
              {
                id: `created-${row.id}`,
                title: "Created",
                createdAt: row.createdAt,
                payload: { event: "Created", at: row.createdAt },
              },
            ],
      );
      setHistoryRow(row);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load cheque history.");
    }
  }

  function openTransfer(row: ChequeRow) {
    setActiveCheque(row);
    setTransferAccount("cash");
    setTransferDate(today());
    setDescription("");
    setError("");
  }

  async function saveTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !activeCheque) return;
    setSavingTransfer(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/cheques/${activeCheque.id}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          accountId: transferAccount,
          date: transferDate,
          description,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not transfer cheque.");
      setActiveCheque(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not transfer cheque.");
    } finally {
      setSavingTransfer(false);
    }
  }

  async function saveCheque(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    setSavingCheque(true);
    setError("");
    try {
      const response = await fetch("/api/v1/cheques", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          firmId: business.firms?.[0]?.id || null,
          title: chequeNo.trim(),
          payload: {
            chequeNo: chequeNo.trim(),
            chequeType,
            name: chequeName.trim(),
            party: chequeName.trim(),
            amount: Number(chequeAmount),
            date: chequeDate,
            chequeDate,
            status: "Pending",
            sourceResource: "manual-cheque",
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not record cheque.");
      setShowAddCheque(false);
      setChequeName("");
      setChequeNo("");
      setChequeAmount("");
      setChequeDate(today());
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record cheque.");
    } finally {
      setSavingCheque(false);
    }
  }

  return (
    <main className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] p-3 text-[#202b38]">
      <header className="flex shrink-0 items-center justify-between px-1 pb-2">
        <div>
          <h1 className="m-0 text-lg font-semibold">Cheques</h1>
          <p className="mt-0.5 text-sm text-[#64748b]">Cash &amp; Bank › Cheques</p>
        </div>
        <button
          aria-label="Cheque options"
          className="grid h-8 w-8 place-items-center rounded text-[#6285a8] hover:bg-slate-100"
        >
          <MoreVertical size={19} />
        </button>
      </header>
      <section className="flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#dce2ea] px-4">
          <h2 className="m-0 text-sm font-semibold">Transactions</h2>
          <div className="flex items-center gap-2">
            {searchOpen && (
              <input
                autoFocus
                id="cheque-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search transactions..."
                className="h-8 w-56 rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
              />
            )}
            <button
              aria-label="Search transactions"
              onClick={() => setSearchOpen((open) => !open)}
              className="grid h-8 w-8 place-items-center rounded text-[#77869e] hover:bg-slate-100"
            >
              <Search size={18} />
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
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-[#526b89]">
              <tr className="h-[40px] border-b border-[#dce2ea]">
                {[
                  ["Type", "type"],
                  ["Name", "name"],
                  ["Ref No.", "reference"],
                  ["Transaction Date", "date"],
                  ["Amount", "amount"],
                  ["Status", "status"],
                  ["Action", "action"],
                ].map(([label, key]) => (
                  <th key={key} className="px-3 font-medium">
                    <span className="flex items-center justify-between gap-2">
                      {label}
                      {key === "date" ? (
                        <button
                          aria-label="Sort by date"
                          onClick={() => setAscending((value) => !value)}
                        >
                          <ArrowDownUp size={13} />
                        </button>
                      ) : key !== "action" ? (
                        <Filter size={12} className="text-[#7d8794]" />
                      ) : null}
                    </span>
                  </th>
                ))}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => {
                const p = row.payload;
                const incoming = String(p.chequeType || "").toLowerCase() === "received";
                const sourceResource = String(p.sourceResource || "");
                const typeLabel: Record<string, string> = {
                  "purchase-bills": "Purchase",
                  "sale-invoices": "Sale",
                  expenses: "Expense",
                  "payment-in": "Payment In",
                  "payment-out": "Payment Out",
                };
                const dateValue = new Date(String(p.date || row.createdAt));
                const transactionDate = Number.isNaN(dateValue.getTime())
                  ? "—"
                  : dateValue.toLocaleDateString("en-GB");
                const status = String(p.status || "Open");
                return (
                  <tr
                    key={row.id}
                    className="h-[41px] border-b border-[#e6ebf1] hover:bg-[#f8fafc]"
                  >
                    <td className="px-3">
                      {typeLabel[sourceResource] || `Cheque ${incoming ? "Received" : "Issued"}`}
                    </td>
                    <td className="px-3">{String(p.name || p.party || row.title)}</td>
                    <td className="px-3 text-[#47698c]">
                      {String(p.chequeNo || p.referenceNo || row.title)}
                    </td>
                    <td className="px-3">{transactionDate}</td>
                    <td className="px-3 text-right">{amountText(p.amount)}</td>
                    <td className="px-3">{status === "Pending" ? "Open" : status}</td>
                    <td className="px-3">
                      <button
                        disabled={["cleared", "transferred"].includes(status.toLowerCase())}
                        onClick={() => openTransfer(row)}
                        className="text-[#47698c] hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline"
                      >
                        {incoming ? "Deposit" : "Withdraw"}
                      </button>
                    </td>
                    <td className="relative px-2" data-cheque-menu>
                      <button
                        aria-label="Cheque row options"
                        onClick={() => setMenuId((current) => (current === row.id ? "" : row.id))}
                        className="grid h-7 w-7 place-items-center rounded text-[#74839a] hover:bg-white"
                      >
                        <MoreVertical size={16} />
                      </button>
                      {menuId === row.id && (
                        <div
                          data-cheque-menu
                          className="absolute right-2 top-8 z-20 w-36 rounded-md bg-white py-1 shadow-lg ring-1 ring-slate-200"
                        >
                          <button
                            type="button"
                            onClick={() => void openHistory(row)}
                            className="w-full px-3 py-2 text-left text-xs text-[#243b5c] hover:bg-slate-50"
                          >
                            View History
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId("");
                              setError("");
                              setRemoveTarget(row);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50"
                          >
                            Remove record
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!visibleRows.length && (
                <tr>
                  <td colSpan={8} className="p-0">
                    {busy ? (
                      <div className="grid h-48 place-items-center text-sm text-[#6285a8]">
                        Loading cheque details…
                      </div>
                    ) : query ? (
                      <div className="grid h-48 place-items-center text-sm text-[#6285a8]">
                        No matching cheque transactions.
                      </div>
                    ) : (
                      <div className="grid h-48 place-items-center px-4 text-center">
                        <div>
                          <p className="text-base font-semibold text-[#202b38]">
                            No cheque transactions yet
                          </p>
                          <p className="mt-2 max-w-md text-sm text-[#64748b]">
                            Cheque records are created automatically when you select Cheque as the
                            payment type on a sale, purchase, expense, or payment entry.
                          </p>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex h-10 shrink-0 items-center justify-end border-t border-[#e4e9ef] px-4 text-xs text-[#77869e]">
          {visibleRows.length} transactions
        </footer>
      </section>
      {removeTarget && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRemoveTarget(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-[380px] rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 className="m-0 text-lg font-semibold">Remove cheque record?</h2>
            <p className="my-3 text-sm text-[#66738a]">
              Remove the cheque record for “
              {String(
                removeTarget.payload.name || removeTarget.payload.party || removeTarget.title,
              )}
              ”?
            </p>
            <footer className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#6285a8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void archive(removeTarget)}
                className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Remove record
              </button>
            </footer>
          </section>
        </div>
      )}
      {historyRow && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryRow(null);
          }}
        >
          <section className="w-full max-w-[440px] rounded-lg bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-[#dce2ea] px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">Cheque History</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setHistoryRow(null)}
                className="text-[#64748b]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="max-h-80 overflow-auto p-5">
              {historyEvents.map((event) => (
                <div key={event.id} className="border-b py-3 last:border-0">
                  <b>{String(event.payload.event || event.title || "Updated")}</b>
                  <p className="mb-0 mt-1 text-sm text-slate-500">
                    {new Date(String(event.payload.at || event.createdAt)).toLocaleString()}
                  </p>
                </div>
              ))}
              {!historyEvents.length && (
                <p className="m-0 text-sm text-slate-500">No history recorded for this cheque.</p>
              )}
            </div>
            <footer className="flex justify-end border-t border-[#dce2ea] px-5 py-3">
              <button
                type="button"
                onClick={() => setHistoryRow(null)}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#6285a8]"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
      {activeCheque && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveCheque(null);
          }}
        >
          <form
            onSubmit={saveTransfer}
            className="w-full max-w-[420px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex h-14 items-center justify-between border-b border-[#dce2ea] px-5">
              <h2 className="m-0 text-base font-semibold text-[#202b38]">Transfer Cheque</h2>
              <button
                type="button"
                onClick={() => setActiveCheque(null)}
                aria-label="Close"
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="space-y-3 px-5 py-4 text-sm text-[#59627a]">
              <p className="m-0">
                {String(activeCheque.payload.chequeType || "") === "Received"
                  ? "Received From:"
                  : "Paid To:"}{" "}
                <b className="ml-2 text-[#4b5368]">
                  {String(
                    activeCheque.payload.name || activeCheque.payload.party || activeCheque.title,
                  )}
                </b>
              </p>
              <p className="m-0">
                Cheque Amount:{" "}
                <b className="ml-2 text-[#4b5368]">{amountText(activeCheque.payload.amount)}</b>
              </p>
              <p className="m-0">
                Cheque Date:{" "}
                <b className="ml-2 text-[#4b5368]">
                  {activeCheque.payload.chequeDate
                    ? new Date(String(activeCheque.payload.chequeDate)).toLocaleDateString("en-GB")
                    : "-"}
                </b>
              </p>
              <p className="m-0">
                Cheque Ref No.:{" "}
                <b className="ml-2 text-[#4b5368]">
                  {String(
                    activeCheque.payload.chequeNo ||
                      activeCheque.payload.referenceNo ||
                      activeCheque.title ||
                      "-",
                  )}
                </b>
              </p>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">
                  {String(activeCheque.payload.chequeType || "") === "Received"
                    ? "Deposit To"
                    : "Withdraw From"}
                </span>
                <CustomSelect
                  value={transferAccount}
                  onChange={(event) => setTransferAccount(event.target.value)}
                  className="h-10 w-full rounded-md border border-[#dce2ea] bg-white px-3 text-sm text-[#202b38] outline-none focus:border-[#47698c]"
                >
                  <option value="cash">Cash</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.title}
                    </option>
                  ))}
                </CustomSelect>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Transfer Date</span>
                <input
                  required
                  type="date"
                  value={transferDate}
                  onChange={(event) => setTransferDate(event.target.value)}
                  className="h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Description</span>
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Enter Description"
                  className="h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
                />
              </label>
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-3">
              <button
                type="button"
                onClick={() => setActiveCheque(null)}
                className="h-9 rounded-md border border-[#dce2ea] bg-white px-4 text-sm font-medium text-[#344b68]"
              >
                Cancel
              </button>
              <button
                disabled={savingTransfer}
                className="h-9 rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-60"
              >
                {savingTransfer ? "Saving…" : "Transfer"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {showAddCheque && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && !savingCheque && setShowAddCheque(false)
          }
        >
          <form
            onSubmit={saveCheque}
            className="w-full max-w-[500px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex h-14 items-center justify-between border-b border-[#dce2ea] px-5">
              <h2 className="m-0 text-base font-semibold">Record Cheque</h2>
              <button
                type="button"
                onClick={() => setShowAddCheque(false)}
                aria-label="Close"
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="block text-sm font-medium text-[#344b68]">
                Cheque Type
                <CustomSelect
                  value={chequeType}
                  onChange={(event) => setChequeType(event.target.value as typeof chequeType)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#dce2ea] bg-white px-3 text-sm font-normal outline-none focus:border-[#47698c]"
                >
                  <option>Received</option>
                  <option>Issued</option>
                </CustomSelect>
              </label>
              <label className="block text-sm font-medium text-[#344b68]">
                Cheque No.
                <input
                  required
                  value={chequeNo}
                  onChange={(event) => setChequeNo(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none focus:border-[#47698c]"
                  placeholder="Enter cheque number"
                />
              </label>
              <label className="block text-sm font-medium text-[#344b68]">
                {chequeType === "Received" ? "Received From" : "Issued To"}
                <input
                  required
                  value={chequeName}
                  onChange={(event) => setChequeName(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none focus:border-[#47698c]"
                  placeholder="Name or party"
                />
              </label>
              <label className="block text-sm font-medium text-[#344b68]">
                Cheque Amount
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={chequeAmount}
                  onChange={(event) => setChequeAmount(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none focus:border-[#47698c]"
                  placeholder="0.00"
                />
              </label>
              <label className="block text-sm font-medium text-[#344b68] sm:col-span-2">
                Cheque Date
                <input
                  required
                  type="date"
                  value={chequeDate}
                  onChange={(event) => setChequeDate(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none focus:border-[#47698c]"
                />
              </label>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-3">
              <button
                type="button"
                onClick={() => setShowAddCheque(false)}
                className="h-9 rounded-md border border-[#dce2ea] bg-white px-4 text-sm font-medium text-[#344b68]"
              >
                Cancel
              </button>
              <button
                disabled={savingCheque}
                className="h-9 rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-60"
              >
                {savingCheque ? "Saving…" : "Save Cheque"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
