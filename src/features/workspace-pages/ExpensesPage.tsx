"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import AmountText from "@/components/ui/AmountText";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  CirclePlus,
  CircleX,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Plus,
  MoreVertical,
  Printer,
  Search,
  X,
} from "lucide-react";
import AddPartyModal, { type PartyData } from "@/features/parties/AddPartyModal";
import AddBankAccountModal from "@/features/transactions/AddBankAccountModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";
import { downloadExcelWorkbook } from "@/lib/excelExport";

type Business = { id: string; name?: string; firms?: { id: string; name: string }[] };
type User = { id: string; name: string };
type Expense = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt?: string;
};
type ExpenseTabSnapshot = {
  category: string;
  date: string;
  dateText: string;
  paymentType: string;
  referenceNo: string;
  isPaid: boolean;
  gstEnabled: boolean;
  party: string;
  stateOfSupply: string;
  roundOff: boolean;
  notes: string;
  showDescription: boolean;
  lines: Line[];
  existing: Expense | null;
};
type ExpenseTab = { id: number; label: string; snapshot: ExpenseTabSnapshot | null };
type Line = {
  id: number;
  name: string;
  hsn: string;
  qty: number;
  price: number;
  discount: number;
  discountPercent: number;
  tax: number;
  taxType?: string;
  taxIncluded: boolean;
};
type Party = { id: string; title: string; status: string; payload?: Record<string, unknown> };
type CatalogItem = { id: string; title: string; status: string; payload: Record<string, unknown> };
type BankAccountOption = { id: string; title: string; status: string };
type ExpenseCategory = {
  id: string;
  title: string;
  status: string;
  payload?: Record<string, unknown>;
};
const DEFAULT_EXPENSE_CATEGORIES = ["Petrol", "Rent", "Salary", "Tea", "Transport"];
const INDIAN_STATES_AND_UTS = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const money = (v: unknown) => (
  <AmountText
    value={v}
    formatted={`₹ ${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
  />
);
const displayDate = (v: unknown) => {
  const d = new Date(String(v || ""));
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN");
};

function Entry({
  business,
  expenseRecords,
  hiddenDefaultCategories,
  onClose,
  onSaved,
  existing,
}: {
  business: Business;
  expenseRecords: Expense[];
  hiddenDefaultCategories: string[];
  onClose: () => void;
  onSaved: () => void;
  existing?: Expense | null;
}) {
  const { settings: businessSettings } = useBusinessName();
  const configuredExpenseTaxRates = (
    Array.isArray(businessSettings.taxRates) ? businessSettings.taxRates : []
  ) as { name?: string; rate?: number; type?: string }[];
  const existingPayload = existing?.payload || {};
  const [activeRecord, setActiveRecord] = useState<Expense | null>(existing || null);
  const [category, setCategory] = useState(String(existingPayload.category || ""));
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [date, setDate] = useState(String(existingPayload.date || iso(new Date())));
  const [dateText, setDateText] = useState(() => {
    const [year, month, day] = String(existingPayload.date || iso(new Date())).split("-");
    return `${day}/${month}/${year}`;
  });
  const [paymentType, setPaymentType] = useState(String(existingPayload.paymentType || "Cash"));
  const [referenceNo, setReferenceNo] = useState(String(existingPayload.referenceNo || ""));
  const [isPaid, setIsPaid] = useState(existingPayload.paymentStatus !== "Unpaid");
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const [showAddBankAccount, setShowAddBankAccount] = useState(false);
  const [paymentTypes, setPaymentTypes] = useState<string[]>(() => {
    const saved = String(existingPayload.paymentType || "");
    return ["Cash", "Cheque", ...(saved && !["Cash", "Cheque"].includes(saved) ? [saved] : [])];
  });
  const [bankAccounts, setBankAccounts] = useState<BankAccountOption[]>([]);
  const [gstEnabled, setGstEnabled] = useState(Boolean(existingPayload.gstEnabled));
  const [party, setParty] = useState(String(existingPayload.party || ""));
  const [parties, setParties] = useState<Party[]>([]);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [showAddParty, setShowAddParty] = useState(false);
  const [stateOfSupply, setStateOfSupply] = useState(String(existingPayload.stateOfSupply || ""));
  const [roundOff, setRoundOff] = useState(existingPayload.roundOff !== false);
  const [notes, setNotes] = useState(String(existingPayload.notes || ""));
  const [showDescription, setShowDescription] = useState(Boolean(existingPayload.notes));
  const [activeItemMenu, setActiveItemMenu] = useState<{
    lineId: number;
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [taxMenu, setTaxMenu] = useState<{ lineId: number; top: number; left: number } | null>(
    null,
  );
  const [expenseItemLineId, setExpenseItemLineId] = useState<number | null>(null);
  const [expenseItemDraft, setExpenseItemDraft] = useState({
    name: "",
    hsn: "",
    price: "",
    tax: "0",
    taxIncluded: false,
  });
  const [lines, setLines] = useState<Line[]>(() => {
    const savedItems = Array.isArray(existingPayload.items) ? existingPayload.items : [];
    const restored = savedItems.map((item, index) => {
      const value = item as Partial<Line>;
      return {
        id: index + 1,
        name: String(value.name || ""),
        hsn: String(value.hsn || ""),
        qty: Number(value.qty || 0),
        price: Number(value.price || 0),
        discount: Number(value.discount || 0),
        discountPercent: Number(value.discountPercent || 0),
        tax: Number(value.tax || 0),
        taxType: String(value.taxType || (Number(value.tax || 0) ? "GST" : "")),
        taxIncluded: Boolean(value.taxIncluded),
      };
    });
    return restored.length
      ? restored
      : [
          {
            id: 1,
            name: "",
            hsn: "",
            qty: 0,
            price: 0,
            discount: 0,
            discountPercent: 0,
            tax: 0,
            taxType: "",
            taxIncluded: false,
          },
          {
            id: 2,
            name: "",
            hsn: "",
            qty: 0,
            price: 0,
            discount: 0,
            discountPercent: 0,
            tax: 0,
            taxType: "",
            taxIncluded: false,
          },
        ];
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tabs, setTabs] = useState<ExpenseTab[]>([{ id: 1, label: "Expense #1", snapshot: null }]);
  const [activeTab, setActiveTab] = useState(1);
  const [tabSeq, setTabSeq] = useState(1);
  const [pendingCloseTabId, setPendingCloseTabId] = useState<number | "all" | null>(null);
  useEffect((): (() => void) => {
    window.dispatchEvent(new Event("vyaparflow:expand-sidebar"));
    window.dispatchEvent(
      new CustomEvent("vyaparflow:transaction-entry-open", { detail: "expense" }),
    );
    return () => window.dispatchEvent(new Event("vyaparflow:transaction-entry-close"));
  }, []);
  const expenseNo = String(
    activeRecord?.payload.expenseNo || `EXP-${Date.now().toString().slice(-6)}`,
  );
  const catalogItems = useMemo(() => {
    const seen = new Set<string>();
    return expenseRecords
      .flatMap((record) =>
        (Array.isArray(record.payload.items) ? record.payload.items : []).map((entry, index) => {
          const item = entry as Partial<Line>;
          const title = String(item.name || "").trim();
          return {
            id: `${record.id}-${index}`,
            title,
            status: "ACTIVE",
            payload: {
              purchasePrice: item.price,
              price: item.price,
              rate: item.price,
              salePrice: item.price,
              hsn: item.hsn,
              taxRate: item.tax,
              taxType: item.taxType,
              taxIncluded: item.taxIncluded,
            },
          } satisfies CatalogItem;
        }),
      )
      .filter((item) => {
        const key = item.title.toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [expenseRecords]);
  useEffect(() => {
    if (!gstEnabled) return;
    fetch(`/api/v1/parties?businessId=${encodeURIComponent(business.id)}`)
      .then((response) => response.json())
      .then((result) =>
        setParties((result.data || []).filter((row: Party) => row.status === "ACTIVE")),
      );
  }, [business.id, gstEnabled]);
  useEffect(() => {
    fetch(`/api/v1/expense-categories?businessId=${encodeURIComponent(business.id)}`)
      .then((response) => response.json())
      .then((result) =>
        setCategories(
          (result.data || []).filter((row: ExpenseCategory) => row.status === "ACTIVE"),
        ),
      )
      .catch(() => undefined);
  }, [business.id]);
  useEffect(() => {
    const query = new URLSearchParams({
      businessId: business.id,
      ...(business.firms?.[0]?.id ? { firmId: business.firms[0].id } : {}),
    });
    fetch(`/api/v1/bank-accounts?${query}`)
      .then((response) => response.json())
      .then((result) => {
        const accounts = (Array.isArray(result.data) ? result.data : [])
          .filter((account: { status?: string }) => account.status === "ACTIVE")
          .map((account: BankAccountOption) => ({
            ...account,
            title: String(account.title || "").trim(),
          }))
          .filter((account: BankAccountOption) => account.title);
        setBankAccounts(accounts);
        const names = accounts.map((account: BankAccountOption) => account.title);
        if (names.length) setPaymentTypes((current) => [...new Set([...current, ...names])]);
      })
      .catch(() => undefined);
  }, [business.id, business.firms]);
  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-expense-dropdown]")) return;
      setPartyMenuOpen(false);
      setCategoryMenuOpen(false);
      setActiveItemMenu(null);
      setTaxMenu(null);
      setPaymentMenuOpen(false);
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);
  const lineTotal = (line: Line) => {
    const taxable = Math.max(0, line.qty * line.price - line.discount);
    return gstEnabled && !line.taxIncluded ? taxable + (taxable * line.tax) / 100 : taxable;
  };
  const subTotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const total = roundOff ? Math.round(subTotal) : subTotal;
  const syncEntryRoute = (record: Expense | null) => {
    const entryId = record?.id || "new";
    window.sessionStorage.setItem("vyaparflow-expense-entry", entryId);
    const url = new URL(window.location.href);
    url.searchParams.set("expenseEntry", entryId);
    window.history.replaceState(window.history.state, "", url);
  };
  const takeSnapshot = (): ExpenseTabSnapshot => ({
    category,
    date,
    dateText,
    paymentType,
    referenceNo,
    isPaid,
    gstEnabled,
    party,
    stateOfSupply,
    roundOff,
    notes,
    showDescription,
    lines: lines.map((line) => ({ ...line })),
    existing: activeRecord,
  });
  const applySnapshot = (snapshot: ExpenseTabSnapshot) => {
    setActiveRecord(snapshot.existing);
    setCategory(snapshot.category);
    setDate(snapshot.date);
    setDateText(snapshot.dateText);
    setPaymentType(snapshot.paymentType);
    setReferenceNo(snapshot.referenceNo);
    setIsPaid(snapshot.isPaid);
    setGstEnabled(snapshot.gstEnabled);
    setParty(snapshot.party);
    setStateOfSupply(snapshot.stateOfSupply);
    setRoundOff(snapshot.roundOff);
    setNotes(snapshot.notes);
    setShowDescription(snapshot.showDescription);
    setLines(snapshot.lines.map((line) => ({ ...line })));
    setError("");
    setCategoryMenuOpen(false);
    setPartyMenuOpen(false);
    setPaymentMenuOpen(false);
    setActiveItemMenu(null);
    setTaxMenu(null);
    setShowAddCategory(false);
    setShowAddParty(false);
    setExpenseItemLineId(null);
  };
  const switchTab = (id: number) => {
    if (id === activeTab) return;
    const target = tabs.find((tab) => tab.id === id);
    if (!target?.snapshot) return;
    setTabs((current) =>
      current.map((tab) => (tab.id === activeTab ? { ...tab, snapshot: takeSnapshot() } : tab)),
    );
    applySnapshot(target.snapshot);
    setActiveTab(id);
    syncEntryRoute(target.snapshot.existing);
  };
  const addTab = () => {
    if (tabs.length >= 10) return;
    const id = tabSeq + 1;
    const today = new Date();
    const newSnapshot: ExpenseTabSnapshot = {
      category: "",
      date: iso(today),
      dateText: `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`,
      paymentType: "Cash",
      referenceNo: "",
      isPaid: true,
      gstEnabled: false,
      party: "",
      stateOfSupply: "",
      roundOff: true,
      notes: "",
      showDescription: false,
      lines: [
        {
          id: 1,
          name: "",
          hsn: "",
          qty: 0,
          price: 0,
          discount: 0,
          discountPercent: 0,
          tax: 0,
          taxType: "",
          taxIncluded: false,
        },
        {
          id: 2,
          name: "",
          hsn: "",
          qty: 0,
          price: 0,
          discount: 0,
          discountPercent: 0,
          tax: 0,
          taxType: "",
          taxIncluded: false,
        },
      ],
      existing: null,
    };
    setTabs((current) => [
      ...current.map((tab) => (tab.id === activeTab ? { ...tab, snapshot: takeSnapshot() } : tab)),
      { id, label: `Expense #${id}`, snapshot: newSnapshot },
    ]);
    applySnapshot(newSnapshot);
    setActiveTab(id);
    setTabSeq(id);
    syncEntryRoute(null);
  };
  const removeTab = (id: number) => {
    if (tabs.length === 1) {
      onClose();
      return;
    }
    const index = tabs.findIndex((tab) => tab.id === id);
    const remaining = tabs.filter((tab) => tab.id !== id);
    if (id === activeTab) {
      const next = remaining[Math.min(index, remaining.length - 1)];
      if (next.snapshot) applySnapshot(next.snapshot);
      setActiveTab(next.id);
      syncEntryRoute(next.snapshot?.existing || null);
    }
    setTabs(remaining);
  };
  const requestCloseAll = () => setPendingCloseTabId("all");
  const edit = (
    id: number,
    field: "name" | "qty" | "price" | "discount" | "discountPercent" | "tax",
    value: string,
  ) =>
    setLines((current) =>
      current.map((line) =>
        line.id === id
          ? {
              ...line,
              [field]:
                field === "name"
                  ? value
                  : field === "qty"
                    ? Math.trunc(Number(value || 0))
                    : Number(value || 0),
            }
          : line,
      ),
    );
  const editDiscountPercent = (id: number, value: string) =>
    setLines((current) =>
      current.map((line) => {
        if (line.id !== id) return line;
        const discountPercent = Number(value || 0);
        return {
          ...line,
          discountPercent,
          discount: (line.qty * line.price * discountPercent) / 100,
        };
      }),
    );
  const editDiscountAmount = (id: number, value: string) =>
    setLines((current) =>
      current.map((line) => {
        if (line.id !== id) return line;
        const discount = Number(value || 0);
        const base = line.qty * line.price;
        return { ...line, discount, discountPercent: base ? (discount * 100) / base : 0 };
      }),
    );
  const editLineAmount = (id: number, value: string) => {
    const amount = Math.max(0, Number(value || 0));
    setLines((current) =>
      current.map((line) => {
        if (line.id !== id) return line;
        const qty = line.qty || 1;
        const multiplier = gstEnabled && !line.taxIncluded ? 1 + line.tax / 100 : 1;
        const beforeTax = amount / Math.max(multiplier, 1);
        return {
          ...line,
          name: line.name.trim() || category,
          qty,
          price: (beforeTax + line.discount) / qty,
        };
      }),
    );
  };
  const taxAmount = (line: Line) => {
    const taxable = Math.max(0, line.qty * line.price - line.discount);
    if (!gstEnabled || line.taxIncluded) return 0;
    return (taxable * line.tax) / 100;
  };
  const taxOptions = configuredExpenseTaxRates.length
    ? configuredExpenseTaxRates.map((item) => {
        const label = String(item.name || `GST@${Number(item.rate || 0)}%`);
        const rate = Number(item.rate || 0);
        const type = item.type || (label === "Exempt" ? "Exempt" : label.split("@")[0] || "GST");
        return { label, type, rate };
      })
    : [
        { label: "NONE", type: "NONE", rate: 0 },
        ...[0, 0.25, 3, 5, 12, 18, 28].flatMap((rate) =>
          ["IGST", "GST"].map((type) => ({ label: `${type}@${rate}%`, type, rate })),
        ),
      ];
  const selectLineTax = (lineId: number, type: string, rate: number) => {
    setLines((current) =>
      current.map((line) =>
        line.id === lineId ? { ...line, tax: rate, taxType: type === "NONE" ? "" : type } : line,
      ),
    );
    setTaxMenu(null);
  };
  const saveParty = async (data: PartyData) => {
    const response = await fetch("/api/v1/parties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessId: business.id,
        firmId: business.firms?.[0]?.id || null,
        title: data.name,
        payload: {
          phone: data.phone,
          gstin: data.gstin,
          gstType: data.gstType,
          state: data.state,
          email: data.email,
          billingAddress: data.billingAddress,
          shippingAddress: data.shippingAddress,
          openingBalance: data.openingBalance,
          balanceAsOfDate: data.balanceAsOfDate,
          creditLimit: data.creditLimit,
          customCreditLimit: data.customCreditLimit,
        },
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not save party.");
    setParties((current) => [...current, result.data]);
    setParty(result.data.title);
  };
  const saveCategory = async () => {
    const title = categoryDraft.trim();
    if (!title) return;
    const existing = categories.find((row) => row.title.toLowerCase() === title.toLowerCase());
    if (existing) {
      setCategory(existing.title);
      setShowAddCategory(false);
      return;
    }
    setCategoryBusy(true);
    try {
      const response = await fetch("/api/v1/expense-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          firmId: business.firms?.[0]?.id || null,
          title,
          payload: { kind: "expense-category" },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add expense category.");
      setCategories((current) => [...current, result.data]);
      setCategory(result.data.title);
      setCategoryDraft("");
      setShowAddCategory(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add expense category.");
    } finally {
      setCategoryBusy(false);
    }
  };
  const openExpenseItem = (line: Line) => {
    setActiveItemMenu(null);
    setExpenseItemLineId(line.id);
    setExpenseItemDraft({
      name: line.name,
      hsn: line.hsn,
      price: line.price ? String(line.price) : "",
      tax: String(line.tax),
      taxIncluded: line.taxIncluded,
    });
  };
  const applyCatalogItem = (lineId: number, item: CatalogItem) => {
    const tax = Number(item.payload.taxRate ?? item.payload.tax ?? 0);
    const price = Number(
      item.payload.purchasePrice ??
        item.payload.price ??
        item.payload.rate ??
        item.payload.salePrice ??
        0,
    );
    setLines((current) =>
      current.map((line) =>
        line.id === lineId
          ? {
              ...line,
              name: item.title,
              hsn: String(item.payload.hsn || item.payload.sac || ""),
              qty: line.qty || 1,
              price,
              tax,
              taxType: tax ? String(item.payload.taxType || "GST") : "",
              taxIncluded: Boolean(item.payload.taxIncluded),
            }
          : line,
      ),
    );
    setActiveItemMenu(null);
  };
  const saveExpenseItem = () => {
    const name = expenseItemDraft.name.trim();
    if (!name || expenseItemLineId === null) return;
    setLines((current) =>
      current.map((line) =>
        line.id === expenseItemLineId
          ? {
              ...line,
              name,
              hsn: expenseItemDraft.hsn.trim(),
              qty: line.qty || 1,
              price: Number(expenseItemDraft.price || 0),
              discountPercent: line.discountPercent || 0,
              tax: Number(expenseItemDraft.tax || 0),
              taxIncluded: expenseItemDraft.taxIncluded,
            }
          : line,
      ),
    );
    setExpenseItemLineId(null);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const items = lines.filter((line) => line.name.trim() && line.qty > 0);
    if (!category.trim()) return setError("Enter an expense category.");
    if (gstEnabled && !party) return setError("Select the party for this GST expense.");
    if (!items.length) return setError("Add at least one expense item.");
    if (paymentType === "Cheque" && isPaid && total > 0 && !referenceNo.trim())
      return setError("Enter the cheque reference number.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        activeRecord ? `/api/v1/expenses/${activeRecord.id}` : "/api/v1/expenses",
        {
          method: activeRecord ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: business.id,
            firmId: business.firms?.[0]?.id || null,
            title: expenseNo,
            payload: {
              kind: "expense",
              expenseNo,
              category,
              party: gstEnabled ? party : "",
              stateOfSupply: gstEnabled ? stateOfSupply : "",
              date,
              paymentType,
              referenceNo: paymentType === "Cheque" ? referenceNo.trim() : "",
              paymentStatus: isPaid ? "Paid" : "Unpaid",
              paid: isPaid ? total : 0,
              due: isPaid ? 0 : total,
              gstEnabled,
              items,
              subTotal,
              roundOff,
              roundOffAmount: total - subTotal,
              total,
              amount: total,
              notes,
            },
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save expense.");
      const selectedBank = bankAccounts.find((account) => account.title === paymentType);
      const bankSyncResponse = await fetch("/api/v1/bank-payment-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          sourceTransactionId: result.data.id,
          bankAccountId: selectedBank?.id || null,
          bankAccountName:
            selectedBank?.title || (!["Cash", "Cheque"].includes(paymentType) ? paymentType : null),
          amount: isPaid ? total : 0,
          billAmount: total,
          date,
          direction: "expense",
          description: `Expense ${expenseNo}`,
        }),
      });
      const bankSyncResult = await bankSyncResponse.json();
      if (!bankSyncResponse.ok)
        throw new Error(
          bankSyncResult.error || "Expense saved, but bank balance could not be updated.",
        );
      const chequeResponse = await fetch("/api/v1/cheque-payment-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          sourceTransactionId: result.data.id,
          sourceResource: "expenses",
          isCheque: paymentType === "Cheque",
          referenceNo,
          amount: isPaid ? total : 0,
          date,
        }),
      });
      const chequeResult = await chequeResponse.json();
      if (!chequeResponse.ok)
        throw new Error(
          chequeResult.error || "Expense saved, but cheque details could not be recorded.",
        );
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save expense.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      style={{ left: "var(--app-sidebar-width, 240px)" }}
      className="fixed bottom-0 right-0 top-0 lg:top-[64px] z-[11000] flex bg-[#f3f5f8] p-0"
      onMouseDown={(e) => e.target === e.currentTarget && requestCloseAll()}
    >
      <form
        onSubmit={save}
        className="flex h-full w-full flex-col overflow-hidden bg-[#f3f5f8] text-[#202b38]"
      >
        <div className="flex h-[48px] shrink-0 items-end border-b border-[#dce2ea] bg-white px-6 text-[13px] text-[#53657a]">
          <div role="tablist" className="flex min-w-0 items-end">
            {tabs.map((tab, index) => {
              const active = tab.id === activeTab;
              return (
                <div
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchTab(tab.id)}
                  className={`relative flex h-[36px] w-[132px] min-w-0 shrink cursor-pointer items-center justify-between rounded-t-md border border-b-0 border-[#dce2ea] px-3 ${active ? "bg-[#f3f5f8] font-medium text-[#365f86]" : "bg-white text-[#53657a] hover:bg-[#f8fafc]"}`}
                >
                  {!active && index > 0 && tabs[index - 1].id !== activeTab && (
                    <span className="absolute left-0 top-2 h-[14px] w-px bg-[#999]" />
                  )}
                  <span className="truncate">{tab.label}</span>
                  <button
                    type="button"
                    aria-label={`Close ${tab.label}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setPendingCloseTabId(tab.id);
                    }}
                    className="ml-2 shrink-0 text-base leading-none text-slate-600"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="New tab"
            title={tabs.length >= 10 ? "Maximum 10 tabs allowed" : "New tab"}
            disabled={tabs.length >= 10}
            onClick={addTab}
            className="ml-2 mb-1 grid h-7 w-7 shrink-0 place-items-center self-end rounded-md border border-[#cbd7e4] bg-white text-[#365f86] hover:bg-[#f1f6fb] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus size={15} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-3 self-center pl-4 text-[#53657a]">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#47698c]">
              GST
              <span
                className={`relative h-6 w-[42px] rounded-full transition-colors ${gstEnabled ? "bg-[#47698c]" : "bg-[#cbd5e1]"}`}
              >
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="sr-only"
                />
                <span
                  className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${gstEnabled ? "translate-x-[21px]" : "translate-x-[3px]"}`}
                />
              </span>
            </label>
            <button
              type="button"
              aria-label="Close expense"
              onClick={requestCloseAll}
              className="grid place-items-center"
            >
              <CircleX size={20} className="text-[#64748b]" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 pt-3 lg:px-6">
          <div className="grid min-h-[190px] shrink-0 gap-4 rounded-md border border-[#dce2ea] bg-white p-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="grid content-start gap-4">
              {gstEnabled && (
                <label
                  data-expense-dropdown
                  className="relative block min-w-0 text-xs font-medium text-[#53657a]"
                >
                  Search by Name/Phone <span className="text-red-500">*</span>
                  <input
                    value={party}
                    onFocus={() => setPartyMenuOpen(true)}
                    onChange={(event) => {
                      setParty(event.target.value);
                      setPartyMenuOpen(true);
                    }}
                    placeholder="Search by Name/Phone"
                    className="mt-1.5 h-9 w-full rounded-md border border-[#cbd7e4] bg-white px-3 pr-10 text-[13px] text-[#202b38] outline-none focus:border-[#47698c] focus:ring-2 focus:ring-blue-100"
                  />
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-[34px] text-[#47698c]"
                    size={18}
                  />
                  {partyMenuOpen && (
                    <div className="absolute left-0 top-full z-40 mt-1 max-h-64 w-full overflow-auto border border-[#dce2ea] bg-white shadow-lg">
                      <div className="flex h-9 items-center justify-between px-3 text-[11px] text-slate-500">
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setPartyMenuOpen(false);
                            setShowAddParty(true);
                          }}
                          className="flex items-center gap-1 text-blue-600"
                        >
                          <CirclePlus size={14} /> Add Party
                        </button>
                        <span>Party Balance</span>
                      </div>
                      {parties
                        .filter(
                          (row) =>
                            !party.trim() ||
                            row.title.toLowerCase().includes(party.toLowerCase()) ||
                            String(row.payload?.phone || row.payload?.phoneNumber || "").includes(
                              party.trim(),
                            ),
                        )
                        .slice(0, 8)
                        .map((row) => (
                          <button
                            key={row.id}
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setParty(row.title);
                              setPartyMenuOpen(false);
                            }}
                            className="flex min-h-12 w-full items-center justify-between border-t border-slate-100 px-3 text-left text-xs hover:bg-blue-50"
                          >
                            <span className="flex flex-col gap-0.5">
                              <span className="font-medium text-slate-800">{row.title}</span>
                              <span className="text-[10px] text-slate-400">
                                {String(row.payload?.phone || row.payload?.phoneNumber || "")}
                              </span>
                            </span>
                            <span className="text-slate-600">
                              {String(
                                row.payload?.balance ??
                                  row.payload?.openingBalance ??
                                  row.payload?.currentBalance ??
                                  0,
                              )}
                            </span>
                          </button>
                        ))}
                      {parties.filter(
                        (row) =>
                          !party.trim() ||
                          row.title.toLowerCase().includes(party.toLowerCase()) ||
                          String(row.payload?.phone || row.payload?.phoneNumber || "").includes(
                            party.trim(),
                          ),
                      ).length === 0 && (
                        <p className="m-0 border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
                          No matching parties. Choose Add Party.
                        </p>
                      )}
                    </div>
                  )}
                </label>
              )}
              <label
                data-expense-dropdown
                className="relative block min-w-0 text-xs font-medium text-[#53657a]"
              >
                Expense Category *
                <input
                  autoFocus
                  value={category}
                  onFocus={() => setCategoryMenuOpen(true)}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    setCategoryMenuOpen(true);
                  }}
                  placeholder="Expense Category"
                  className="mt-1.5 h-9 w-full rounded-md border border-[#cbd7e4] bg-white px-3 pr-10 text-[13px] text-[#202b38] outline-none focus:border-[#47698c] focus:ring-2 focus:ring-blue-100"
                />
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-[34px] text-[#47698c]"
                  size={18}
                />
                {categoryMenuOpen && (
                  <div className="absolute left-0 top-full z-40 mt-1 max-h-64 w-full overflow-auto border border-[#dce2ea] bg-white shadow-lg">
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setCategoryMenuOpen(false);
                        setCategoryDraft(category);
                        setShowAddCategory(true);
                      }}
                      className="flex h-9 w-full items-center gap-1 px-3 text-left text-sm text-blue-600 hover:bg-blue-50"
                    >
                      <CirclePlus size={16} /> Add Expense Category
                    </button>
                    {[
                      ...DEFAULT_EXPENSE_CATEGORIES.filter(
                        (title) => !hiddenDefaultCategories.includes(title.toLowerCase()),
                      ),
                      ...categories.map((row) => row.title),
                    ]
                      .filter((title, index, values) => values.indexOf(title) === index)
                      .filter(
                        (title) =>
                          !category.trim() || title.toLowerCase().includes(category.toLowerCase()),
                      )
                      .map((title) => (
                        <button
                          key={title}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setCategory(title);
                            setCategoryMenuOpen(false);
                          }}
                          className="block h-8 w-full px-3 text-left text-sm text-slate-800 hover:bg-blue-50"
                        >
                          {title}
                        </button>
                      ))}
                  </div>
                )}
              </label>
            </div>
            <div className="grid min-w-0 content-start grid-cols-2 gap-x-3 gap-y-3">
              <label className="grid min-w-0 gap-1 text-xs font-medium text-[#53657a]">
                Expense No.
                <input
                  value={activeRecord?.payload.expenseNo ? expenseNo : ""}
                  readOnly
                  className="h-9 w-full rounded-md border border-[#cbd7e4] bg-white px-3 text-[13px] text-[#202b38]"
                />
              </label>
              <label className="grid min-w-0 gap-1 text-xs font-medium text-[#53657a]">
                {gstEnabled ? "Bill Date" : "Date"}
                <div className="relative flex h-9 w-full items-center rounded-md border border-[#cbd7e4] px-3">
                  <input
                    type="text"
                    value={dateText}
                    onChange={(event) => {
                      const value = event.target.value;
                      setDateText(value);
                      const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                      if (match) setDate(`${match[3]}-${match[2]}-${match[1]}`);
                    }}
                    className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-[#202b38] outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Choose expense date"
                    onClick={(event) => {
                      const input = event.currentTarget
                        .nextElementSibling as HTMLInputElement | null;
                      if (input?.showPicker) input.showPicker();
                      else input?.click();
                    }}
                    className="text-[#47698c]"
                  >
                    <CalendarDays size={16} />
                  </button>
                  <input
                    type="date"
                    value={date}
                    onChange={(event) => {
                      const value = event.target.value;
                      setDate(value);
                      const [year, month, day] = value.split("-");
                      setDateText(`${day}/${month}/${year}`);
                    }}
                    className="pointer-events-none absolute right-0 h-px w-px opacity-0"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                </div>
              </label>
              {gstEnabled && (
                <label className="grid min-w-0 gap-1 text-xs font-medium text-[#53657a]">
                  State of supply
                  <CustomSelect
                    value={stateOfSupply}
                    onChange={(e) => setStateOfSupply(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#cbd7e4] bg-white px-3 text-[13px] text-[#202b38]"
                  >
                    <option value="">Select</option>
                    {INDIAN_STATES_AND_UTS.map((state) => (
                      <option key={state}>{state}</option>
                    ))}
                  </CustomSelect>
                </label>
              )}
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border border-[#dce2ea] bg-white">
            <table className="w-full min-w-[700px] border-collapse text-[13px]">
              <thead className="h-10 bg-[#f1f4f8] text-left font-semibold text-[#334155]">
                <tr>
                  <th
                    className={`${gstEnabled ? "w-[3.5%]" : "w-[4.6%]"} border-r p-3 text-center`}
                    rowSpan={gstEnabled ? 2 : 1}
                  >
                    #
                  </th>
                  <th
                    className={`${gstEnabled ? "w-[40%]" : "w-[57%]"} border-r p-3`}
                    rowSpan={gstEnabled ? 2 : 1}
                  >
                    ITEM
                  </th>
                  <th
                    className={`${gstEnabled ? "w-[7%]" : "w-[10%]"} border-r p-3 text-left`}
                    rowSpan={gstEnabled ? 2 : 1}
                  >
                    QTY
                  </th>
                  <th className={`${gstEnabled ? "w-[10%]" : "w-[14%]"} border-r p-2 text-center`}>
                    PRICE/UNIT
                  </th>
                  {gstEnabled && (
                    <>
                      <th className="w-[12.5%] border-r p-2 text-center" colSpan={2}>
                        DISCOUNT
                      </th>
                      <th className="w-[15%] border-r p-2 text-center" colSpan={2}>
                        TAX
                      </th>
                    </>
                  )}
                  <th
                    className={`${gstEnabled ? "w-[12%]" : "w-[14%]"} p-3 text-left`}
                    rowSpan={gstEnabled ? 2 : 1}
                  >
                    <span className="flex items-center justify-between">
                      AMOUNT
                      {gstEnabled && (
                        <button
                          type="button"
                          aria-label="Add expense row"
                          onClick={() =>
                            setLines((current) => [
                              ...current,
                              {
                                id: Date.now(),
                                name: "",
                                hsn: "",
                                qty: 0,
                                price: 0,
                                discount: 0,
                                discountPercent: 0,
                                tax: 0,
                                taxIncluded: false,
                              },
                            ])
                          }
                        >
                          <CirclePlus size={16} className="text-[#47698c]" />
                        </button>
                      )}
                    </span>
                  </th>
                </tr>
                {gstEnabled && (
                  <tr className="border-t text-[11px] font-medium">
                    <th className="border-r px-1 py-0.5 text-center">
                      <CustomSelect
                        aria-label="Price tax mode"
                        value={lines.every((line) => line.taxIncluded) ? "included" : "excluded"}
                        onChange={(event) =>
                          setLines((current) =>
                            current.map((line) => ({
                              ...line,
                              taxIncluded: event.target.value === "included",
                            })),
                          )
                        }
                        className="w-full bg-transparent text-[10px] outline-none"
                      >
                        <option value="excluded">Without Tax</option>
                        <option value="included">Tax Included</option>
                      </CustomSelect>
                    </th>
                    <th className="border-r px-2 py-1 text-center">%</th>
                    <th className="border-r px-2 py-1 text-center">AMOUNT</th>
                    <th className="border-r px-2 py-1 text-center">%</th>
                    <th className="border-r px-2 py-1 text-center">AMOUNT</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr
                    key={line.id}
                    className={`h-11 border-t border-[#e2e8f0] ${index % 2 === 0 ? "bg-white" : "bg-[#f8fafc]"}`}
                  >
                    <td className="border-r px-3 py-0 text-center text-slate-500">{index + 1}</td>
                    <td data-expense-dropdown className="relative border-r p-0">
                      <input
                        value={line.name}
                        onFocus={(event) => {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          setActiveItemMenu({
                            lineId: line.id,
                            top: bounds.bottom,
                            left: bounds.left,
                            width: Math.min(420, window.innerWidth - 32),
                          });
                        }}
                        onChange={(event) => {
                          edit(line.id, "name", event.target.value);
                          const bounds = event.currentTarget.getBoundingClientRect();
                          setActiveItemMenu({
                            lineId: line.id,
                            top: bounds.bottom,
                            left: bounds.left,
                            width: Math.min(420, window.innerWidth - 32),
                          });
                        }}
                        placeholder=""
                        className="h-8 w-full border-0 bg-transparent px-2 outline-none focus:bg-white"
                      />
                      {activeItemMenu?.lineId === line.id && (
                        <div
                          data-expense-dropdown
                          style={{
                            top: activeItemMenu.top,
                            left: activeItemMenu.left,
                            width: activeItemMenu.width,
                          }}
                          className="fixed z-[13000] max-h-64 overflow-y-auto border border-[#dce2ea] bg-white shadow-lg"
                        >
                          <div className="flex h-10 items-center justify-between border-b border-slate-100 px-3">
                            <button
                              type="button"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => openExpenseItem(line)}
                              className="flex items-center gap-1 text-sm font-medium text-blue-600"
                            >
                              <CirclePlus size={16} /> Add Expense Item
                            </button>
                            <span className="text-xs text-slate-400">PRICE</span>
                          </div>
                          {catalogItems
                            .filter(
                              (item) =>
                                !line.name.trim() ||
                                item.title.toLowerCase().includes(line.name.trim().toLowerCase()),
                            )
                            .map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => applyCatalogItem(line.id, item)}
                                className="flex h-10 w-full items-center justify-between border-b border-slate-100 px-3 text-left text-xs hover:bg-blue-50"
                              >
                                <span className="font-medium text-[#202b38]">{item.title}</span>
                                <span className="text-[#202b38]">
                                  {Number(
                                    item.payload.purchasePrice ??
                                      item.payload.price ??
                                      item.payload.rate ??
                                      item.payload.salePrice ??
                                      0,
                                  ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                                </span>
                              </button>
                            ))}
                          {catalogItems.filter(
                            (item) =>
                              !line.name.trim() ||
                              item.title.toLowerCase().includes(line.name.trim().toLowerCase()),
                          ).length === 0 && (
                            <p className="m-0 px-3 py-2 text-xs text-slate-500">
                              No matching items found.
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="border-r p-0">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={line.qty || ""}
                        onChange={(e) => edit(line.id, "qty", e.target.value)}
                        className="h-8 w-full border-0 bg-transparent px-2 text-left"
                      />
                    </td>
                    <td className="border-r p-0">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.price || ""}
                        onChange={(e) => edit(line.id, "price", e.target.value)}
                        className="h-8 w-full border-0 bg-transparent px-2 text-right"
                      />
                    </td>
                    {gstEnabled && (
                      <>
                        <td className="border-r p-2">
                          <input
                            type="number"
                            min="0"
                            value={line.discountPercent || ""}
                            onChange={(e) => editDiscountPercent(line.id, e.target.value)}
                            className="h-10 w-full rounded border px-3 text-right"
                          />
                        </td>
                        <td className="border-r p-2">
                          <input
                            type="number"
                            min="0"
                            value={line.discount || ""}
                            onChange={(e) => editDiscountAmount(line.id, e.target.value)}
                            className="h-10 w-full rounded border px-3 text-right"
                          />
                        </td>
                        <td data-expense-dropdown className="relative border-r p-1">
                          <button
                            type="button"
                            aria-label="Select GST tax rate"
                            aria-expanded={taxMenu?.lineId === line.id}
                            onClick={(event) => {
                              if (taxMenu?.lineId === line.id) return setTaxMenu(null);
                              const bounds = event.currentTarget.getBoundingClientRect();
                              setTaxMenu({
                                lineId: line.id,
                                top: bounds.bottom + 4,
                                left: bounds.left,
                              });
                            }}
                            className={`flex h-9 w-full items-center justify-between rounded border bg-white px-2 text-left text-sm outline-none ${taxMenu?.lineId === line.id ? "border-[#47698c] ring-1 ring-blue-100" : "border-[#d3d3d3]"}`}
                          >
                            <span className={line.taxType ? "text-[#062b59]" : "text-[#8a8a8a]"}>
                              {line.taxType
                                ? taxOptions.find(
                                    (option) =>
                                      option.type === line.taxType && option.rate === line.tax,
                                  )?.label || `${line.taxType}@${line.tax}%`
                                : "Select"}
                            </span>
                            <ChevronDown size={14} className="text-[#111]" />
                          </button>
                          {taxMenu?.lineId === line.id && (
                            <div
                              data-expense-dropdown
                              role="listbox"
                              style={{ top: taxMenu.top, left: taxMenu.left }}
                              className="fixed z-[13000] max-h-[212px] w-[194px] overflow-y-auto rounded-md border border-[#ddd] bg-white py-1 shadow-md"
                            >
                              {taxOptions.map((option) => {
                                const optionType = option.type === "NONE" ? "" : option.type;
                                const selected =
                                  line.taxType === optionType && line.tax === option.rate;
                                return (
                                  <button
                                    key={option.label}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => selectLineTax(line.id, option.type, option.rate)}
                                    className={`flex h-10 w-full items-center px-3 text-left text-xs text-[#062b59] hover:bg-[#e7e8f7] ${selected ? "bg-[#dcdff5]" : "bg-white"}`}
                                  >
                                    {option.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="border-r p-3 text-right text-slate-700">
                          {line.name ? money(taxAmount(line)) : ""}
                        </td>
                      </>
                    )}
                    <td className="px-3 py-0 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label={`Amount for expense row ${index + 1}`}
                        value={line.name ? lineTotal(line) : ""}
                        onChange={(event) => editLineAmount(line.id, event.target.value)}
                        className="h-8 w-full border-0 bg-transparent px-2 text-right outline-none focus:bg-white"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-white font-semibold text-[#294463]">
                <tr>
                  <td className="border-r p-1" />
                  <td className="border-r p-1">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((current) => [
                            ...current,
                            {
                              id: Date.now(),
                              name: "",
                              hsn: "",
                              qty: 0,
                              price: 0,
                              discount: 0,
                              discountPercent: 0,
                              tax: 0,
                              taxIncluded: false,
                            },
                          ])
                        }
                        className="rounded border border-blue-500 px-3 py-1 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        ADD ROW
                      </button>
                      <span>TOTAL</span>
                    </div>
                  </td>
                  <td className="border-r px-3 py-0 text-right">
                    {lines.reduce((sum, line) => sum + line.qty, 0)}
                  </td>
                  <td className="border-r p-1" />
                  {gstEnabled && (
                    <>
                      <td className="border-r p-1" />
                      <td className="border-r p-1 text-right">
                        {lines
                          .reduce((sum, line) => sum + line.discount, 0)
                          .toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                      </td>
                      <td className="border-r p-1" />
                      <td className="border-r p-1 text-right">
                        {lines
                          .reduce((sum, line) => sum + taxAmount(line), 0)
                          .toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                      </td>
                    </>
                  )}
                  <td className="px-3 py-0 text-right">
                    {total.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-3 grid gap-5 rounded-md border border-[#dce2ea] bg-white p-4 lg:grid-cols-[minmax(0,1fr)_minmax(340px,.8fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <div data-expense-dropdown className="relative">
                <label
                  className={`relative flex h-10 max-w-[230px] flex-col justify-center rounded-md border bg-white px-3 text-sm ${paymentMenuOpen ? "border-2 border-[#47698c]" : "border-[#cbd7e4]"}`}
                >
                  <span className="absolute -top-2 left-2 bg-white px-1 text-xs text-[#64748b]">
                    Payment Type
                  </span>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={paymentMenuOpen}
                    onClick={() => setPaymentMenuOpen((open) => !open)}
                    className="flex w-full items-center justify-between bg-transparent text-left text-[13px] text-[#202b38] outline-none"
                  >
                    <span>{paymentType}</span>
                    <ChevronDown size={14} className="text-[#666]" />
                  </button>
                </label>
                {paymentMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 top-full z-[90] mt-[-1px] w-full overflow-hidden rounded-b-md bg-white py-1 text-xs text-[#111] shadow-lg"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMenuOpen(false);
                        setShowAddBankAccount(true);
                      }}
                      className="flex h-9 w-full items-center gap-1.5 px-3 text-left text-[#47698c] hover:bg-blue-50"
                    >
                      <CirclePlus size={14} />
                      Add Bank A/C
                    </button>
                    {paymentTypes.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={paymentType === option}
                        onClick={() => {
                          setPaymentType(option);
                          setPaymentMenuOpen(false);
                        }}
                        className={`flex h-[30px] w-full items-center px-3 text-left hover:bg-slate-100 ${paymentType === option ? "bg-[#e8e8e8]" : "bg-white"}`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {paymentType === "Cheque" && (
                <input
                  aria-label="Reference No."
                  value={referenceNo}
                  onChange={(event) => setReferenceNo(event.target.value)}
                  placeholder="Reference No."
                  className="h-[38px] w-full rounded border border-[#dce2ea] bg-white px-2 text-[13px] text-[#202b38] outline-none placeholder:text-[#98a3b7] focus:border-[#47698c]"
                />
              )}
              <button
                type="button"
                onClick={() => setPaymentMenuOpen(true)}
                className="self-start text-left text-xs text-[#47698c]"
              >
                ＋ Add Payment type
              </button>
              <button
                type="button"
                onClick={() => setShowDescription((value) => !value)}
                className="self-start text-left text-xs text-[#47698c]"
              >
                ＋ Add Description
              </button>
              {showDescription && (
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-20 w-full rounded border bg-white px-2 py-1"
                  placeholder="Optional description"
                />
              )}
              {/* <div className="flex flex-wrap gap-2">
              <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-[#dce2ea] px-3 text-xs text-[#64748b] hover:bg-[#f3f5f8]"><ImagePlus size={17} /><span>ADD IMAGE</span><input type="file" accept="image/*" className="hidden" /></label>
              <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-[#dce2ea] px-3 text-xs text-[#64748b] hover:bg-[#f3f5f8]"><FileText size={17} /><span>ADD DOCUMENT</span><input type="file" accept=".pdf,.doc,.docx" className="hidden" /></label>
            </div> */}
            </div>
            <div className="flex min-w-0 flex-col items-stretch gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0] pb-3">
                <label className="flex items-center gap-2 text-[13px] text-[#334155]">
                  <input
                    type="checkbox"
                    checked={roundOff}
                    onChange={(e) => setRoundOff(e.target.checked)}
                  />{" "}
                  Round Off
                </label>
                <label className="flex items-center gap-2 text-[13px] text-[#334155]">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(event) => setIsPaid(event.target.checked)}
                  />{" "}
                  Paid
                </label>
                <span className="ml-auto text-sm font-medium text-[#64748b]">Total</span>
                <output className="min-w-[160px] text-right text-xl font-semibold text-[#202b38]">
                  {money(total)}
                </output>
              </div>
              <div className="flex items-center justify-between text-[13px] text-[#64748b]">
                <span>Payment Type</span>
                <span className="font-medium text-[#202b38]">
                  {paymentType}
                  {referenceNo ? ` · ${referenceNo}` : ""}
                </span>
              </div>
            </div>
          </div>
        </div>
        {error && <p className="px-7 pb-3 text-sm text-red-600">{error}</p>}
        <footer className="flex flex-wrap p-2 sm:h-[64px] sm:flex-nowrap sm:py-0 shrink-0 items-center justify-end gap-3 border-t border-[#dce2ea] bg-white sm:px-6">
          <div className="flex">
            <button
              type="button"
              className="h-9 rounded-l-sm border border-[#47698c] bg-white px-4 text-sm font-medium text-[#47698c]"
            >
              Share
            </button>
            <button
              type="button"
              aria-label="Share options"
              className="grid h-9 w-7 place-items-center rounded-r-sm border border-l-0 border-[#47698c] bg-white text-[#47698c]"
            >
              <ChevronDown size={16} />
            </button>
          </div>
          <button
            disabled={busy}
            className="h-9 w-[120px] rounded-sm bg-[#47698c] text-sm font-semibold text-white shadow-sm disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save"}
          </button>
        </footer>
      </form>
      <AddPartyModal
        isOpen={showAddParty}
        onClose={() => setShowAddParty(false)}
        onSave={saveParty}
        isBusy={false}
        businessReady
      />
      {showAddBankAccount && (
        <AddBankAccountModal
          businessId={business.id}
          firmId={business.firms?.[0]?.id || ""}
          onClose={() => setShowAddBankAccount(false)}
          onSaved={(accountName) => {
            setPaymentTypes((current) => [...new Set([...current, accountName])]);
            setPaymentType(accountName);
            setShowAddBankAccount(false);
          }}
        />
      )}
      {showAddCategory && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4">
          <div className="w-full max-w-md rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-[#202b38]">Add Expense Category</h2>
              <button
                type="button"
                onClick={() => setShowAddCategory(false)}
                aria-label="Close"
                className="text-slate-500 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <label className="block text-sm font-medium text-slate-700">
                Expense Category *
                <input
                  autoFocus
                  value={categoryDraft}
                  onChange={(event) => setCategoryDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void saveCategory();
                    }
                  }}
                  placeholder="e.g. Office rent"
                  className="mt-2 h-11 w-full rounded border px-3 outline-none focus:border-[#47698c] focus:ring-2 focus:ring-blue-100"
                />
              </label>
            </div>
            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <button
                type="button"
                onClick={() => setShowAddCategory(false)}
                className="rounded border px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!categoryDraft.trim() || categoryBusy}
                onClick={() => void saveCategory()}
                className="rounded bg-[#47698c] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {categoryBusy ? "Saving..." : "Save Category"}
              </button>
            </div>
          </div>
        </div>
      )}
      {expenseItemLineId !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <div className="w-full max-w-[935px] rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-7 py-5">
              <h2 className="text-xl font-semibold text-[#294463]">Add Expense Item</h2>
              <button
                type="button"
                onClick={() => setExpenseItemLineId(null)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={22} />
              </button>
            </div>
            <div className="grid gap-5 p-7 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-600">
                Item Name <span className="text-red-500">*</span>
                <input
                  autoFocus
                  value={expenseItemDraft.name}
                  onChange={(event) =>
                    setExpenseItemDraft((current) => ({ ...current, name: event.target.value }))
                  }
                  className="mt-2 h-11 w-full rounded border-2 border-blue-500 px-3 outline-none"
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Item HSN/ SAC
                <div className="relative mt-2">
                  <input
                    value={expenseItemDraft.hsn}
                    onChange={(event) =>
                      setExpenseItemDraft((current) => ({ ...current, hsn: event.target.value }))
                    }
                    placeholder="Item HSN/ SAC"
                    className="h-11 w-full rounded border px-3 pr-10 outline-none focus:border-[#47698c]"
                  />
                  <Search size={20} className="absolute right-3 top-3 text-[#078bd5]" />
                </div>
              </label>
            </div>
            <div className="px-7 pb-1 text-lg font-medium text-[#47698c]">
              Pricing
              <div className="mt-2 h-0.5 w-14 bg-[#47698c]" />
            </div>
            <div className="grid gap-5 px-7 pb-7 md:grid-cols-2">
              <label className="flex h-11 overflow-hidden rounded border">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={expenseItemDraft.price}
                  onChange={(event) =>
                    setExpenseItemDraft((current) => ({ ...current, price: event.target.value }))
                  }
                  placeholder="Price"
                  className="min-w-0 flex-1 px-3 outline-none"
                />
                <CustomSelect
                  value={expenseItemDraft.taxIncluded ? "included" : "excluded"}
                  onChange={(event) =>
                    setExpenseItemDraft((current) => ({
                      ...current,
                      taxIncluded: event.target.value === "included",
                    }))
                  }
                  className="w-52 border-l bg-white px-3 outline-none"
                >
                  <option value="excluded">Tax Excluded</option>
                  <option value="included">Tax Included</option>
                </CustomSelect>
              </label>
              <CustomSelect
                value={expenseItemDraft.tax}
                onChange={(event) =>
                  setExpenseItemDraft((current) => ({ ...current, tax: event.target.value }))
                }
                className="h-11 rounded border bg-white px-3 outline-none focus:border-[#47698c]"
              >
                <option value="0">Tax Rate</option>
                {[
                  ...new Set(
                    configuredExpenseTaxRates
                      .map((item) => Number(item.rate))
                      .filter((rate) => Number.isFinite(rate) && rate >= 0),
                  ),
                ].length
                  ? [
                      ...new Set(
                        configuredExpenseTaxRates
                          .map((item) => Number(item.rate))
                          .filter((rate) => Number.isFinite(rate) && rate >= 0),
                      ),
                    ]
                      .sort((a, b) => a - b)
                      .map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}%
                        </option>
                      ))
                  : [0, 5, 12, 18, 28].map((rate) => (
                      <option key={rate} value={rate}>
                        {rate}%
                      </option>
                    ))}
              </CustomSelect>
            </div>
            <div className="flex justify-end border-t px-7 py-5">
              <button
                type="button"
                disabled={!expenseItemDraft.name.trim()}
                onClick={saveExpenseItem}
                className="rounded bg-[#47698c] px-8 py-3 font-semibold text-white disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      {pendingCloseTabId !== null && (
        <div
          className="fixed inset-0 z-[18000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPendingCloseTabId(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="expense-close-tab-title"
            className="w-full max-w-[430px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-[0_20px_50px_rgba(15,23,42,.28)]"
          >
            <header className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div className="flex items-center gap-2">
                <h2
                  id="expense-close-tab-title"
                  className="m-0 text-base font-semibold text-[#202b38]"
                >
                  {pendingCloseTabId === "all" ? "Leave Expenses?" : "Leave this page?"}
                </h2>
                <span className="rounded bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309]">
                  Unsaved changes
                </span>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPendingCloseTabId(null)}
                className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="px-5 py-4">
              <p className="m-0 text-sm leading-6 text-[#64748b]">
                {pendingCloseTabId === "all"
                  ? "Do you want to return to the expenses screen?"
                  : "Do you want to leave this expense entry? Entered details will be lost."}
              </p>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#e2e8f0] px-5 py-3">
              <button
                type="button"
                onClick={() => setPendingCloseTabId(null)}
                className="rounded-md border border-[#dce2ea] bg-white px-3.5 py-2 text-sm font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingCloseTabId;
                  setPendingCloseTabId(null);
                  if (id === "all") onClose();
                  else if (id !== null) removeTab(id);
                }}
                className="rounded-md bg-[#47698c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Exit
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

export default function ExpensesPage({
  initialExpenseEntry = "",
  initialBusiness = null,
}: {
  initialExpenseEntry?: string;
  initialBusiness?: Business | null;
}) {
  const { show: toast, confirm: confirmToast } = useToast();
  const { settings } = useBusinessName();
  const checkedExpensePasscode = useRef("");
  const now = new Date();
  const [business, setBusiness] = useState<Business | null>(initialBusiness);
  const [records, setRecords] = useState<Expense[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [hiddenDefaultCategories, setHiddenDefaultCategories] = useState<string[]>([]);
  const [expenseDataLoaded, setExpenseDataLoaded] = useState(false);
  const [expenseCategoriesLoaded, setExpenseCategoriesLoaded] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [period, setPeriod] = useState("This Month");
  const [start, setStart] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [end, setEnd] = useState(iso(now));
  const [firm, setFirm] = useState("all");
  const [user, setUser] = useState("all");
  const [query, setQuery] = useState("");
  const [entry, setEntry] = useState(initialExpenseEntry === "new");
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [actionMenuId, setActionMenuId] = useState("");
  const [categoryMenuName, setCategoryMenuName] = useState("");
  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if (
        (event.target as Element).closest("[data-expense-actions], [data-expense-category-actions]")
      )
        return;
      setActionMenuId("");
      setCategoryMenuName("");
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);
  const [categoryEditingName, setCategoryEditingName] = useState("");
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [categoryEditDraft, setCategoryEditDraft] = useState("");
  const [categoryEditType, setCategoryEditType] = useState("Direct Expense");
  const [categoryEditBusy, setCategoryEditBusy] = useState(false);
  const [previewExpense, setPreviewExpense] = useState<Expense | null>(null);
  const [historyExpense, setHistoryExpense] = useState<Expense | null>(null);
  const [historyEvents, setHistoryEvents] = useState<
    { id: string; title: string; payload: Record<string, unknown> }[]
  >([]);
  const openEntry = async (record?: Expense | null) => {
    if (record && !(await verifyTransactionPasscode(settings))) return;
    setEditingExpense(record || null);
    setEntry(true);
    if (business)
      document.cookie = `vyaparflow-expense-business=${encodeURIComponent(JSON.stringify({ id: business.id, name: business.name, firms: business.firms || [] }))}; Path=/; SameSite=Lax`;
    window.sessionStorage.setItem("vyaparflow-expense-entry", record?.id || "new");
    document.cookie = `vyaparflow-expense-entry=${encodeURIComponent(record?.id || "new")}; Path=/; SameSite=Lax`;
    const url = new URL(window.location.href);
    url.searchParams.set("expenseEntry", record?.id || "new");
    window.history.replaceState(window.history.state, "", url);
  };
  const closeEntry = () => {
    setEntry(false);
    setEditingExpense(null);
    window.sessionStorage.removeItem("vyaparflow-expense-entry");
    document.cookie = "vyaparflow-expense-entry=; Path=/; Max-Age=0; SameSite=Lax";
    const url = new URL(window.location.href);
    url.searchParams.delete("expenseEntry");
    window.history.replaceState(window.history.state, "", url);
  };
  useEffect(() => {
    const requestedEntry =
      new URLSearchParams(window.location.search).get("expenseEntry") ||
      window.sessionStorage.getItem("vyaparflow-expense-entry");
    if (!requestedEntry) return;
    if (requestedEntry === "new") {
      setEditingExpense(null);
      setEntry(true);
      return;
    }
    const record = records.find((item) => item.id === requestedEntry);
    if (record && checkedExpensePasscode.current !== record.id) {
      checkedExpensePasscode.current = record.id;
      void verifyTransactionPasscode(settings).then((authorized) => {
        if (authorized) {
          setEditingExpense(record);
          setEntry(true);
        }
      });
    }
  }, [records, settings.passcodeTransactionEditDelete, settings.transactionEditPasscodeHash]);
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (
        !(event.target as Element).closest(
          "[data-expense-actions], [data-expense-category-actions]",
        )
      ) {
        setActionMenuId("");
        setCategoryMenuName("");
      }
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const [trackerTab, setTrackerTab] = useState<"category" | "items">("category");
  const [selectedTracker, setSelectedTracker] = useState("");
  const load = async (current?: Business | null) => {
    const selected = current || business;
    if (!selected) {
      setExpenseDataLoaded(true);
      return;
    }
    try {
      const response = await fetch(
        `/api/v1/expenses?businessId=${encodeURIComponent(selected.id)}`,
      );
      const result = await response.json();
      if (response.ok)
        setRecords((result.data || []).filter((row: Expense) => row.status === "ACTIVE"));
    } finally {
      setExpenseDataLoaded(true);
    }
  };
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((r) => r.json())
      .then((r) => {
        const current = r.data?.[0] as Business | undefined;
        if (!current) {
          setExpenseDataLoaded(true);
          setExpenseCategoriesLoaded(true);
          return;
        }
        setBusiness(current);
        document.cookie = `vyaparflow-expense-business=${encodeURIComponent(JSON.stringify({ id: current.id, name: current.name, firms: current.firms || [] }))}; Path=/; SameSite=Lax`;
        void load(current).catch(() => setExpenseDataLoaded(true));
        fetch(`/api/v1/expense-categories?businessId=${encodeURIComponent(current.id)}`)
          .then((response) => response.json())
          .then((data) => {
            const allCategories = (data.data || []) as ExpenseCategory[];
            setExpenseCategories(allCategories.filter((row) => row.status === "ACTIVE"));
            setHiddenDefaultCategories(
              allCategories
                .filter((row) => row.status === "ARCHIVED" && row.payload?.hiddenDefault === true)
                .map((row) => row.title.toLowerCase()),
            );
          })
          .catch(() => {
            setExpenseCategories([]);
            setHiddenDefaultCategories([]);
          })
          .finally(() => setExpenseCategoriesLoaded(true));
        fetch(`/api/v1/businesses/${current.id}/users`)
          .then((response) => response.json())
          .then((data) => setUsers(data.data || []))
          .catch(() => setUsers([]));
      })
      .catch(() => {
        setExpenseDataLoaded(true);
        setExpenseCategoriesLoaded(true);
      });
  }, []);
  const setRange = (value: string) => {
    setPeriod(value);
    const d = new Date();
    if (value === "Today") {
      setStart(iso(d));
      setEnd(iso(d));
    } else if (value === "This Month") {
      setStart(iso(new Date(d.getFullYear(), d.getMonth(), 1)));
      setEnd(iso(d));
    } else if (value === "This Year") {
      setStart(iso(new Date(d.getFullYear(), 0, 1)));
      setEnd(iso(d));
    }
  };
  const visible = useMemo(
    () =>
      records.filter((record) => {
        const p = record.payload;
        return (
          String(p.date || "") >= start &&
          String(p.date || "") <= end &&
          (firm === "all" || record.firmId === firm) &&
          (user === "all" || String(p.createdByUserId || "") === user) &&
          `${record.title} ${p.category || ""} ${p.paymentType || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [records, start, end, firm, user, query],
  );
  const total = visible.reduce(
    (sum, record) => sum + Number(record.payload.total ?? record.payload.amount ?? 0),
    0,
  );
  const trackerRows = useMemo(() => {
    const values = new Map<string, number>();
    if (trackerTab === "category") {
      DEFAULT_EXPENSE_CATEGORIES.filter(
        (name) => !hiddenDefaultCategories.includes(name.toLowerCase()),
      ).forEach((name) => values.set(name, 0));
      expenseCategories.forEach((category) =>
        values.set(category.title, values.get(category.title) || 0),
      );
      records.forEach((record) => {
        const name = String(record.payload.category || "General");
        values.set(
          name,
          (values.get(name) || 0) + Number(record.payload.total ?? record.payload.amount ?? 0),
        );
      });
    } else {
      records.forEach((record) => {
        const amount = Number(record.payload.total ?? record.payload.amount ?? 0);
        const items = Array.isArray(record.payload.items) ? record.payload.items : [];
        items.forEach((item) => {
          const value = item as { name?: unknown; qty?: unknown; price?: unknown };
          const name = String(value.name || "Expense item");
          const itemAmount = Number(value.qty || 0) * Number(value.price || 0);
          values.set(name, (values.get(name) || 0) + (itemAmount || amount));
        });
      });
    }
    return Array.from(values, ([name, amount]) => ({ name, amount })).sort(
      (a, b) => b.amount - a.amount || a.name.localeCompare(b.name),
    );
  }, [records, trackerTab, expenseCategories, hiddenDefaultCategories]);
  const activeTracker =
    selectedTracker && trackerRows.some((row) => row.name === selectedTracker)
      ? selectedTracker
      : trackerRows[0]?.name || "";
  const selectedRecords = useMemo(
    () =>
      records.filter((record) => {
        const p = record.payload;
        const matchesTracker =
          trackerTab === "category"
            ? String(p.category || "General") === activeTracker
            : (Array.isArray(p.items) ? p.items : []).some(
                (item) =>
                  String((item as { name?: unknown }).name || "Expense item") === activeTracker,
              );
        return (
          matchesTracker &&
          `${p.expenseNo || record.title} ${p.party || ""} ${p.paymentType || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [activeTracker, query, records, trackerTab],
  );
  const selectedTotal = selectedRecords.reduce(
    (sum, record) => sum + Number(record.payload.total ?? record.payload.amount ?? 0),
    0,
  );
  const exportCsv = () => {
    const rows = visible.map((record) => {
      const p = record.payload;
      return [
        String(p.date || ""),
        String(p.expenseNo || record.title),
        String(p.category || ""),
        String(p.paymentType || "Cash"),
        Number(p.total ?? p.amount ?? 0),
      ];
    });
    downloadExcelWorkbook("expenses-report", {
      headers: ["Date", "Expense No", "Category", "Payment Type", "Amount"],
      rows,
      sheetName: "Expenses",
    });
  };
  const duplicateExpense = async (record: Expense) => {
    if (!business) return;
    const payload = {
      ...record.payload,
      expenseNo: `EXP-${Date.now().toString().slice(-6)}`,
      date: iso(new Date()),
    };
    const response = await fetch("/api/v1/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessId: business.id,
        firmId: record.firmId || null,
        title: String(payload.expenseNo),
        payload,
      }),
    });
    if (response.ok) void load();
  };
  const deleteExpense = async (record: Expense) => {
    if (!business) return;
    confirmToast("Delete this expense? This cannot be undone.", "Delete", () => {
      void deleteExpenseConfirmed(record);
    });
  };
  const deleteExpenseConfirmed = async (record: Expense) => {
    if (!business) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/expenses/${record.id}?businessId=${encodeURIComponent(business.id)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      toast("Expense deleted.", "success");
      void load();
    } else toast("Could not delete expense.", "error");
  };
  const viewHistory = async (record: Expense) => {
    if (!business) return;
    const response = await fetch(
      `/api/v1/transaction-history?businessId=${encodeURIComponent(business.id)}`,
    );
    const result = await response.json();
    setHistoryEvents(
      (result.data || []).filter(
        (event: { payload: Record<string, unknown> }) => event.payload.transactionId === record.id,
      ),
    );
    setHistoryExpense(record);
  };
  const deleteCategory = (name: string) => {
    if (!business) return;
    const normalizedName = name.trim().toLowerCase();
    const usedByExpenses = records.some(
      (record) =>
        String(record.payload.category || "General")
          .trim()
          .toLowerCase() === normalizedName,
    );
    if (usedByExpenses) {
      toast(
        "This category has saved expenses and cannot be deleted. Delete or move those expenses first.",
        "info",
      );
      return;
    }
    const isBuiltIn = DEFAULT_EXPENSE_CATEGORIES.some(
      (category) => category.toLowerCase() === normalizedName,
    );
    const categoryRecord = expenseCategories.find(
      (category) => category.title.toLowerCase() === normalizedName,
    );
    if (!isBuiltIn && !categoryRecord) {
      toast("Expense category not found.", "error");
      return;
    }
    setCategoryToDelete(name);
  };
  const confirmDeleteCategory = async () => {
    if (!business || !categoryToDelete) return;
    const name = categoryToDelete;
    const normalizedName = name.trim().toLowerCase();
    const isBuiltIn = DEFAULT_EXPENSE_CATEGORIES.some(
      (category) => category.toLowerCase() === normalizedName,
    );
    const categoryRecord = expenseCategories.find(
      (category) => category.title.toLowerCase() === normalizedName,
    );
    try {
      if (categoryRecord) {
        const response = await fetch(
          `/api/v1/expense-categories/${categoryRecord.id}?businessId=${encodeURIComponent(business.id)}`,
          { method: "DELETE" },
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not delete expense category.");
      }
      if (isBuiltIn) {
        const response = await fetch("/api/v1/expense-categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: business.id,
            firmId: business.firms?.[0]?.id || null,
            title: name,
            status: "ARCHIVED",
            payload: { kind: "expense-category", hiddenDefault: true },
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not delete expense category.");
        setHiddenDefaultCategories((current) =>
          current.includes(normalizedName) ? current : [...current, normalizedName],
        );
      }
      if (categoryRecord)
        setExpenseCategories((current) =>
          current.filter((category) => category.id !== categoryRecord.id),
        );
      setSelectedTracker((current) => (current.toLowerCase() === normalizedName ? "" : current));
      toast(`Expense category "${name}" deleted.`, "success");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not delete expense category.", "error");
    } finally {
      setCategoryToDelete(null);
    }
  };
  const editCategory = async () => {
    if (!business || !categoryEditingName) return;
    const title = categoryEditDraft.trim();
    if (!title) return toast("Enter a category name.", "error");
    const duplicate = [
      ...DEFAULT_EXPENSE_CATEGORIES.filter(
        (name) => !hiddenDefaultCategories.includes(name.toLowerCase()),
      ),
      ...expenseCategories.map((item) => item.title),
    ].some(
      (name) =>
        name.toLowerCase() === title.toLowerCase() &&
        name.toLowerCase() !== categoryEditingName.toLowerCase(),
    );
    if (duplicate) return toast("An expense category with this name already exists.", "error");
    const categoryRecord = expenseCategories.find(
      (item) => item.title.toLowerCase() === categoryEditingName.toLowerCase(),
    );
    const savedType = String(
      categoryRecord?.payload?.expenseType ||
        records.find(
          (record) =>
            String(record.payload.category || "").toLowerCase() ===
            categoryEditingName.toLowerCase(),
        )?.payload.expenseType ||
        "Direct Expense",
    );
    if (title === categoryEditingName && categoryEditType === savedType) {
      setCategoryEditingName("");
      return;
    }
    setCategoryEditBusy(true);
    try {
      const categoryResponse = await fetch(
        categoryRecord
          ? `/api/v1/expense-categories/${categoryRecord.id}`
          : "/api/v1/expense-categories",
        {
          method: categoryRecord ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            categoryRecord
              ? {
                  businessId: business.id,
                  title,
                  payload: {
                    ...categoryRecord.payload,
                    kind: "expense-category",
                    expenseType: categoryEditType,
                  },
                }
              : {
                  businessId: business.id,
                  firmId: business.firms?.[0]?.id || null,
                  title,
                  payload: { kind: "expense-category", expenseType: categoryEditType },
                },
          ),
        },
      );
      const categoryResult = await categoryResponse.json();
      if (!categoryResponse.ok)
        throw new Error(categoryResult.error || "Could not update expense category.");
      const matchingRecords = records.filter(
        (record) =>
          String(record.payload.category || "").toLowerCase() === categoryEditingName.toLowerCase(),
      );
      const updates = await Promise.all(
        matchingRecords.map(async (record) => {
          const response = await fetch(`/api/v1/expenses/${record.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              businessId: business.id,
              title: record.title,
              payload: { ...record.payload, category: title, expenseType: categoryEditType },
            }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || `Could not update ${record.title}.`);
          return result.data as Expense;
        }),
      );
      const updatedById = new Map(updates.map((record) => [record.id, record]));
      setRecords((current) => current.map((record) => updatedById.get(record.id) || record));
      setExpenseCategories((current) =>
        categoryRecord
          ? current.map((item) => (item.id === categoryRecord.id ? categoryResult.data : item))
          : [...current, categoryResult.data],
      );
      setSelectedTracker(title);
      setTrackerTab("category");
      setCategoryEditingName("");
      toast("Expense category updated.", "success");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not update expense category.", "error");
    } finally {
      setCategoryEditBusy(false);
    }
  };
  if ((!expenseDataLoaded || !expenseCategoriesLoaded) && !(entry && business)) {
    return (
      <main
        className="grid min-h-[calc(100vh-72px)] place-items-center bg-[#dfeaf3] text-sm text-slate-500"
        role="status"
      >
        <span>{entry ? "Loading expense entry..." : "Loading expenses..."}</span>
      </main>
    );
  }
  return (
    <main className="flex h-full min-h-0 flex-col bg-[#f3f5f8] p-3 text-[#202b38]">
      <div className="hidden grid h-14 grid-cols-2 border-b border-slate-300 bg-white text-lg font-semibold">
        <button
          onClick={() => {
            setTrackerTab("category");
            setSelectedTracker("");
          }}
          className={`border-b-2 ${trackerTab === "category" ? "border-[#47698c] text-[#202b38]" : "border-transparent text-slate-400"}`}
        >
          CATEGORY
        </button>
        <button
          onClick={() => {
            setTrackerTab("items");
            setSelectedTracker("");
          }}
          className={`border-b-2 ${trackerTab === "items" ? "border-[#47698c] text-[#202b38]" : "border-transparent text-slate-400"}`}
        >
          ITEMS
        </button>
      </div>
      <div className="account-panes flex min-h-0 flex-1 gap-3">
        <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
          <div className="grid h-9 grid-cols-2 border-b border-[#dce2ea] text-xs font-medium text-[#526b89]">
            <button
              onClick={() => {
                setTrackerTab("category");
                setSelectedTracker("");
              }}
              className={`border-b-2 ${trackerTab === "category" ? "border-[#47698c] text-[#202b38]" : "border-transparent"}`}
            >
              CATEGORY
            </button>
            <button
              onClick={() => {
                setTrackerTab("items");
                setSelectedTracker("");
              }}
              className={`border-b-2 ${trackerTab === "items" ? "border-[#47698c] text-[#202b38]" : "border-transparent"}`}
            >
              ITEMS
            </button>
          </div>
          <div className="flex h-12 items-center justify-between border-b border-[#dce2ea] px-3">
            <label className="flex h-7 w-[98px] items-center gap-1 rounded border border-[#dce2ea] px-2 text-[#7d8fa5]">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="min-w-0 w-full border-0 text-xs outline-none"
              />
            </label>
            <button
              onClick={() => openEntry()}
              className="flex h-7 items-center gap-1 rounded bg-[#47698c] px-2 text-xs font-semibold text-white hover:bg-[#3c5b7b]"
            >
              <Plus size={13} /> Add Expense
            </button>
          </div>
          <div className="grid grid-cols-[1fr_auto] border-b border-[#dce2ea] bg-[#f3f5f8] px-3 py-2 text-xs font-medium text-[#526b89]">
            <span>{trackerTab === "category" ? "CATEGORY" : "ITEM"}</span>
            <span>AMOUNT</span>
          </div>
          <div className="flex-1 overflow-auto">
            {trackerRows.map((row) => (
              <div
                key={row.name}
                className={`relative grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-[#e6ebf1] px-3 py-2.5 text-sm ${row.name === activeTracker ? "border-l-2 border-l-[#47698c] bg-[#f1f5f9]" : "hover:bg-[#f8fafc]"}`}
              >
                <button onClick={() => setSelectedTracker(row.name)} className="min-w-0 text-left">
                  {row.name}
                </button>
                <span
                  className={`font-medium ${Number(row.amount || 0) < 0 ? "text-red-600" : ""}`}
                >
                  {Number(row.amount || 0).toLocaleString("en-IN")}
                </span>
                <span data-expense-category-actions>
                  <button
                    type="button"
                    aria-label={`${row.name} actions`}
                    onClick={() =>
                      setCategoryMenuName((current) => (current === row.name ? "" : row.name))
                    }
                    className="rounded p-1 text-slate-500 hover:bg-white/70"
                  >
                    <MoreVertical size={17} />
                  </button>
                  {categoryMenuName === row.name && (
                    <div className="absolute right-2 top-10 z-40 w-52 rounded-xl bg-white py-2 shadow-xl ring-1 ring-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTracker(row.name);
                          setCategoryEditingName(row.name);
                          setCategoryEditDraft(row.name);
                          const categoryRecord = expenseCategories.find(
                            (item) => item.title.toLowerCase() === row.name.toLowerCase(),
                          );
                          const expenseType =
                            categoryRecord?.payload?.expenseType ||
                            records.find(
                              (record) =>
                                String(record.payload.category || "").toLowerCase() ===
                                row.name.toLowerCase(),
                            )?.payload.expenseType ||
                            "Direct Expense";
                          setCategoryEditType(String(expenseType));
                          setCategoryMenuName("");
                        }}
                        className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                      >
                        View/Edit
                      </button>
                      <button
                        onClick={() => {
                          deleteCategory(row.name);
                          setCategoryMenuName("");
                        }}
                        className="block w-full px-5 py-2.5 text-left text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </span>
              </div>
            ))}
          </div>
        </aside>
        <section className="min-w-0 flex-1 overflow-visible rounded-md border border-[#dce2ea] bg-white">
          <header className="flex items-start justify-between border-b border-[#dce2ea] px-3 py-3">
            <div>
              <h1 className="text-lg font-semibold">
                {activeTracker || (trackerTab === "category" ? "Category" : "Items")}
              </h1>
              <p className="mt-0.5 text-xs text-[#64748b]">
                {String(
                  expenseCategories.find(
                    (item) => item.title.toLowerCase() === activeTracker.toLowerCase(),
                  )?.payload?.expenseType ||
                    records.find(
                      (record) =>
                        String(record.payload.category || "").toLowerCase() ===
                        activeTracker.toLowerCase(),
                    )?.payload.expenseType ||
                    "Direct Expense",
                )}
              </p>
            </div>
          </header>
          <div className="p-3">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Transactions</h2>
              <label className="flex h-8 w-40 items-center rounded border border-[#dce2ea] px-2">
                <Search size={14} className="text-[#7d8fa5]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  className="w-full border-0 px-2 text-sm outline-none"
                />
              </label>
            </div>
            <div className="overflow-visible">
              <table className="w-full min-w-[850px] text-sm">
                <thead className="bg-[#f3f5f8] text-xs font-medium text-[#526b89]">
                  <tr>
                    {["DATE", "EXP NO.", "PARTY", "PAYMENT TYPE", "AMOUNT", "BALANCE", ""].map(
                      (head) => (
                        <th key={head} className="px-3 py-2 text-left font-medium">
                          {head}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {selectedRecords.map((record) => {
                    const p = record.payload;
                    return (
                      <tr key={record.id} className="border-t border-[#e6ebf1] hover:bg-[#f8fafc]">
                        <td className="px-3 py-2.5">{displayDate(p.date)}</td>
                        <td className="px-3 py-2.5 text-[#47698c]">
                          {String(p.expenseNo || record.title)}
                        </td>
                        <td className="px-3 py-2.5">{String(p.party || "")}</td>
                        <td className="px-3 py-2.5">{String(p.paymentType || "Cash")}</td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={Number(p.total ?? p.amount ?? 0) < 0 ? "text-red-600" : ""}
                          >
                            {Number(p.total ?? p.amount ?? 0).toLocaleString("en-IN")}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">0</td>
                        <td data-expense-actions className="relative px-3 py-2.5">
                          <button
                            type="button"
                            aria-label="Expense actions"
                            onClick={() =>
                              setActionMenuId((current) => (current === record.id ? "" : record.id))
                            }
                            className="ml-auto block rounded p-1 text-slate-500 hover:bg-white/70"
                          >
                            <MoreVertical size={18} />
                          </button>
                          {actionMenuId === record.id && (
                            <div className="absolute right-2 top-10 z-40 w-52 rounded-xl bg-white py-2 shadow-xl ring-1 ring-slate-200">
                              <button
                                onClick={() => {
                                  openEntry(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                View/Edit
                              </button>
                              <button
                                onClick={() => {
                                  void deleteExpense(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => {
                                  void duplicateExpense(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                Duplicate
                              </button>
                              <button
                                onClick={() => {
                                  setPreviewExpense(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                Open PDF
                              </button>
                              <button
                                onClick={() => {
                                  setPreviewExpense(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                Preview
                              </button>
                              <button
                                onClick={() => {
                                  window.print();
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                Print
                              </button>
                              <button
                                onClick={() => {
                                  void viewHistory(record);
                                  setActionMenuId("");
                                }}
                                className="block w-full px-5 py-2.5 text-left hover:bg-slate-50"
                              >
                                View History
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
            {!selectedRecords.length && (
              <div className="grid min-h-64 place-items-center text-slate-400">
                No transactions to show
              </div>
            )}
          </div>
        </section>
      </div>
      {categoryToDelete && (
        <div
          className="fixed inset-0 z-[12500] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCategoryToDelete(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-expense-category-title"
            className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              aria-label="Cancel category deletion"
              onClick={() => setCategoryToDelete(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-500 hover:bg-slate-100"
            >
              <X size={20} />
            </button>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-rose-100 text-rose-600">
              <CircleX size={32} strokeWidth={2.2} />
            </div>
            <h2
              id="delete-expense-category-title"
              className="mt-3 text-center text-2xl font-bold text-slate-900"
            >
              Delete expense category?
            </h2>
            <p className="mt-2 text-center text-sm text-slate-600">
              Delete empty expense category{" "}
              <strong className="text-slate-800">“{categoryToDelete}”</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteCategory()}
                className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 font-semibold text-white shadow hover:bg-rose-700"
              >
                <X size={17} /> Delete
              </button>
            </div>
          </section>
        </div>
      )}
      {categoryEditingName && (
        <div className="fixed inset-0 z-[12500] grid place-items-center bg-slate-950/40 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void editCategory();
            }}
            className="w-full max-w-[320px] rounded-[4px] bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between px-6 pb-4 pt-5">
              <h2 className="text-base font-semibold text-[#294463]">Edit Expense Category</h2>
              <button
                type="button"
                onClick={() => setCategoryEditingName("")}
                aria-label="Close"
                className="text-slate-400"
              >
                <X size={16} />
              </button>
            </header>
            <div className="space-y-5 px-6 pb-5">
              <label className="relative block text-[13px] text-[#73839a]">
                <span className="absolute -top-2 left-2 bg-white px-1 text-xs">
                  Expense Category
                </span>
                <input
                  autoFocus
                  value={categoryEditDraft}
                  onChange={(event) => setCategoryEditDraft(event.target.value)}
                  className="h-10 w-full rounded border border-[#c9c9c9] px-3 text-sm text-[#222] outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="relative block text-[13px] text-[#73839a]">
                <span className="absolute -top-2 left-2 z-10 bg-white px-1 text-xs text-[#47698c]">
                  Expense Type
                </span>
                <CustomSelect
                  value={categoryEditType}
                  onChange={(event) => setCategoryEditType(event.target.value)}
                  className="h-10 w-full rounded border-2 border-[#47698c] bg-white px-3 text-sm text-[#222] outline-none"
                >
                  <option>Direct Expense</option>
                  <option>Indirect Expense</option>
                </CustomSelect>
              </label>
            </div>
            <footer className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={() => setCategoryEditingName("")}
                className="h-9 rounded border border-[#47698c] px-4 text-sm text-[#47698c]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={categoryEditBusy || !categoryEditDraft.trim()}
                className="h-9 rounded bg-[#47698c] px-5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {categoryEditBusy ? "Saving..." : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {entry && business && (
        <Entry
          business={business}
          expenseRecords={records}
          hiddenDefaultCategories={hiddenDefaultCategories}
          existing={editingExpense}
          onClose={closeEntry}
          onSaved={() => {
            closeEntry();
            void load();
          }}
        />
      )}
      {previewExpense && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4">
          <div className="w-full max-w-2xl rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-xl font-semibold">Expense Preview</h2>
              <button onClick={() => setPreviewExpense(null)} aria-label="Close">
                <X />
              </button>
            </div>
            <div className="space-y-5 p-6 text-sm">
              <div className="flex justify-between">
                <div>
                  <p className="font-semibold text-slate-500">CATEGORY</p>
                  <p className="mt-1 text-lg font-bold">
                    {String(previewExpense.payload.category || "General")}
                  </p>
                </div>
                <div className="text-right">
                  <p>
                    Expense No. {String(previewExpense.payload.expenseNo || previewExpense.title)}
                  </p>
                  <p className="mt-1">{displayDate(previewExpense.payload.date)}</p>
                </div>
              </div>
              <table className="w-full border text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border p-2 text-left">Item</th>
                    <th className="border p-2 text-right">Qty</th>
                    <th className="border p-2 text-right">Price</th>
                    <th className="border p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(Array.isArray(previewExpense.payload.items)
                    ? previewExpense.payload.items
                    : []
                  ).map((item, index) => {
                    const line = item as { name?: unknown; qty?: unknown; price?: unknown };
                    return (
                      <tr key={index}>
                        <td className="border p-2">{String(line.name || "Expense item")}</td>
                        <td className="border p-2 text-right">{String(line.qty || 0)}</td>
                        <td className="border p-2 text-right">{money(line.price)}</td>
                        <td className="border p-2 text-right">
                          {money(Number(line.qty || 0) * Number(line.price || 0))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-right text-lg font-bold">
                Total: {money(previewExpense.payload.total ?? previewExpense.payload.amount)}
              </p>
            </div>
            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <button
                onClick={() => window.print()}
                className="rounded border px-4 py-2 font-semibold"
              >
                Print
              </button>
              <button
                onClick={() => setPreviewExpense(null)}
                className="rounded bg-[#47698c] px-4 py-2 font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {historyExpense && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-xl font-semibold">Expense History</h2>
              <button onClick={() => setHistoryExpense(null)} aria-label="Close">
                <X />
              </button>
            </div>
            <div className="max-h-80 overflow-auto p-6">
              {historyEvents.length ? (
                historyEvents.map((event) => (
                  <div key={event.id} className="border-b py-3">
                    <b>{String(event.payload.event || event.title)}</b>
                    <p className="mt-1 text-sm text-slate-500">{displayDate(event.payload.at)}</p>
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No recorded history for this expense.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
