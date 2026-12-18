"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownUp, ChevronDown, Filter, MoreVertical, Search, X } from "lucide-react";

type Business = { id: string; firms?: { id: string; name: string }[] };
type Loan = {
  id: string;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt: string;
};
type Account = { id: string; title: string; status: string };
type LoanTransaction = {
  id: string;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt: string;
};
type LoanHistoryEvent = { id: string; payload: Record<string, unknown> };
type FilterKey = "type" | "date" | "principal" | "charges" | "total";
type LoanFilter = { operator: string; value: string; secondValue: string; values: string[] };
const blankFilter = (operator = "Equal To"): LoanFilter => ({
  operator,
  value: "",
  secondValue: "",
  values: [],
});
const loanTransactionTypes = [
  "Opening Loan",
  "Processing Fee",
  "Loan Adjustment",
  "EMI Paid",
  "Starting Balance",
  "Charges on Loan",
  "Journal Entry",
];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const dateDisplay = (date: unknown) => {
  const parsed = new Date(`${String(date || "").slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString("en-GB");
};
const amount = (value: unknown) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const inputClass =
  "h-[40px] w-full rounded border border-[#dce2ea] bg-white px-3 text-[13px] text-[#202b38] outline-none placeholder:text-[#909bb0] focus:border-[#47698c]";
const labelClass = "mb-1.5 block text-[13px] text-[#64748b]";

export default function LoanAccountsPage() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [banks, setBanks] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<LoanTransaction[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [menuLoanId, setMenuLoanId] = useState("");
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Loan | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [showPaymentMenu, setShowPaymentMenu] = useState(false);
  const [loanAction, setLoanAction] = useState<"take" | "charges" | null>(null);
  const [principal, setPrincipal] = useState("");
  const [interest, setInterest] = useState("");
  const [paidFrom, setPaidFrom] = useState("cash");
  const [paymentDate, setPaymentDate] = useState(today());
  const [paymentDescription, setPaymentDescription] = useState("");
  const [rowMenuId, setRowMenuId] = useState("");
  const [editingTransaction, setEditingTransaction] = useState<LoanTransaction | null>(null);
  const [deleteTransaction, setDeleteTransaction] = useState<LoanTransaction | null>(null);
  const [historyTransaction, setHistoryTransaction] = useState<LoanTransaction | null>(null);
  const [historyEvents, setHistoryEvents] = useState<LoanHistoryEvent[]>([]);
  const [editPrincipal, setEditPrincipal] = useState("");
  const [editCharges, setEditCharges] = useState("");
  const [editDate, setEditDate] = useState(today());
  const [editDescription, setEditDescription] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [transactionSearch, setTransactionSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterKey | "">("");
  const [filterDraft, setFilterDraft] = useState<LoanFilter>(blankFilter());
  const [appliedFilters, setAppliedFilters] = useState<Partial<Record<FilterKey, LoanFilter>>>({});
  const [filterPosition, setFilterPosition] = useState({ top: 0, left: 0, width: 210 });
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const [totalSort, setTotalSort] = useState<1 | -1 | 0>(0);

  const load = useCallback(async () => {
    if (!business) return;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        businessId: business.id,
        ...(business.firms?.[0]?.id ? { firmId: business.firms[0].id } : {}),
      });
      const [loanResponse, bankResponse, transactionResponse] = await Promise.all([
        fetch(`/api/v1/loan-accounts?${params}`),
        fetch(`/api/v1/bank-accounts?${params}`),
        fetch(`/api/v1/loan-transactions?${params}`),
      ]);
      const [loanResult, bankResult, transactionResult] = await Promise.all([
        loanResponse.json(),
        bankResponse.json(),
        transactionResponse.json(),
      ]);
      if (!loanResponse.ok) throw new Error(loanResult.error || "Could not load loan accounts.");
      if (!bankResponse.ok) throw new Error(bankResult.error || "Could not load bank accounts.");
      if (!transactionResponse.ok)
        throw new Error(transactionResult.error || "Could not load loan transactions.");
      const activeLoans: Loan[] = (Array.isArray(loanResult.data) ? loanResult.data : []).filter(
        (row: Loan) => row.status === "ACTIVE",
      );
      setLoans(activeLoans);
      setBanks(
        (Array.isArray(bankResult.data) ? bankResult.data : []).filter(
          (row: Account) => row.status === "ACTIVE",
        ),
      );
      setTransactions(
        (Array.isArray(transactionResult.data) ? transactionResult.data : []).filter(
          (row: LoanTransaction) => row.status === "ACTIVE",
        ),
      );
      setSelectedId((current) =>
        activeLoans.some((loan) => loan.id === current) ? current : activeLoans[0]?.id || "",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load loan accounts.");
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
    void load();
  }, [load]);
  useEffect(() => {
    const closeFilter = (event: MouseEvent) => {
      if (
        (event.target as Element).closest(
          "[data-loan-filter], [data-loan-row-menu], [data-loan-payment-menu]",
        )
      )
        return;
      setActiveFilter("");
      setRowMenuId("");
      setShowPaymentMenu(false);
    };
    document.addEventListener("mousedown", closeFilter);
    return () => document.removeEventListener("mousedown", closeFilter);
  }, []);
  useEffect(() => {
    const closeAccountMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-loan-menu]")) return;
      setMenuLoanId("");
    };
    document.addEventListener("mousedown", closeAccountMenu);
    return () => document.removeEventListener("mousedown", closeAccountMenu);
  }, []);

  const selected = loans.find((loan) => loan.id === selectedId) || null;
  const loanTransactions = useMemo(
    () =>
      transactions
        .filter((row) => row.payload.loanAccountId === selectedId)
        .sort((a, b) =>
          String(b.payload.date || b.createdAt).localeCompare(
            String(a.payload.date || a.createdAt),
          ),
        ),
    [transactions, selectedId],
  );
  const visibleLoanTransactions = useMemo(() => {
    const filtered = loanTransactions.filter((row) => {
      const type = String(row.payload.type || row.title);
      const date = String(row.payload.date || row.createdAt).slice(0, 10);
      const principalValue = Number(row.payload.principalAmount || 0);
      const chargesValue =
        Number(row.payload.interestAmount || 0) + Number(row.payload.chargesAmount || 0);
      const totalValue = Number(row.payload.totalAmount || 0);
      if (
        !`${type} ${date} ${principalValue} ${chargesValue} ${totalValue}`
          .toLowerCase()
          .includes(transactionSearch.toLowerCase())
      )
        return false;
      const typeFilter = appliedFilters.type;
      if (
        typeFilter?.values.length &&
        !typeFilter.values.some((value) => value.toLowerCase() === type.toLowerCase())
      )
        return false;
      const dateFilter = appliedFilters.date;
      if (dateFilter?.value) {
        if (dateFilter.operator === "Equal To" && date !== dateFilter.value) return false;
        if (dateFilter.operator === "Less Than" && date >= dateFilter.value) return false;
        if (dateFilter.operator === "Greater Than" && date <= dateFilter.value) return false;
        if (
          dateFilter.operator === "Range" &&
          (date < dateFilter.value || (dateFilter.secondValue && date > dateFilter.secondValue))
        )
          return false;
      }
      const values: Record<Exclude<FilterKey, "type" | "date">, number> = {
        principal: principalValue,
        charges: chargesValue,
        total: totalValue,
      };
      for (const key of ["principal", "charges", "total"] as const) {
        const filter = appliedFilters[key];
        const value = Number(filter?.value);
        if (!filter?.value || !Number.isFinite(value)) continue;
        const actual = values[key];
        if (filter.operator === "Equal To" && actual !== value) return false;
        if (filter.operator === "Less Than" && actual >= value) return false;
        if (filter.operator === "Greater Than" && actual <= value) return false;
        if (filter.operator === "Range") {
          if (actual < value) return false;
          const max = Number(filter.secondValue);
          if (filter.secondValue && Number.isFinite(max) && actual > max) return false;
        }
      }
      return true;
    });
    filtered.sort((a, b) => {
      if (totalSort)
        return (
          totalSort * (Number(a.payload.totalAmount || 0) - Number(b.payload.totalAmount || 0))
        );
      const dateOrder = String(a.payload.date || a.createdAt)
        .slice(0, 10)
        .localeCompare(String(b.payload.date || b.createdAt).slice(0, 10));
      return dateSort === "desc" ? -dateOrder : dateOrder;
    });
    return filtered;
  }, [loanTransactions, transactionSearch, appliedFilters, dateSort, totalSort]);
  const visibleLoans = loans.filter((loan) =>
    `${loan.title} ${loan.payload.lenderBank || ""} ${loan.payload.accountNumber || ""} ${loan.payload.currentBalance || ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const totalPayment = (Number(principal) || 0) + (Number(interest) || 0);

  function openFilter(key: FilterKey, button: HTMLButtonElement) {
    const bounds = button.getBoundingClientRect();
    const width = key === "type" ? 190 : 210;
    setFilterPosition({
      top: bounds.bottom + 4,
      left: Math.max(8, Math.min(bounds.right - width, window.innerWidth - width - 8)),
      width,
    });
    setFilterDraft(
      appliedFilters[key]
        ? { ...appliedFilters[key]!, values: [...appliedFilters[key]!.values] }
        : blankFilter(),
    );
    setActiveFilter((current) => (current === key ? "" : key));
  }

  function applyFilter() {
    if (!activeFilter) return;
    const key = activeFilter;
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
    if (!activeFilter) return;
    const key = activeFilter;
    setAppliedFilters((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setFilterDraft(blankFilter());
    setActiveFilter("");
  }

  function openEditTransaction(row: LoanTransaction) {
    setRowMenuId("");
    setError("");
    setEditPrincipal(String(row.payload.principalAmount || 0));
    setEditCharges(
      String(Number(row.payload.interestAmount || 0) + Number(row.payload.chargesAmount || 0)),
    );
    setEditDate(String(row.payload.date || today()).slice(0, 10));
    setEditDescription(String(row.payload.description || ""));
    setEditingTransaction(row);
  }

  async function saveTransactionEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !editingTransaction) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/loan-transactions/${encodeURIComponent(editingTransaction.id)}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            businessId: business.id,
            date: editDate,
            principalAmount: Number(editPrincipal || 0),
            chargesAmount: Number(editCharges || 0),
            description: editDescription,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update loan transaction.");
      setEditingTransaction(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update loan transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteTransaction() {
    if (!business || !deleteTransaction) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/loan-transactions/${encodeURIComponent(deleteTransaction.id)}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", businessId: business.id }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete loan transaction.");
      setDeleteTransaction(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete loan transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function openTransactionHistory(row: LoanTransaction) {
    if (!business) return;
    setRowMenuId("");
    setError("");
    try {
      const response = await fetch(
        `/api/v1/loan-transactions/${encodeURIComponent(row.id)}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "history", businessId: business.id }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load loan transaction history.");
      setHistoryEvents(Array.isArray(result.data) ? result.data : []);
      setHistoryTransaction(row);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load loan transaction history.");
    }
  }

  async function submitAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    const form = new FormData(event.currentTarget);
    const currentBalance = Number(form.get("currentBalance"));
    const processingFee = Number(form.get("processingFee") || 0);
    if (!editingLoan && !(currentBalance > 0))
      return setError("Enter a current loan balance greater than zero.");
    if (processingFee < 0) return setError("Processing fee cannot be negative.");
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/v1/loan-account-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingLoan
            ? {
                action: "update",
                businessId: business.id,
                loanAccountId: editingLoan.id,
                accountName: String(form.get("accountName") || "").trim(),
                lenderBank: String(form.get("lenderBank") || ""),
                accountNumber: String(form.get("accountNumber") || ""),
                description: String(form.get("description") || ""),
                interestRate: Number(form.get("interestRate") || 0),
                termMonths: Number(form.get("termMonths") || 0),
              }
            : {
                action: "create",
                businessId: business.id,
                firmId: business.firms?.[0]?.id || null,
                accountName: String(form.get("accountName") || "").trim(),
                lenderBank: String(form.get("lenderBank") || ""),
                accountNumber: String(form.get("accountNumber") || ""),
                description: String(form.get("description") || ""),
                currentBalance,
                asOfDate: String(form.get("asOfDate") || today()),
                receivedFrom: String(form.get("receivedFrom") || "cash"),
                interestRate: Number(form.get("interestRate") || 0),
                termMonths: Number(form.get("termMonths") || 0),
                processingFee,
                processingFeePaidFrom: String(form.get("processingFeePaidFrom") || "cash"),
              },
        ),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save loan account.");
      setShowAdd(false);
      setEditingLoan(null);
      await load();
      setSelectedId(result.data.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save loan account.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteLoan() {
    if (!business || !deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/v1/loan-account-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          businessId: business.id,
          loanAccountId: deleteTarget.id,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete loan account.");
      setDeleteTarget(null);
      setMenuLoanId("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete loan account.");
    } finally {
      setSaving(false);
    }
  }

  async function submitPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !selected) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/v1/loan-account-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "payment",
          businessId: business.id,
          loanAccountId: selected.id,
          principalAmount: Number(principal || 0),
          interestAmount: Number(interest || 0),
          date: paymentDate,
          paidFrom,
          description: paymentDescription,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save loan payment.");
      setShowPayment(false);
      setPrincipal("");
      setInterest("");
      setPaymentDescription("");
      setPaymentDate(today());
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save loan payment.");
    } finally {
      setSaving(false);
    }
  }

  async function submitLoanAction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !selected || !loanAction) return;
    const form = new FormData(event.currentTarget);
    const value = Number(form.get("amount") || 0);
    const transactionName = String(form.get("transactionName") || "").trim();
    if (!(value > 0)) return setError("Enter an amount greater than zero.");
    if (loanAction === "charges" && !transactionName)
      return setError("Enter a transaction type name.");
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/v1/loan-account-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: loanAction === "take" ? "take-more-loan" : "charges-on-loan",
          businessId: business.id,
          loanAccountId: selected.id,
          amount: value,
          date: String(form.get("date") || today()),
          paidFrom: String(form.get("paidFrom") || "cash"),
          transactionName,
          description: String(form.get("description") || ""),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save loan entry.");
      setLoanAction(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save loan entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex h-full min-h-0 flex-col bg-[#f3f5f8] p-4 text-[#202b38]">
      <header className="shrink-0 px-1 pb-3">
        <h1 className="m-0 text-lg font-semibold">Loan Accounts</h1>
        <p className="mt-0.5 text-xs text-[#64748b]">Cash &amp; Bank › Loan Accounts</p>
      </header>
      {error &&
        !showAdd &&
        !showPayment &&
        !loanAction &&
        !editingTransaction &&
        !deleteTransaction &&
        !historyTransaction &&
        !deleteTarget && (
          <p
            role="alert"
            className="m-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
      <section className="account-panes flex min-h-0 flex-1 gap-3 overflow-hidden">
        <aside className="flex w-[270px] shrink-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
          <div className="flex items-center justify-between border-b border-[#dce2ea] px-3 py-2.5">
            <h2 className="text-sm font-semibold">Loan Accounts</h2>
            <button
              onClick={() => {
                setError("");
                setEditingLoan(null);
                setShowAdd(true);
              }}
              className="flex h-7 items-center rounded bg-[#47698c] px-2 text-xs font-semibold text-white hover:bg-[#3c5b7b]"
            >
              ＋ Add Loan
            </button>
          </div>
          <label className="m-3 flex h-8 items-center gap-2 rounded border border-[#dce2ea] px-3 text-[#6285a8]">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by Account/Amount"
              className="min-w-0 flex-1 text-xs outline-none"
            />
          </label>
          <div className="grid grid-cols-[1fr_100px] border-y border-[#dce2ea] bg-[#f3f5f8] px-3 py-2 text-xs font-medium text-[#526b89]">
            <span>Account Name</span>
            <span className="text-right">Amount</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {visibleLoans.map((loan) => (
              <div
                data-loan-menu
                key={loan.id}
                className={`relative flex items-center border-b border-[#e6ebf1] border-l-[3px] ${selectedId === loan.id ? "border-l-[#47698c] bg-[#f1f5f9]" : "border-transparent bg-white hover:bg-[#f8fafc]"}`}
              >
                <button
                  onClick={() => {
                    setSelectedId(loan.id);
                    setMenuLoanId("");
                  }}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 py-4 pl-3 pr-1 text-left text-sm"
                >
                  <span className="truncate">{loan.title}</span>
                  <b className="shrink-0">
                    {amount(loan.payload.outstandingPrincipal ?? loan.payload.currentBalance)}
                  </b>
                </button>
                <button
                  type="button"
                  aria-label={`Actions for ${loan.title}`}
                  onClick={() => setMenuLoanId((current) => (current === loan.id ? "" : loan.id))}
                  className="grid h-9 w-8 shrink-0 place-items-center rounded text-[#78869c]"
                >
                  <MoreVertical size={17} />
                </button>
                {menuLoanId === loan.id && (
                  <div className="absolute right-1 top-[calc(100%-4px)] z-30 w-44 rounded-lg bg-white py-1 text-sm shadow-xl ring-1 ring-black/5">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setEditingLoan(loan);
                        setShowAdd(true);
                        setMenuLoanId("");
                      }}
                      className="block w-full px-4 py-3 text-left hover:bg-slate-50"
                    >
                      View/Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(loan);
                        setMenuLoanId("");
                      }}
                      className="block w-full px-4 py-3 text-left text-rose-600 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
            {!visibleLoans.length && (
              <p className="p-4 text-sm text-[#6285a8]">
                {busy ? "Loading loans…" : "No loan accounts yet."}
              </p>
            )}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
          {selected ? (
            <>
              <section className="flex shrink-0 items-start justify-between gap-4 border-b border-[#dce2ea] bg-white p-4">
                <div className="min-w-0">
                  <h2 className="m-0 text-sm font-semibold">{selected.title}</h2>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-xs">
                    <div>
                      <span className="block text-[#6285a8]">Lending Bank / Agency</span>
                      <b>{String(selected.payload.lenderBank || "—")}</b>
                    </div>
                    <div>
                      <span className="block text-[#6285a8]">Account Number</span>
                      <b>{String(selected.payload.accountNumber || "—")}</b>
                    </div>
                    <div>
                      <span className="block text-[#6285a8]">Balance Amount</span>
                      <b>
                        {amount(
                          selected.payload.outstandingPrincipal ?? selected.payload.currentBalance,
                        )}
                      </b>
                    </div>
                  </div>
                </div>
                <div data-loan-payment-menu className="relative flex shrink-0">
                  <button
                    onClick={() => {
                      setError("");
                      setShowPayment(true);
                      setShowPaymentMenu(false);
                    }}
                    className="flex h-8 items-center rounded-l border border-r-0 border-[#47698c] bg-[#47698c] px-3 text-sm font-semibold text-white"
                  >
                    Make Payment
                  </button>
                  <button
                    type="button"
                    aria-label="More loan actions"
                    aria-expanded={showPaymentMenu}
                    onClick={() => setShowPaymentMenu((open) => !open)}
                    className="grid h-8 w-8 place-items-center rounded-r border border-[#47698c] bg-white text-[#47698c]"
                  >
                    <ChevronDown size={15} />
                  </button>
                  {showPaymentMenu && (
                    <div className="absolute right-0 top-[42px] z-40 min-w-[180px] rounded-lg bg-white py-1 text-sm shadow-xl ring-1 ring-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setLoanAction("take");
                          setShowPaymentMenu(false);
                          setError("");
                        }}
                        className="block w-full px-4 py-2.5 text-left hover:bg-slate-50"
                      >
                        Take more loan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoanAction("charges");
                          setShowPaymentMenu(false);
                          setError("");
                        }}
                        className="block w-full px-4 py-2.5 text-left hover:bg-slate-50"
                      >
                        Charges on Loan
                      </button>
                    </div>
                  )}
                </div>
              </section>
              <section className="min-h-0 flex-1 overflow-auto bg-white">
                <div className="flex h-[48px] items-center justify-between border-b border-[#dce2ea] px-3">
                  {searchOpen ? (
                    <label className="flex h-9 w-72 items-center gap-2 rounded border border-[#dce2ea] px-3 text-[#6285a8]">
                      <Search size={16} />
                      <input
                        autoFocus
                        value={transactionSearch}
                        onChange={(event) => setTransactionSearch(event.target.value)}
                        placeholder="Search transactions"
                        className="min-w-0 flex-1 text-sm outline-none"
                      />
                    </label>
                  ) : (
                    <h3 className="m-0 text-sm font-semibold">Transactions</h3>
                  )}
                  <button
                    type="button"
                    aria-label="Search transactions"
                    onClick={() => {
                      setSearchOpen((open) => !open);
                      setTransactionSearch("");
                    }}
                    className="grid h-8 w-8 place-items-center rounded text-[#6285a8] hover:bg-slate-50"
                  >
                    <Search size={18} />
                  </button>
                </div>
                <table className="w-full min-w-[850px] border-collapse text-left text-xs">
                  <colgroup>
                    <col className="w-[12%]" />
                    <col className="w-[15%]" />
                    <col className="w-[19%]" />
                    <col className="w-[21%]" />
                    <col className="w-[21%]" />
                    <col className="w-10" />
                  </colgroup>
                  <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[#526b89]">
                    <tr>
                      {(["type", "date", "principal", "charges", "total"] as FilterKey[]).map(
                        (key) => (
                          <th key={key} className="border-b border-r px-3 py-3 font-medium">
                            <span className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1">
                                {key === "type"
                                  ? "Type"
                                  : key === "date"
                                    ? "Date"
                                    : key === "principal"
                                      ? "Principal"
                                      : key === "charges"
                                        ? "Interest & Other Charges"
                                        : "Total Amount"}
                                {key === "date" && (
                                  <button
                                    type="button"
                                    aria-label="Sort by date"
                                    onClick={() => {
                                      setDateSort((sort) => (sort === "desc" ? "asc" : "desc"));
                                      setTotalSort(0);
                                    }}
                                    className="grid h-5 w-4 place-items-center"
                                  >
                                    <ArrowDownUp size={12} />
                                  </button>
                                )}
                                {key === "total" && (
                                  <button
                                    type="button"
                                    aria-label="Sort by total amount"
                                    onClick={() =>
                                      setTotalSort((sort) => (sort === 0 ? 1 : sort === 1 ? -1 : 0))
                                    }
                                    className="grid h-5 w-4 place-items-center"
                                  >
                                    <ArrowDownUp size={12} />
                                  </button>
                                )}
                              </span>
                              <button
                                type="button"
                                data-loan-filter
                                aria-label={`Filter ${key}`}
                                onClick={(event) => openFilter(key, event.currentTarget)}
                                className={`grid h-6 w-6 place-items-center rounded hover:bg-slate-100 ${appliedFilters[key] ? "text-[#47698c]" : "text-[#69798d]"}`}
                              >
                                <Filter size={13} />
                              </button>
                            </span>
                          </th>
                        ),
                      )}
                      <th className="w-10 border-b px-2 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLoanTransactions.map((row, index) => (
                      <tr
                        key={row.id}
                        className="h-[52px] border-b border-[#e7edf3] bg-white hover:bg-[#f8fafc]"
                      >
                        <td className="px-3">{String(row.payload.type || row.title)}</td>
                        <td className="px-3">{dateDisplay(row.payload.date || row.createdAt)}</td>
                        <td className="px-3 text-right">
                          {Number(row.payload.principalAmount || 0)
                            ? amount(row.payload.principalAmount)
                            : ""}
                        </td>
                        <td className="px-3 text-right">
                          {Number(row.payload.interestAmount || 0) +
                          Number(row.payload.chargesAmount || 0)
                            ? amount(
                                Number(row.payload.interestAmount || 0) +
                                  Number(row.payload.chargesAmount || 0),
                              )
                            : ""}
                        </td>
                        <td className="px-3 text-right">{amount(row.payload.totalAmount)}</td>
                        <td data-loan-row-menu className="relative px-2 text-[#78869c]">
                          <button
                            type="button"
                            aria-label={`Actions for ${String(row.payload.type || row.title)}`}
                            onClick={() =>
                              setRowMenuId((current) => (current === row.id ? "" : row.id))
                            }
                            className="grid h-8 w-full place-items-center rounded"
                          >
                            <MoreVertical size={16} />
                          </button>
                          {rowMenuId === row.id && (
                            <div className="absolute right-2 top-9 z-40 w-44 rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200">
                              <button
                                type="button"
                                onClick={() => openEditTransaction(row)}
                                className="block w-full px-4 py-2.5 text-left text-sm text-[#202b38] hover:bg-slate-50"
                              >
                                View/Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRowMenuId("");
                                  setError("");
                                  setDeleteTransaction(row);
                                }}
                                className="block w-full px-4 py-2.5 text-left text-sm text-[#202b38] hover:bg-slate-50"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => void openTransactionHistory(row)}
                                className="block w-full px-4 py-2.5 text-left text-sm text-[#202b38] hover:bg-slate-50"
                              >
                                View History
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!visibleLoanTransactions.length && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-[#6285a8]">
                          {transactionSearch
                            ? "No matching transactions."
                            : "No loan transactions yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {activeFilter && (
                  <div
                    data-loan-filter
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
                          {loanTransactionTypes.map((option) => (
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
                          <span className="mb-1.5 block text-xs text-[#64748b]">
                            Select Category
                          </span>
                          <CustomSelect
                            value={filterDraft.operator}
                            onChange={(event) =>
                              setFilterDraft((current) => ({
                                ...current,
                                operator: event.target.value,
                              }))
                            }
                            className="h-[38px] w-full rounded-lg border border-[#dce2ea] bg-white px-3 text-[13px] text-[#4b5568] outline-none focus:border-[#47698c]"
                          >
                            {["Equal To", "Less Than", "Greater Than", "Range"].map((operator) => (
                              <option key={operator}>{operator}</option>
                            ))}
                          </CustomSelect>
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs text-[#64748b]">
                            {activeFilter === "date"
                              ? "Select Date"
                              : activeFilter === "principal"
                                ? "Principal"
                                : activeFilter === "charges"
                                  ? "Interest & Other Charges"
                                  : "Total Amount"}
                          </span>
                          <input
                            type={activeFilter === "date" ? "date" : "number"}
                            value={filterDraft.value}
                            onChange={(event) =>
                              setFilterDraft((current) => ({
                                ...current,
                                value: event.target.value,
                              }))
                            }
                            placeholder={activeFilter === "date" ? "DD/MM/YYYY" : "Enter amount"}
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
                                setFilterDraft((current) => ({
                                  ...current,
                                  secondValue: event.target.value,
                                }))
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
              </section>
            </>
          ) : (
            <div className="grid flex-1 place-items-center bg-white text-sm text-[#6285a8]">
              {busy ? "Loading loan accounts…" : "Select a loan account or add one to get started."}
            </div>
          )}
        </div>
      </section>

      {showAdd && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-slate-950/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowAdd(false);
              setEditingLoan(null);
            }
          }}
        >
          <form
            key={editingLoan?.id || "new-loan"}
            onSubmit={submitAccount}
            className="w-full max-w-[480px] overflow-hidden rounded-md bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#dce2ea] px-4 py-3">
              <h2 className="m-0 text-[15px] font-semibold">
                {editingLoan ? "Update Loan Account" : "Add Loan Account"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setEditingLoan(null);
                }}
                aria-label="Close"
                className="text-[#64748b] hover:text-[#202b38]"
              >
                <X size={18} />
              </button>
            </header>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <input
                name="accountName"
                required
                defaultValue={editingLoan?.title || ""}
                placeholder="Account Name *"
                className={inputClass}
              />
              <input
                name="lenderBank"
                defaultValue={String(editingLoan?.payload.lenderBank || "")}
                placeholder="Lender Bank"
                className={inputClass}
              />
              <input
                name="accountNumber"
                defaultValue={String(editingLoan?.payload.accountNumber || "")}
                placeholder="Account Number"
                className={inputClass}
              />
              <input
                name="description"
                defaultValue={String(editingLoan?.payload.description || "")}
                placeholder="Description"
                className={inputClass}
              />
              <input
                name="currentBalance"
                required
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={
                  editingLoan
                    ? String(
                        editingLoan.payload.outstandingPrincipal ??
                          editingLoan.payload.currentBalance ??
                          "",
                      )
                    : ""
                }
                placeholder="Current Balance *"
                className={inputClass}
                readOnly={!!editingLoan}
              />
              <label className="relative">
                <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-[#64748b]">
                  Balance as of
                </span>
                <input
                  name="asOfDate"
                  type="date"
                  defaultValue={String(editingLoan?.payload.asOfDate || today()).slice(0, 10)}
                  required
                  className={inputClass}
                  readOnly={!!editingLoan}
                />
              </label>
              <label className="relative">
                <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-[#64748b]">
                  Loan received in
                </span>
                <CustomSelect
                  name="receivedFrom"
                  defaultValue={String(editingLoan?.payload.receivedFrom || "cash")}
                  className={inputClass + " mt-1"}
                  disabled={!!editingLoan}
                >
                  <option value="cash">Cash</option>
                  {banks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.title}
                    </option>
                  ))}
                </CustomSelect>
              </label>
              <div className="hidden sm:block" />
              <label className="relative">
                <input
                  name="interestRate"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={String(editingLoan?.payload.interestRate || "")}
                  placeholder="Interest Rate"
                  className={inputClass}
                />
                <span className="pointer-events-none absolute right-3 top-3 text-[11px] text-[#64748b]">
                  % per annum
                </span>
              </label>
              <input
                name="termMonths"
                type="number"
                min="0"
                step="1"
                defaultValue={String(editingLoan?.payload.termMonths || "")}
                placeholder="Term Duration (in Months)"
                className={inputClass}
              />
              <input
                name="processingFee"
                type="number"
                min="0"
                step="0.01"
                defaultValue={String(editingLoan?.payload.processingFee || "")}
                placeholder="Processing Fee"
                className={inputClass}
                readOnly={!!editingLoan}
              />
              <label className="relative">
                <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-[#64748b]">
                  Processing Fee Paid from
                </span>
                <CustomSelect
                  name="processingFeePaidFrom"
                  defaultValue={String(editingLoan?.payload.processingFeePaidFrom || "cash")}
                  className={inputClass + " mt-1"}
                  disabled={!!editingLoan}
                >
                  <option value="cash">Cash</option>
                  {banks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.title}
                    </option>
                  ))}
                </CustomSelect>
              </label>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-rose-600">
                {error}
              </p>
            )}
            <footer className="flex justify-end gap-2 border-t border-[#dce2ea] px-4 py-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowAdd(false);
                  setEditingLoan(null);
                }}
                className="rounded border border-[#dce2ea] px-3 py-1.5 text-xs font-medium text-[#202b38]"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded bg-[#47698c] px-3 py-1.5 text-xs font-semibold text-white shadow disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-loan-title"
            className="w-full max-w-[400px] rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 id="delete-loan-title" className="m-0 text-base font-semibold">
              Delete Loan Account
            </h2>
            <p className="my-3 text-sm text-[#66738a]">
              Delete “{deleteTarget.title}” and its linked loan entries?
            </p>
            {error && (
              <p role="alert" className="mb-3 text-sm text-rose-600">
                {error}
              </p>
            )}
            <footer className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
                className="rounded border px-4 py-2 text-sm text-[#66738a]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void deleteLoan()}
                className="rounded bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Deleting…" : "Delete"}
              </button>
            </footer>
          </div>
        </div>
      )}

      {loanAction && selected && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setLoanAction(null);
          }}
        >
          <form
            onSubmit={submitLoanAction}
            className="w-full max-w-[480px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex h-[60px] items-center justify-between border-b px-4">
              <h2 className="m-0 text-lg font-semibold">
                {loanAction === "take" ? "Take More Loan" : "Charges On Loan"}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setLoanAction(null);
                  setError("");
                }}
              >
                <X size={20} />
              </button>
            </header>
            <div className="space-y-3 p-4">
              {loanAction === "charges" && (
                <label className="block">
                  <span className={labelClass}>
                    Transaction Type Name<span className="text-rose-500">*</span>
                  </span>
                  <input
                    autoFocus
                    required
                    name="transactionName"
                    placeholder="Example: Penalty on Missing EMI"
                    className={inputClass}
                  />
                </label>
              )}
              {loanAction === "take" ? (
                <label className="block">
                  <span className={labelClass}>
                    Increase Loan By<span className="text-rose-500">*</span>
                  </span>
                  <input
                    autoFocus
                    required
                    name="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue="0"
                    className={inputClass}
                  />
                </label>
              ) : (
                <label className="block">
                  <span className={labelClass}>Date</span>
                  <input
                    name="date"
                    required
                    type="date"
                    defaultValue={today()}
                    className={inputClass}
                  />
                </label>
              )}
              {loanAction === "take" && (
                <label className="block">
                  <span className={labelClass}>Date</span>
                  <input
                    name="date"
                    required
                    type="date"
                    defaultValue={today()}
                    className={inputClass}
                  />
                </label>
              )}
              {loanAction === "charges" && (
                <label className="block">
                  <span className={labelClass}>Amount</span>
                  <input
                    name="amount"
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue="0"
                    className={inputClass}
                  />
                </label>
              )}
              <label className="block">
                <span className={labelClass}>Loan Received In</span>
                <CustomSelect name="paidFrom" defaultValue="cash" className={inputClass}>
                  <option value="cash">Cash</option>
                  {banks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.title}
                    </option>
                  ))}
                </CustomSelect>
              </label>
              {loanAction === "take" && (
                <label className="block">
                  <span className={labelClass}>Description</span>
                  <textarea
                    name="description"
                    placeholder="Add a note"
                    className="h-[60px] w-full rounded border border-[#dce2ea] px-3 py-2 text-[13px] outline-none focus:border-[#47698c]"
                  />
                </label>
              )}
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-3 border-t px-4 py-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setLoanAction(null);
                  setError("");
                }}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm font-semibold text-[#6285a8]"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {showPayment && selected && (
        <div
          className="fixed inset-0 z-[20000] grid place-items-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowPayment(false);
          }}
        >
          <form
            onSubmit={submitPayment}
            className="w-full max-w-[352px] rounded-lg bg-white shadow-2xl"
          >
            <header className="flex h-14 items-center justify-between border-b border-[#dce2ea] px-5">
              <h2 className="m-0 text-base font-semibold text-[#202b38]">Make Payment</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowPayment(false)}
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="grid gap-x-3 gap-y-4 p-5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Principal Amount</span>
                <input
                  autoFocus
                  type="number"
                  min="0"
                  max={Number(
                    selected.payload.outstandingPrincipal ?? selected.payload.currentBalance,
                  )}
                  step="0.01"
                  value={principal}
                  onChange={(event) => setPrincipal(event.target.value)}
                  placeholder="0"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Interest Amount</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={interest}
                  onChange={(event) => setInterest(event.target.value)}
                  placeholder="0"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Total Amount</span>
                <input
                  readOnly
                  value={totalPayment}
                  className={inputClass + " bg-[#e3e3e3] text-[#98a3b7]"}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Date</span>
                <input
                  required
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-[#344b68]">Paid From</span>
                <CustomSelect
                  value={paidFrom}
                  onChange={(event) => setPaidFrom(event.target.value)}
                  className={inputClass}
                >
                  <option value="cash">Cash</option>
                  {banks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.title}
                    </option>
                  ))}
                </CustomSelect>
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm text-[#344b68]">Description</span>
                <input
                  value={paymentDescription}
                  onChange={(event) => setPaymentDescription(event.target.value)}
                  placeholder="Add a note"
                  className="h-10 w-full rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
                />
              </label>
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600 sm:col-span-2">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-3">
              <button
                type="button"
                onClick={() => setShowPayment(false)}
                className="h-9 rounded-md border border-[#dce2ea] bg-white px-4 text-sm font-medium text-[#344b68]"
              >
                Cancel
              </button>
              <button
                disabled={saving || totalPayment <= 0}
                className="h-9 rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {editingTransaction && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditingTransaction(null);
          }}
        >
          <form
            onSubmit={saveTransactionEdit}
            className="w-full max-w-[440px] rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">Edit Loan Transaction</h2>
              <button type="button" aria-label="Close" onClick={() => setEditingTransaction(null)}>
                <X size={19} />
              </button>
            </header>
            <div className="space-y-3 p-5">
              <div>
                <span className={labelClass}>Type</span>
                <input
                  readOnly
                  value={String(editingTransaction.payload.type || editingTransaction.title)}
                  className={`${inputClass} bg-[#f5f6f8]`}
                />
              </div>
              <label className="block">
                <span className={labelClass}>Principal</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPrincipal}
                  onChange={(event) => setEditPrincipal(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Interest &amp; Other Charges</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={editCharges}
                  onChange={(event) => setEditCharges(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Total Amount</span>
                <input
                  readOnly
                  value={amount(Number(editPrincipal || 0) + Number(editCharges || 0))}
                  className={`${inputClass} bg-[#f5f6f8]`}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Date</span>
                <input
                  required
                  type="date"
                  value={editDate}
                  onChange={(event) => setEditDate(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Description</span>
                <textarea
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  className="h-[70px] w-full rounded border border-[#dce2ea] px-3 py-2 text-[13px] outline-none focus:border-[#47698c]"
                  placeholder="Add a note"
                />
              </label>
              {error && (
                <p role="alert" className="m-0 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-3 border-t px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  setEditingTransaction(null);
                  setError("");
                }}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#6285a8]"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {deleteTransaction && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDeleteTransaction(null);
              setError("");
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 className="m-0 text-lg font-semibold">Delete loan transaction?</h2>
            <p className="mt-2 text-sm text-[#6285a8]">
              Delete “{String(deleteTransaction.payload.type || deleteTransaction.title)}”? The
              linked cash/bank entry and loan balance will also be updated.
            </p>
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            <footer className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTransaction(null);
                  setError("");
                }}
                className="rounded-full bg-[#f3f5f8] px-4 py-2 text-sm text-[#6285a8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteTransaction()}
                disabled={saving}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Deleting…" : "Delete"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {historyTransaction && (
        <div
          className="fixed inset-0 z-[21000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryTransaction(null);
          }}
        >
          <section className="w-full max-w-[800px] rounded-lg bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">
                Edit History for{" "}
                {String(historyTransaction.payload.type || historyTransaction.title)}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setHistoryTransaction(null)}>
                <X size={19} />
              </button>
            </header>
            <div className="grid min-h-[360px] place-items-center overflow-auto p-5">
              {historyEvents.length ? (
                <div className="w-full self-stretch">
                  {historyEvents.map((event) => (
                    <div key={event.id} className="border-b py-3 last:border-0">
                      <b>{String(event.payload.event || "Updated")}</b>
                      <p className="mb-0 mt-1 text-sm text-slate-500">
                        {dateDisplay(event.payload.at)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No edits have been made to this transaction.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
