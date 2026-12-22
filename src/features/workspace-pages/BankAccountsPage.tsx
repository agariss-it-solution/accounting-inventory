"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  Landmark,
  MoreVertical,
  Plus,
  Printer,
  Search,
  X,
  ChevronDown,
  Filter,
  ArrowDownUp,
} from "lucide-react";
import IfscCodeField, { type IfscDetails } from "@/features/transactions/IfscCodeField";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";

type Business = { id: string; firms?: { id: string; name: string }[] };
type Account = { id: string; title: string; status: string; payload: Record<string, unknown> };
type BankTransaction = {
  id: string;
  title: string;
  createdAt: string;
  status: string;
  payload: Record<string, unknown>;
};
type FilterKey = "type" | "name" | "date" | "amount";
type BankFilter = { operator: string; value: string; secondValue: string; values: string[] };
type LoanTransaction = {
  id: string;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
type LedgerRow = {
  id: string;
  type: string;
  name: string;
  date: string;
  amount: number;
  outgoing: boolean;
  unpaid: boolean;
  opening?: boolean;
  transaction?: BankTransaction;
};
const blankFilter = (operator = "Contains"): BankFilter => ({
  operator,
  value: "",
  secondValue: "",
  values: [],
});
type View = "list" | "add" | "edit";
type BankAction =
  | "Deposit"
  | "Withdraw"
  | "Bank To Cash Transfer"
  | "Cash To Bank Transfer"
  | "Bank To Bank Transfer"
  | "Adjust Bank Balance";

const inputClass =
  "h-[38px] w-full rounded border border-[#dce2ea] bg-white px-3 text-[13px] text-[#202b38] outline-none placeholder:text-[#98a3b7] focus:border-[#47698c]";
const labelClass = "mb-1.5 block text-[13px] text-[#64748b]";
const localDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const formatAmount = (value: unknown) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const outgoingTypes = [
  "Withdraw",
  "Transfer Out",
  "Adjustment Decrease",
  "Processing Fee",
  "EMI Paid",
];
function transactionTypeLabel(row: BankTransaction) {
  const type = String(row.payload.transactionType || "");
  const source = String(row.payload.sourceResource || "");
  if (type === "Unpaid") return "Unpaid";
  if (source === "sale-invoices") return "Sale";
  if (source === "purchase-bills") return "Purchase";
  if (source === "expenses") return "Expense";
  if (source === "loan-transactions") return "EMI Paid";
  if (source === "loan-accounts")
    return /processing fee/i.test(String(row.payload.name || row.title))
      ? "Processing Fee"
      : "Opening Loan";
  if (row.payload.sourceChequeId)
    return outgoingTypes.includes(type) ? "Cheque Withdraw" : "Cheque Deposit";
  if (type === "Deposit") return "Cash Deposit";
  if (type === "Withdraw") return "Cash Withdraw";
  if (type === "Adjustment Increase") return "Bank Adj Increase";
  if (type === "Adjustment Decrease") return "Bank Adj Reduce";
  return type || "Transaction";
}
function transactionNameLabel(row: BankTransaction) {
  const source = String(row.payload.sourceResource || "");
  const name = String(row.payload.name || row.title || "");
  if (source === "loan-accounts" || source === "loan-transactions")
    return name.replace(/^(opening loan|processing fee|loan payment)\s*-\s*/i, "");
  if (source === "sale-invoices") return name.replace(/^sale\s+/i, "");
  if (source === "purchase-bills") return name.replace(/^purchase\s+/i, "");
  if (source === "expenses") return name.replace(/^expense\s+/i, "");
  return name;
}
function transactionIsOutgoing(row: BankTransaction) {
  const type = String(row.payload.transactionType || "");
  const source = String(row.payload.sourceResource || "");
  if (source === "sale-invoices") return false;
  if (source === "purchase-bills" || source === "expenses" || source === "loan-transactions")
    return true;
  if (source === "loan-accounts")
    return /processing fee/i.test(String(row.payload.name || row.title));
  return outgoingTypes.includes(type);
}

export default function BankAccountsPage() {
  const { settings } = useBusinessName();
  const [business, setBusiness] = useState<Business | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [loanTransactions, setLoanTransactions] = useState<LoanTransaction[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [view, setView] = useState<View>("list");
  const [editingId, setEditingId] = useState("");
  const [menuAccountId, setMenuAccountId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);
  const [menuTransactionId, setMenuTransactionId] = useState("");
  const [editTransaction, setEditTransaction] = useState<LedgerRow | null>(null);
  const [deleteTransaction, setDeleteTransaction] = useState<LedgerRow | null>(null);
  const [historyTransaction, setHistoryTransaction] = useState<LedgerRow | null>(null);
  const [historyEvents, setHistoryEvents] = useState<
    { id: string; payload: Record<string, unknown> }[]
  >([]);
  const [editAmount, setEditAmount] = useState("");
  const [editCharges, setEditCharges] = useState("");
  const [editDate, setEditDate] = useState(localDate());
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [transactionKind, setTransactionKind] = useState<BankAction>("Deposit");
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [adjustmentDirection, setAdjustmentDirection] = useState<
    "Increase balance" | "Decrease balance"
  >("Increase balance");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [transactionName, setTransactionName] = useState("");
  const [transactionDescription, setTransactionDescription] = useState("");
  const [transactionDate, setTransactionDate] = useState(localDate());
  const [transactionBusy, setTransactionBusy] = useState(false);
  const [ifscValue, setIfscValue] = useState("");
  const [bankNameValue, setBankNameValue] = useState("");
  const [ifscDetails, setIfscDetails] = useState<IfscDetails | null>(null);
  const [transactionSearchOpen, setTransactionSearchOpen] = useState(false);
  const [transactionSearch, setTransactionSearch] = useState("");
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const [amountSort, setAmountSort] = useState<1 | -1 | 0>(0);
  const [activeFilter, setActiveFilter] = useState<FilterKey | "">("");
  const [filterDraft, setFilterDraft] = useState<BankFilter>(blankFilter());
  const [appliedFilters, setAppliedFilters] = useState<Partial<Record<FilterKey, BankFilter>>>({});
  const [filterPosition, setFilterPosition] = useState({ top: 0, left: 0, width: 208 });

  const load = useCallback(async (businessInfo: Business) => {
    setBusy(true);
    setError("");
    try {
      const query = new URLSearchParams({
        businessId: businessInfo.id,
        ...(businessInfo.firms?.[0]?.id ? { firmId: businessInfo.firms[0].id } : {}),
      });
      const [accountResponse, transactionResponse, loanTransactionResponse] = await Promise.all([
        fetch(`/api/v1/bank-accounts?${query}`),
        fetch(`/api/v1/bank-transactions?${query}`),
        fetch(`/api/v1/loan-transactions?${query}`),
      ]);
      const [accountResult, transactionResult, loanTransactionResult] = await Promise.all([
        accountResponse.json(),
        transactionResponse.json(),
        loanTransactionResponse.json(),
      ]);
      if (!accountResponse.ok)
        throw new Error(accountResult.error || "Could not load bank accounts.");
      if (!transactionResponse.ok)
        throw new Error(transactionResult.error || "Could not load bank transactions.");
      const nextAccounts: Account[] = (
        Array.isArray(accountResult.data) ? accountResult.data : []
      ).filter((row: Account) => row.status === "ACTIVE");
      setAccounts(nextAccounts);
      setTransactions(
        (Array.isArray(transactionResult.data) ? transactionResult.data : []).filter(
          (row: BankTransaction) => row.status === "ACTIVE" && row.payload.bankAccountId,
        ),
      );
      setLoanTransactions(
        (Array.isArray(loanTransactionResult.data) ? loanTransactionResult.data : []).filter(
          (row: LoanTransaction) => row.status === "ACTIVE",
        ),
      );
      setSelectedId((current) =>
        nextAccounts.some((row) => row.id === current) ? current : nextAccounts[0]?.id || "",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load bank accounts.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((result) => {
        const firstBusiness = result.data?.[0] as Business | undefined;
        if (firstBusiness) setBusiness(firstBusiness);
      })
      .catch(() => setError("Could not load your business."));
  }, []);
  useEffect(() => {
    if (business) void load(business);
  }, [business, load]);
  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if (
        (event.target as Element).closest(
          "[data-bank-dropdown], [data-bank-filter], [data-bank-row-menu]",
        )
      )
        return;
      setMenuAccountId("");
      setMenuTransactionId("");
      setShowActionMenu(false);
      setActiveFilter("");
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);

  const selected = accounts.find((account) => account.id === selectedId) || null;
  const editingAccount = accounts.find((account) => account.id === editingId) || null;
  const visibleAccounts = useMemo(
    () =>
      accounts.filter((account) =>
        `${account.title} ${account.payload.bankName || ""} ${account.payload.accountNumber || ""} ${account.payload.openingBalance || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [accounts, query],
  );
  const selectedTransactions = transactions.filter(
    (row) => row.payload.bankAccountId === selectedId,
  );
  const loanTransactionFor = (row: LedgerRow) => {
    const bankRow = row.transaction;
    if (!bankRow) return null;
    const source = String(bankRow.payload.sourceResource || "");
    const sourceId = String(bankRow.payload.sourceTransactionId || "");
    if (source === "loan-transactions")
      return loanTransactions.find((item) => item.id === sourceId) || null;
    if (source === "loan-accounts") {
      const label = String(bankRow.payload.name || bankRow.title).toLowerCase();
      const type = label.startsWith("processing fee")
        ? "Processing Fee"
        : label.startsWith("opening loan")
          ? "Opening Loan"
          : "";
      return type
        ? loanTransactions.find(
            (item) => item.payload.loanAccountId === sourceId && item.payload.type === type,
          ) || null
        : null;
    }
    return null;
  };
  const typeOptions = useMemo(
    () => [
      ...new Set([
        "Sale",
        "Purchase",
        "Expense",
        "EMI Paid",
        "Processing Fee",
        "Opening Loan",
        "Cash Deposit",
        "Cash Withdraw",
        "Bank Adj Increase",
        "Bank Adj Reduce",
        "Opening Balance",
        ...transactions
          .filter((row) => row.payload.bankAccountId === selectedId)
          .map(transactionTypeLabel),
      ]),
    ],
    [transactions, selectedId],
  );
  const visibleLedgerRows = useMemo(() => {
    const rows: LedgerRow[] = selectedTransactions.map((row) => ({
      id: row.id,
      type: transactionTypeLabel(row),
      name: transactionNameLabel(row),
      date: String(row.payload.date || row.createdAt).slice(0, 10),
      amount: Number(row.payload.amount || 0),
      outgoing: transactionIsOutgoing(row),
      unpaid: String(row.payload.transactionType || "") === "Unpaid",
      transaction: row,
    }));
    if (selected)
      rows.push({
        id: `opening-${selected.id}`,
        type: "Opening Balance",
        name: "Opening Balance",
        date: String(selected.payload.asOfDate || localDate()).slice(0, 10),
        amount: Number(selected.payload.openingBalance || 0),
        outgoing: false,
        unpaid: false,
        opening: true,
      });
    const filtered = rows.filter((row) => {
      if (
        !`${row.type} ${row.name} ${row.date} ${row.amount}`
          .toLowerCase()
          .includes(transactionSearch.toLowerCase())
      )
        return false;
      const typeFilter = appliedFilters.type;
      if (
        typeFilter?.values.length &&
        !typeFilter.values.some((value) => value.toLowerCase() === row.type.toLowerCase())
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
          if (amountFilter.secondValue && Number.isFinite(max) && row.amount > max) return false;
        }
      }
      return true;
    });
    filtered.sort((a, b) => {
      if (a.opening || b.opening) return a.opening ? 1 : -1;
      if (amountSort) return amountSort * (a.amount - b.amount);
      const order = a.date.localeCompare(b.date);
      return dateSort === "desc" ? -order : order;
    });
    return filtered;
  }, [selectedTransactions, selected, transactionSearch, appliedFilters, dateSort, amountSort]);
  const currentBalance = selected
    ? selectedTransactions.reduce(
        (balance, row) => {
          const amount = Number(row.payload.amount || 0);
          const type = String(row.payload.transactionType || "");
          if (type === "Unpaid") return balance;
          return balance + (outgoingTypes.includes(type) ? -amount : amount);
        },
        Number(selected.payload.openingBalance || 0),
      )
    : 0;
  const selectedAccountDetails = selected
    ? [
        {
          label: "Bank Name",
          value: String(selected.payload.bankName || "").trim(),
          width: "w-[220px]",
        },
        {
          label: "Account Number",
          value: String(selected.payload.accountNumber || "").trim(),
          width: "w-[115px]",
        },
        {
          label: "IFSC Code",
          value: String(selected.payload.ifsc || "").trim(),
          width: "w-[115px]",
        },
        { label: "UPI ID", value: String(selected.payload.upiId || "").trim(), width: "w-[140px]" },
      ].filter((field) => field.value && field.value !== "—")
    : [];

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
        : blankFilter(key === "name" ? "Contains" : "Equal To"),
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
    setFilterDraft(blankFilter(key === "name" ? "Contains" : "Equal To"));
    setActiveFilter("");
  }

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get("displayName") || "").trim();
    if (!displayName) return setError("Enter an account display name.");
    setBusy(true);
    setError("");
    const payload = {
      displayName,
      openingBalance: Number(data.get("openingBalance") || 0),
      asOfDate: String(data.get("asOfDate") || localDate()),
      accountNumber: String(data.get("accountNumber") || "").trim(),
      ifsc: ifscValue.trim().toUpperCase(),
      upiId: String(data.get("upiId") || "").trim(),
      bankName: bankNameValue.trim(),
      accountHolderName: String(data.get("accountHolderName") || "").trim(),
      printUpiQr: data.get("printUpiQr") === "on",
      printBankDetails: data.get("printBankDetails") === "on",
    };
    try {
      const response = await fetch(
        view === "edit" && editingId
          ? `/api/v1/bank-accounts/${encodeURIComponent(editingId)}`
          : "/api/v1/bank-accounts",
        {
          method: view === "edit" && editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: business.id,
            firmId: business.firms?.[0]?.id || null,
            title: displayName,
            payload,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save bank account.");
      await load(business);
      setSelectedId(String(result.data.id || editingId));
      setView("list");
      setEditingId("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save bank account.");
    } finally {
      setBusy(false);
    }
  }

  async function saveBankTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !selected) return;
    const amount = Number(transactionAmount);
    if (!(amount > 0)) return setError("Enter an amount greater than zero.");
    const source = accounts.find((account) => account.id === fromAccountId) || selected;
    const target = accounts.find((account) => account.id === toAccountId);
    if (transactionKind === "Bank To Bank Transfer" && (!target || target.id === source.id))
      return setError("Choose a different bank account to transfer to.");
    if (transactionKind === "Cash To Bank Transfer" && !target)
      return setError("Choose a bank account to transfer to.");
    setTransactionBusy(true);
    setError("");
    try {
      const transferId =
        globalThis.crypto?.randomUUID?.() ||
        `bank-transfer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const common = {
        amount,
        date: transactionDate,
        description: transactionDescription.trim(),
        reference: transactionName.trim(),
        transferId,
      };
      const writes: {
        resource: "bank-transactions" | "cashbook";
        title: string;
        payload: Record<string, unknown>;
      }[] = [];
      const add = (
        title: string,
        payload: Record<string, unknown>,
        resource: "bank-transactions" | "cashbook" = "bank-transactions",
      ) => writes.push({ resource, title, payload });
      if (transactionKind === "Deposit" || transactionKind === "Withdraw") {
        add(transactionName.trim() || `${transactionKind} ${selected.title}`, {
          ...common,
          bankAccountId: selected.id,
          transactionType: transactionKind,
          name: transactionName.trim() || transactionKind,
        });
      } else if (transactionKind === "Bank To Cash Transfer") {
        add(transactionName.trim() || "Bank To Cash Transfer", {
          ...common,
          bankAccountId: source.id,
          accountName: source.title,
          transactionType: "Transfer Out",
          name: "Cash",
        });
        add(
          transactionName.trim() || "Bank To Cash Transfer",
          {
            ...common,
            accountType: "Cash",
            transactionType: "Cash In",
            name: source.title,
            bankAccountId: source.id,
          },
          "cashbook",
        );
      } else if (transactionKind === "Cash To Bank Transfer" && target) {
        add(transactionName.trim() || "Cash To Bank Transfer", {
          ...common,
          bankAccountId: target.id,
          accountName: target.title,
          transactionType: "Transfer In",
          name: "Cash",
        });
        add(
          transactionName.trim() || "Cash To Bank Transfer",
          {
            ...common,
            accountType: "Cash",
            transactionType: "Cash Out",
            name: target.title,
            bankAccountId: target.id,
          },
          "cashbook",
        );
      } else if (transactionKind === "Bank To Bank Transfer" && target) {
        add(transactionName.trim() || "Bank To Bank Transfer", {
          ...common,
          bankAccountId: source.id,
          counterAccountId: target.id,
          transactionType: "Transfer Out",
          name: target.title,
        });
        add(transactionName.trim() || "Bank To Bank Transfer", {
          ...common,
          bankAccountId: target.id,
          counterAccountId: source.id,
          transactionType: "Transfer In",
          name: source.title,
        });
      } else {
        const type =
          adjustmentDirection === "Increase balance"
            ? "Adjustment Increase"
            : "Adjustment Decrease";
        add(transactionName.trim() || type, {
          ...common,
          bankAccountId: selected.id,
          transactionType: type,
          adjustmentDirection,
          name: transactionName.trim() || "Balance Adjustment",
        });
      }
      const response = await fetch("/api/v1/bank-transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          firmId: business.firms?.[0]?.id || null,
          records: writes,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save bank transaction.");
      await load(business);
      setShowTransactionForm(false);
      setTransactionAmount("");
      setTransactionName("");
      setTransactionDescription("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save bank transaction.");
    } finally {
      setTransactionBusy(false);
    }
  }

  function startTransaction(kind: BankAction) {
    setTransactionKind(kind);
    setTransactionDate(localDate());
    setFromAccountId(selectedId);
    setToAccountId(
      kind === "Cash To Bank Transfer"
        ? selectedId
        : accounts.find((account) => account.id !== selectedId)?.id || "",
    );
    setTransactionAmount("");
    setTransactionName("");
    setTransactionDescription("");
    setError("");
    setShowActionMenu(false);
    setShowTransactionForm(true);
  }

  function openAddAccount() {
    setError("");
    setIfscValue("");
    setBankNameValue("");
    setIfscDetails(null);
    setEditingId("");
    setView("add");
  }

  function openEditAccount(account: Account) {
    setError("");
    setMenuAccountId("");
    setEditingId(account.id);
    setIfscValue(String(account.payload.ifsc || ""));
    setBankNameValue(String(account.payload.bankName || ""));
    setIfscDetails(null);
    setView("edit");
  }

  function openLedgerEdit(row: LedgerRow) {
    setMenuTransactionId("");
    if (row.opening && selected) {
      openEditAccount(selected);
      return;
    }
    const loanRow = loanTransactionFor(row);
    setEditAmount(
      String(loanRow?.payload.principalAmount ?? row.transaction?.payload.amount ?? row.amount),
    );
    setEditCharges(
      String(
        loanRow
          ? Number(loanRow.payload.interestAmount || 0) + Number(loanRow.payload.chargesAmount || 0)
          : 0,
      ),
    );
    setEditDate(
      String(loanRow?.payload.date || row.transaction?.payload.date || row.date).slice(0, 10),
    );
    setEditName(String(row.transaction?.payload.name || row.name));
    setEditDescription(
      String(loanRow?.payload.description || row.transaction?.payload.description || ""),
    );
    setEditTransaction(row);
  }

  async function saveLedgerEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business || !editTransaction?.transaction) return;
    const amount = Number(editAmount);
    if (!Number.isFinite(amount) || amount < 0) return setError("Enter a valid amount.");
    setTransactionBusy(true);
    setError("");
    try {
      const loanRow = loanTransactionFor(editTransaction);
      const response = loanRow
        ? await fetch(`/api/v1/loan-transactions/${encodeURIComponent(loanRow.id)}/action`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "update",
              businessId: business.id,
              date: editDate,
              principalAmount: amount,
              chargesAmount: Number(editCharges || 0),
              description: editDescription,
            }),
          })
        : await fetch(
            `/api/v1/bank-transactions/${encodeURIComponent(editTransaction.transaction.id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                businessId: business.id,
                title: editName.trim() || editTransaction.transaction.title,
                payload: {
                  ...editTransaction.transaction.payload,
                  amount,
                  date: editDate,
                  name: editName.trim() || editTransaction.transaction.title,
                  description: editDescription.trim(),
                },
              }),
            },
          );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update bank transaction.");
      setEditTransaction(null);
      await load(business);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update bank transaction.");
    } finally {
      setTransactionBusy(false);
    }
  }

  async function confirmDeleteLedgerTransaction() {
    if (!business || !deleteTransaction) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    setTransactionBusy(true);
    setError("");
    try {
      let response: Response;
      const loanRow = loanTransactionFor(deleteTransaction);
      if (deleteTransaction.opening && selected) {
        response = await fetch(
          `/api/v1/bank-transactions/opening-${encodeURIComponent(selected.id)}/action`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "delete",
              businessId: business.id,
              bankAccountId: selected.id,
            }),
          },
        );
      } else if (loanRow) {
        response = await fetch(
          `/api/v1/loan-transactions/${encodeURIComponent(loanRow.id)}/action`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "delete", businessId: business.id }),
          },
        );
      } else if (deleteTransaction.transaction) {
        response = await fetch(
          `/api/v1/bank-transactions/${encodeURIComponent(deleteTransaction.transaction.id)}?businessId=${encodeURIComponent(business.id)}`,
          { method: "DELETE" },
        );
      } else return;
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete bank transaction.");
      setDeleteTransaction(null);
      await load(business);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete bank transaction.");
    } finally {
      setTransactionBusy(false);
    }
  }

  async function openLedgerHistory(row: LedgerRow) {
    if (!business) return;
    setMenuTransactionId("");
    setError("");
    try {
      const loanRow = loanTransactionFor(row);
      const historyId =
        row.opening && selected ? `opening-${selected.id}` : loanRow?.id || row.transaction?.id;
      if (!historyId) return;
      const response = loanRow
        ? await fetch(`/api/v1/loan-transactions/${encodeURIComponent(loanRow.id)}/action`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "history", businessId: business.id }),
          })
        : await fetch(`/api/v1/bank-transactions/${encodeURIComponent(historyId)}/action`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "history",
              businessId: business.id,
              ...(row.opening && selected ? { bankAccountId: selected.id } : {}),
            }),
          });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load transaction history.");
      setHistoryEvents(Array.isArray(result.data) ? result.data : []);
      setHistoryTransaction(row);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load transaction history.");
    }
  }

  async function deleteAccount() {
    if (!business || !deleteTarget) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/bank-accounts/${encodeURIComponent(deleteTarget.id)}?businessId=${encodeURIComponent(business.id)}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete bank account.");
      setDeleteTarget(null);
      setMenuAccountId("");
      await load(business);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete bank account.");
    } finally {
      setBusy(false);
    }
  }

  if (view === "add" || view === "edit") {
    return (
      <main className="flex h-full min-h-0 flex-col bg-[#f3f5f8] text-[#202b38]">
        <header className="shrink-0 border-b border-[#dce5ef] bg-white px-5 py-3">
          <h1 className="m-0 text-lg font-semibold">
            {view === "edit" ? "Edit Bank Account" : "Add Bank Account"}
          </h1>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Cash &amp; Bank › Bank Accounts ›{" "}
            {view === "edit" ? "Edit Bank Account" : "Add Bank Account"}
          </p>
        </header>
        <form onSubmit={saveAccount} className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 gap-4 overflow-auto p-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
            <section className="h-fit rounded-md border border-[#dce2ea] bg-white p-4">
              <h2 className="mb-4 text-sm font-semibold">
                {view === "edit" ? "Edit Bank Account" : "Add Bank Account"}
              </h2>
              <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <span className={labelClass}>
                    Account Display Name <b className="text-rose-500">*</b>
                  </span>
                  <input
                    autoFocus
                    required
                    name="displayName"
                    defaultValue={editingAccount?.title || ""}
                    className={inputClass}
                    placeholder="Enter Account Display Name"
                  />
                </label>
                <label>
                  <span className={labelClass}>Opening Balance</span>
                  <input
                    type="number"
                    name="openingBalance"
                    step="0.01"
                    defaultValue={String(editingAccount?.payload.openingBalance ?? "")}
                    className={inputClass}
                    placeholder="Enter Opening Balance"
                  />
                </label>
                <label>
                  <span className={labelClass}>As of Date</span>
                  <input
                    type="date"
                    name="asOfDate"
                    defaultValue={String(editingAccount?.payload.asOfDate || localDate())}
                    className={inputClass}
                  />
                </label>
              </div>
              <details open className="mt-3 border-t border-[#dce2ea] pt-3">
                <summary className="hidden">Bank details</summary>
                <p className="mb-3 text-xs font-medium text-[#526b89]">Bank details</p>
                <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
                  <label>
                    <span className={labelClass}>Account Number</span>
                    <input
                      name="accountNumber"
                      defaultValue={String(editingAccount?.payload.accountNumber || "")}
                      className={inputClass}
                      placeholder="Enter Account Number"
                    />
                  </label>
                  <label>
                    <span className={labelClass}>IFSC Code</span>
                    <IfscCodeField
                      value={ifscValue}
                      onChange={setIfscValue}
                      onBankName={setBankNameValue}
                      onDetails={setIfscDetails}
                      className={inputClass}
                    />
                  </label>
                  <label>
                    <span className={labelClass}>UPI ID for QR Code</span>
                    <input
                      name="upiId"
                      defaultValue={String(editingAccount?.payload.upiId || "")}
                      className={inputClass}
                      placeholder="Enter UPI ID"
                    />
                  </label>
                  <label>
                    <span className={labelClass}>Bank Name</span>
                    <input
                      name="bankName"
                      value={bankNameValue}
                      onChange={(event) => setBankNameValue(event.target.value)}
                      className={inputClass}
                      placeholder="Enter Bank Name"
                    />
                    {ifscDetails && (
                      <div className="mt-2 rounded-md border border-[#dce2ea] bg-[#f8fafc] px-3 py-2 text-sm text-[#475569]">
                        <span className="font-medium text-[#202b38]">{ifscDetails.bankName}</span>
                        <span className="ml-1 text-[#64748b]">
                          —{" "}
                          {[ifscDetails.branch, ifscDetails.city, ifscDetails.state]
                            .filter(Boolean)
                            .join(" · ") || "Branch details found"}
                        </span>
                      </div>
                    )}
                  </label>
                  <label className="md:col-span-2">
                    <span className={labelClass}>Account Holder Name</span>
                    <input
                      name="accountHolderName"
                      defaultValue={String(editingAccount?.payload.accountHolderName || "")}
                      className={inputClass}
                      placeholder="Enter Account Holder Name"
                    />
                  </label>
                </div>
              </details>
              {/* <div className="mt-5 space-y-3 text-[13px] text-[#4b556b]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="printUpiQr"
                    defaultChecked={Boolean(editingAccount?.payload.printUpiQr)}
                    className="accent-[#47698c]"
                  />
                  Print offline UPI QR on Invoices (Only UPI, No automatic reconciliation){" "}
                  <span title="Prints a static UPI QR on invoices." className="text-[#64748b]">
                    ⓘ
                  </span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="printBankDetails"
                    defaultChecked={Boolean(editingAccount?.payload.printBankDetails)}
                    className="accent-[#47698c]"
                  />
                  Print Bank Details on Invoices{" "}
                  <span
                    title="Prints this account's bank details on invoices."
                    className="text-[#64748b]"
                  >
                    ⓘ
                  </span>
                </label>
              </div> */}
              {error && (
                <p role="alert" className="mt-4 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </section>
            <aside className="h-fit rounded-md border border-[#dce2ea] bg-white p-4">
              <h2 className="text-sm font-semibold">Why add a bank account</h2>
              <div className="mt-3 space-y-4 text-xs text-[#64748b]">
                {/* <section className="border-t border-[#dce2ea] pt-3"> */}
                {/* <h3 className="font-semibold text-[#202b38]">Print Bank Details on Invoices</h3> */}
                {/* <p className="mt-1">
                    Print account details on invoices and receive payments via NEFT/RTGS/IMPS.
                  </p> */}
                {/* </section> */}
                <section className="border-t border-[#dce2ea] pt-3">
                  <h3 className="font-semibold text-[#202b38]">Unlimited Payment Types</h3>
                  <p className="mt-1">Record transactions by banks, UPI, net banking and cards.</p>
                </section>
                <section className="border-t border-[#dce2ea] pt-3">
                  <h3 className="font-semibold text-[#202b38]">Print UPI QR Code on Invoices</h3>
                  <p className="mt-1">
                    Print a QR code on invoices or send payment links to customers.
                  </p>
                </section>
              </div>
            </aside>
          </div>
          {/* <div className="grid shrink-0 gap-3 border-t border-[#e7edf4] bg-white p-3 md:grid-cols-3">
            <article className="rounded-md bg-[#e8f3ff] px-4 py-3"><b className="flex items-center gap-2 text-sm"><Printer size={18} className="text-[#0784ed]" />Print Bank Details on Invoices</b><p className="mb-0 mt-1 text-xs text-[#6285a8]">Print account details on invoices and get payments via NEFT/RTGS/IMPS.</p></article>
            <article className="rounded-md bg-[#e8f3ff] px-4 py-3"><b className="flex items-center gap-2 text-sm"><Landmark size={18} className="text-[#0784ed]" />Unlimited Payment Types</b><p className="mb-0 mt-1 text-xs text-[#6285a8]">Record transactions by banks, UPI, net banking and cards.</p></article>
            <article className="rounded-md bg-[#e8f3ff] px-4 py-3"><b className="flex items-center gap-2 text-sm"><CreditCard size={18} className="text-[#0784ed]" />Print UPI QR Code on Invoices</b><p className="mb-0 mt-1 text-xs text-[#6285a8]">Print a QR code on invoices or send payment links.</p></article>
          </div> */}
          <footer className="m-4 mt-0 flex h-[48px] shrink-0 items-center justify-end gap-2 rounded-md border border-[#dce2ea] bg-white px-4">
            <button
              type="button"
              onClick={() => {
                setView("list");
                setError("");
                setEditingId("");
              }}
              className="rounded border border-[#dce2ea] bg-white px-4 py-2 text-[13px] text-[#202b38]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !business}
              className="rounded bg-[#47698c] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save Details"}
            </button>
          </footer>
        </form>
      </main>
    );
  }

  return (
    <main className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] text-[#202b38]">
      <header className="flex shrink-0 items-center bg-white px-5 py-3">
        <div>
          <h1 className="m-0 text-lg font-semibold">Bank Accounts</h1>
          <p className="mt-0.5 text-sm text-[#64748b]">Cash &amp; Bank › Bank Accounts</p>
        </div>
      </header>
      {error && (
        <div
          role="alert"
          className="mx-3 mt-2 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {!accounts.length ? (
        <section className="grid min-h-0 flex-1 place-items-center px-4 py-8">
          <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-sm">
            <div className="border-b border-[#dce2ea] bg-[#f8fafc] px-6 py-5 text-left sm:px-8">
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#e8f0f8] text-[#47698c]">
                  <Landmark size={25} />
                </div>
                <div>
                  <h2 className="m-0 text-xl font-semibold">Set up your bank accounts</h2>
                  <p className="mb-0 mt-1 text-sm text-[#64748b]">
                    Add an account to track balances, receive payments, and manage transfers.
                  </p>
                </div>
              </div>
            </div>
            <div className="p-6 sm:p-8">
              <div className="grid gap-3 text-left md:grid-cols-3">
                <div className="rounded-lg border border-[#dce2ea] p-4">
                  <Printer size={19} className="mb-3 text-[#47698c]" />
                  <b className="block text-sm">Print bank details</b>
                  <p className="mb-0 mt-1 text-sm text-[#64748b]">
                    Show account details on your invoices for easier payments.
                  </p>
                </div>
                <div className="rounded-lg border border-[#dce2ea] p-4">
                  <Landmark size={19} className="mb-3 text-[#47698c]" />
                  <b className="block text-sm">Manage every payment type</b>
                  <p className="mb-0 mt-1 text-sm text-[#64748b]">
                    Record bank, UPI, net-banking, and card transactions.
                  </p>
                </div>
                <div className="rounded-lg border border-[#dce2ea] p-4">
                  <CreditCard size={19} className="mb-3 text-[#47698c]" />
                  <b className="block text-sm">Share UPI QR codes</b>
                  <p className="mb-0 mt-1 text-sm text-[#64748b]">
                    Enable QR payments on invoices and payment links.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  onClick={openAddAccount}
                  className="flex h-10 items-center gap-2 rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
                >
                  <Plus size={17} />
                  Add Bank Account
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="account-panes flex min-h-0 flex-1 gap-3 overflow-hidden p-3">
          <aside className="flex w-[310px] shrink-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="flex items-center justify-between px-3 pt-3">
              <h2 className="m-0 text-sm font-semibold">Banks</h2>
              <button
                onClick={openAddAccount}
                className="flex h-8 items-center gap-1 rounded bg-[#47698c] px-3 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                <Plus size={14} />
                Add Bank
              </button>
            </div>
            <label className="m-3 flex h-9 items-center gap-2 rounded-md border border-[#dce2ea] px-3 text-[#6285a8]">
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by Account/Amount"
                className="min-w-0 flex-1 text-sm outline-none"
              />
            </label>
            <div className="grid grid-cols-[1fr_95px] border-y bg-[#f3f5f8] px-3 py-2 text-xs font-medium text-[#6285a8]">
              <span>Account Name</span>
              <span className="text-right">Amount</span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {visibleAccounts.map((account) => {
                const balance = transactions
                  .filter((row) => row.payload.bankAccountId === account.id)
                  .reduce(
                    (sum, row) => {
                      const type = String(row.payload.transactionType || "");
                      if (type === "Unpaid") return sum;
                      return (
                        sum +
                        (outgoingTypes.includes(type) ? -1 : 1) * Number(row.payload.amount || 0)
                      );
                    },
                    Number(account.payload.openingBalance || 0),
                  );
                return (
                  <div
                    key={account.id}
                    className={`relative border-l-[3px] ${selectedId === account.id ? "border-[#47698c] bg-[#eef3f8]" : "border-transparent bg-white hover:bg-slate-50"}`}
                  >
                    <button
                      onClick={() => setSelectedId(account.id)}
                      className="flex w-full flex-col py-3 pl-3 pr-9 text-left"
                    >
                      <span className="flex w-full justify-between text-sm">
                        <span>{account.title}</span>
                        <b className={balance >= 0 ? "text-emerald-600" : "text-rose-600"}>
                          {balance.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </b>
                      </span>
                      <span className="mt-1 text-xs text-[#6285a8]">
                        {account.payload.upiId ? "Online Payment" : "Bank Account"}
                        {account.payload.printBankDetails ? " | Printing" : ""}
                      </span>
                    </button>
                    <button
                      data-bank-dropdown
                      aria-label={`More options for ${account.title}`}
                      onClick={() =>
                        setMenuAccountId((current) => (current === account.id ? "" : account.id))
                      }
                      className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded text-[#75849c] hover:bg-white"
                    >
                      <MoreVertical size={17} />
                    </button>
                    {menuAccountId === account.id && (
                      <div
                        data-bank-dropdown
                        className="absolute right-1 top-8 z-50 w-44 overflow-hidden rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200"
                      >
                        <button
                          onClick={() => openEditAccount(account)}
                          className="block w-full px-4 py-2.5 text-left text-sm text-[#3b4b63] hover:bg-slate-50"
                        >
                          View/Edit
                        </button>
                        <button
                          onClick={() => {
                            setDeleteTarget(account);
                            setMenuAccountId("");
                          }}
                          className="block w-full px-4 py-2.5 text-left text-sm text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!visibleAccounts.length && (
                <p className="p-4 text-sm text-[#6285a8]">No matching bank accounts.</p>
              )}
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            {selected ? (
              <>
                <section className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-[#dce2ea] bg-white p-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="m-0 text-base font-semibold">{selected.title}</h2>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3 text-sm">
                      {selectedAccountDetails.map((field) => (
                        <div key={field.label} className={`${field.width} min-w-0`}>
                          <span className="block text-xs text-[#6285a8]">{field.label}</span>
                          <span title={field.value} className="block truncate font-normal">
                            {field.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="relative" data-bank-dropdown>
                    <div className="flex h-8 overflow-hidden rounded border border-[#47698c] bg-[#47698c] text-xs text-white">
                      <button
                        type="button"
                        data-bank-dropdown
                        onClick={() => setShowActionMenu((open) => !open)}
                        className="px-4 font-semibold hover:bg-[#3c5b7b]"
                      >
                        Deposit / Withdraw
                      </button>
                      <button
                        type="button"
                        data-bank-dropdown
                        aria-label="More bank actions"
                        onClick={() => setShowActionMenu((open) => !open)}
                        className="grid w-8 place-items-center border-l border-white/50 hover:bg-[#3c5b7b]"
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>
                    {showActionMenu && (
                      <div
                        data-bank-dropdown
                        className="absolute right-0 top-10 z-40 w-56 overflow-hidden rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200"
                      >
                        {(
                          [
                            "Bank To Cash Transfer",
                            "Cash To Bank Transfer",
                            "Bank To Bank Transfer",
                            "Adjust Bank Balance",
                          ] as BankAction[]
                        ).map((action, index) => (
                          <button
                            key={action}
                            onClick={() => startTransaction(action)}
                            className={`block w-full px-4 py-2.5 text-left text-sm text-[#3b4b63] hover:bg-slate-50 ${index === 2 ? "border-t" : ""}`}
                          >
                            {action}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
                <section className="min-h-0 flex-1 overflow-auto bg-white">
                  <div className="flex h-[46px] items-center justify-between border-b border-[#dce2ea] px-4">
                    {transactionSearchOpen ? (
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
                      <h3 className="m-0 text-base font-semibold">Transactions</h3>
                    )}
                    <button
                      type="button"
                      aria-label="Search transactions"
                      onClick={() => {
                        setTransactionSearchOpen((open) => !open);
                        setTransactionSearch("");
                      }}
                      className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-slate-100"
                    >
                      <Search size={19} />
                    </button>
                  </div>
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <colgroup>
                      <col className="w-[19%]" />
                      <col className="w-[32%]" />
                      <col className="w-[18%]" />
                      <col className="w-[27%]" />
                      <col className="w-10" />
                    </colgroup>
                    <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-xs text-[#526b89]">
                      <tr>
                        {(["type", "name", "date", "amount"] as FilterKey[]).map((key) => (
                          <th
                            key={key}
                            className="border-b border-r border-[#e3e5e8] px-3 py-2.5 text-left font-normal"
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
                                {key === "date" && (
                                  <button
                                    type="button"
                                    aria-label="Sort by date"
                                    onClick={() => {
                                      setDateSort((sort) => (sort === "desc" ? "asc" : "desc"));
                                      setAmountSort(0);
                                    }}
                                    className="grid h-5 w-4 place-items-center text-[#65758a]"
                                  >
                                    <ArrowDownUp size={12} />
                                  </button>
                                )}
                                {key === "amount" && (
                                  <button
                                    type="button"
                                    aria-label="Sort by amount"
                                    onClick={() => {
                                      setAmountSort((sort) =>
                                        sort === 0 ? 1 : sort === 1 ? -1 : 0,
                                      );
                                    }}
                                    className="grid h-5 w-4 place-items-center text-[#65758a]"
                                  >
                                    <ArrowDownUp size={12} />
                                  </button>
                                )}
                              </span>
                              <button
                                type="button"
                                data-bank-filter
                                aria-label={`Filter ${key}`}
                                onClick={(event) => openFilter(key, event.currentTarget)}
                                className={`grid h-6 w-6 place-items-center rounded hover:bg-slate-100 ${appliedFilters[key] ? "text-[#47698c]" : "text-[#69798d]"}`}
                              >
                                <Filter size={13} />
                              </button>
                            </span>
                          </th>
                        ))}
                        <th className="w-10 border-b border-[#e3e5e8] px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLedgerRows.map((row, index) => (
                        <tr
                          key={row.id}
                          className={`h-[52px] border-b border-slate-100 ${index % 2 ? "bg-[#f3f5f8]" : "bg-white"} transition-colors hover:bg-[#eef3f8]`}
                        >
                          <td className="border-r border-slate-100 px-3 py-4">{row.type}</td>
                          <td className="border-r border-slate-100 px-3 py-4">{row.name}</td>
                          <td className="border-r border-slate-100 px-3 py-4">
                            {new Date(`${row.date}T00:00:00`).toLocaleDateString("en-GB")}
                          </td>
                          <td
                            className={`border-r border-slate-100 px-3 py-4 text-right ${row.unpaid ? "text-amber-600" : row.outgoing ? "text-rose-500" : "text-emerald-500"}`}
                          >
                            {formatAmount(row.amount)}
                          </td>
                          <td
                            data-bank-row-menu
                            className="relative px-2 py-3 text-center text-slate-500"
                          >
                            <button
                              type="button"
                              aria-label={`Actions for ${row.type}`}
                              aria-expanded={menuTransactionId === row.id}
                              onClick={(event) => {
                                event.stopPropagation();
                                setMenuTransactionId((current) =>
                                  current === row.id ? "" : row.id,
                                );
                              }}
                              className="grid h-8 w-full place-items-center rounded"
                            >
                              <MoreVertical size={17} />
                            </button>
                            {menuTransactionId === row.id && (
                              <div
                                data-bank-row-menu
                                className="absolute right-2 top-10 z-40 w-44 rounded-lg bg-white py-1 text-left shadow-xl ring-1 ring-slate-200"
                              >
                                <button
                                  type="button"
                                  onClick={() => openLedgerEdit(row)}
                                  style={{ textAlign: "left" }}
                                  className="block w-full px-4 py-2.5 text-left !text-left text-sm text-[#202b38] hover:bg-slate-50"
                                >
                                  View/Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuTransactionId("");
                                    setDeleteTransaction(row);
                                    setError("");
                                  }}
                                  style={{ textAlign: "left" }}
                                  className="block w-full px-4 py-2.5 text-left !text-left text-sm text-rose-600 hover:bg-rose-50"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void openLedgerHistory(row)}
                                  style={{ textAlign: "left" }}
                                  className="block w-full px-4 py-2.5 text-left !text-left text-sm text-[#202b38] hover:bg-slate-50"
                                >
                                  View History
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      {!visibleLedgerRows.length && (
                        <tr>
                          <td colSpan={5} className="py-14 text-center text-sm text-slate-400">
                            No matching transactions.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  {activeFilter && (
                    <div
                      data-bank-filter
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
                              <label
                                key={option}
                                className="flex cursor-pointer items-center gap-2"
                              >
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
                                activeFilter === "date"
                                  ? "date"
                                  : activeFilter === "amount"
                                    ? "number"
                                    : "text"
                              }
                              value={filterDraft.value}
                              onChange={(event) =>
                                setFilterDraft((current) => ({
                                  ...current,
                                  value: event.target.value,
                                }))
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
                Select a bank account
              </div>
            )}
          </div>
        </section>
      )}
      {editTransaction && (
        <div
          className="fixed inset-0 z-[20500] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditTransaction(null);
          }}
        >
          <form
            onSubmit={saveLedgerEdit}
            className="w-full max-w-md rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">View/Edit {editTransaction.type}</h2>
              <button type="button" aria-label="Close" onClick={() => setEditTransaction(null)}>
                <X size={19} />
              </button>
            </header>
            <div className="space-y-3 p-5">
              {loanTransactionFor(editTransaction) && editTransaction.type === "EMI Paid" && (
                <label className="block">
                  <span className={labelClass}>Principal Amount</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={editAmount}
                    onChange={(event) => setEditAmount(event.target.value)}
                    className={inputClass}
                  />
                </label>
              )}
              {loanTransactionFor(editTransaction) && editTransaction.type === "Processing Fee" && (
                <label className="block">
                  <span className={labelClass}>Fee Amount</span>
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
              )}
              {(!loanTransactionFor(editTransaction) ||
                !["EMI Paid", "Processing Fee"].includes(editTransaction.type)) && (
                <>
                  <label className="block">
                    <span className={labelClass}>Name</span>
                    <input
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Amount</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={editAmount}
                      onChange={(event) => setEditAmount(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                </>
              )}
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
              {loanTransactionFor(editTransaction) && editTransaction.type === "EMI Paid" && (
                <label className="block">
                  <span className={labelClass}>Interest &amp; Other Charges</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editCharges}
                    onChange={(event) => setEditCharges(event.target.value)}
                    className={inputClass}
                  />
                </label>
              )}
              <label className="block">
                <span className={labelClass}>Description</span>
                <textarea
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  className={`${inputClass} h-[72px] py-2`}
                  placeholder="Add description"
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
                onClick={() => setEditTransaction(null)}
                className="rounded-full bg-slate-100 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={transactionBusy}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {transactionBusy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {deleteTransaction && (
        <div className="fixed inset-0 z-[20500] grid place-items-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 className="m-0 text-lg font-semibold">Delete transaction?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Delete {deleteTransaction.type}{" "}
              {deleteTransaction.name ? `(${deleteTransaction.name})` : ""}?
            </p>
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTransaction(null);
                  setError("");
                }}
                className="rounded-full bg-slate-100 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteLedgerTransaction()}
                disabled={transactionBusy}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {transactionBusy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </section>
        </div>
      )}
      {historyTransaction && (
        <div
          className="fixed inset-0 z-[20500] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryTransaction(null);
          }}
        >
          <section className="w-full max-w-[800px] rounded-lg bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">
                Edit History for {historyTransaction.type}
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
                      <span className="float-right text-sm text-slate-500">
                        {new Date(String(event.payload.at || "")).toLocaleString()}
                      </span>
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
      {showTransactionForm && selected && (
        <div className="fixed inset-0 z-[19000] grid place-items-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveBankTransaction}
            className="w-full max-w-2xl rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">{transactionKind}</h2>
              <button
                type="button"
                onClick={() => setShowTransactionForm(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </header>
            <div className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
              {transactionKind === "Adjust Bank Balance" ? (
                <>
                  <label>
                    <span className={labelClass}>Account Name</span>
                    <CustomSelect value={selected.id} disabled className={inputClass}>
                      <option>{selected.title}</option>
                    </CustomSelect>
                  </label>
                  <label>
                    <span className={labelClass}>Type</span>
                    <CustomSelect
                      value={adjustmentDirection}
                      onChange={(event) =>
                        setAdjustmentDirection(event.target.value as typeof adjustmentDirection)
                      }
                      className={inputClass}
                    >
                      <option>Increase balance</option>
                      <option>Decrease balance</option>
                    </CustomSelect>
                  </label>
                </>
              ) : transactionKind === "Deposit" || transactionKind === "Withdraw" ? (
                <label>
                  <span className={labelClass}>Account Name</span>
                  <CustomSelect value={selected.id} disabled className={inputClass}>
                    <option>{selected.title}</option>
                  </CustomSelect>
                </label>
              ) : (
                <>
                  <label>
                    <span className={labelClass}>From</span>
                    {transactionKind === "Cash To Bank Transfer" ? (
                      <input disabled value="Cash" className={`${inputClass} bg-[#e1e1ec]`} />
                    ) : (
                      <CustomSelect
                        value={fromAccountId}
                        onChange={(event) => {
                          const nextId = event.target.value;
                          setFromAccountId(nextId);
                          if (toAccountId === nextId)
                            setToAccountId(
                              accounts.find((account) => account.id !== nextId)?.id || "",
                            );
                        }}
                        className={inputClass}
                      >
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.title}
                          </option>
                        ))}
                      </CustomSelect>
                    )}
                  </label>
                  <label>
                    <span className={labelClass}>To</span>
                    {transactionKind === "Bank To Cash Transfer" ? (
                      <input disabled value="Cash" className={`${inputClass} bg-[#e1e1ec]`} />
                    ) : transactionKind === "Cash To Bank Transfer" ? (
                      <CustomSelect
                        value={toAccountId}
                        onChange={(event) => setToAccountId(event.target.value)}
                        className={inputClass}
                      >
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.title}
                          </option>
                        ))}
                      </CustomSelect>
                    ) : (
                      <CustomSelect
                        value={toAccountId}
                        onChange={(event) => setToAccountId(event.target.value)}
                        className={inputClass}
                      >
                        {accounts
                          .filter((account) => account.id !== fromAccountId)
                          .map((account) => (
                            <option key={account.id} value={account.id}>
                              {account.title}
                            </option>
                          ))}
                      </CustomSelect>
                    )}
                  </label>
                </>
              )}
              <label>
                <span className={labelClass}>Amount *</span>
                <input
                  autoFocus
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={transactionAmount}
                  onChange={(event) => setTransactionAmount(event.target.value)}
                  className={inputClass}
                  placeholder="Enter amount"
                />
              </label>
              <label>
                <span className={labelClass}>
                  {transactionKind.includes("Transfer") || transactionKind === "Adjust Bank Balance"
                    ? "Adjustment Date"
                    : "Date"}
                </span>
                <input
                  type="date"
                  value={transactionDate}
                  onChange={(event) => setTransactionDate(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label>
                <span className={labelClass}>Reference No.</span>
                <input
                  value={transactionName}
                  onChange={(event) => setTransactionName(event.target.value)}
                  className={inputClass}
                  placeholder="Optional reference"
                />
              </label>
              <label>
                <span className={labelClass}>Description</span>
                <textarea
                  value={transactionDescription}
                  onChange={(event) => setTransactionDescription(event.target.value)}
                  className={`${inputClass} h-[60px] py-2`}
                  placeholder="Add description"
                />
              </label>
              {error && (
                <p role="alert" className="sm:col-span-2 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-3 border-t px-5 py-4">
              <button
                type="button"
                onClick={() => setShowTransactionForm(false)}
                className="rounded-full bg-slate-100 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={transactionBusy}
                className="rounded-full bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {transactionBusy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-[19500] grid place-items-center bg-slate-950/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-bank-account-title"
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl"
          >
            <h2 id="delete-bank-account-title" className="m-0 text-lg font-semibold text-[#202b38]">
              Delete bank account?
            </h2>
            <p className="mt-2 text-sm text-[#6285a8]">
              Delete “{deleteTarget.title}” from your bank accounts?
            </p>
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setDeleteTarget(null);
                  setError("");
                }}
                className="rounded border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => void deleteAccount()}
                disabled={busy}
                className="rounded bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </section>
        </div>
      )}
      {busy && !accounts.length && view === "list" && (
        <div className="sr-only">Loading bank accounts</div>
      )}
    </main>
  );
}

function ChevronMenu() {
  return <span className="ml-1">⌄</span>;
}
