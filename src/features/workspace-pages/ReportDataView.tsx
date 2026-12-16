"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EllipsisVertical,
  FileSpreadsheet,
  Filter,
  Printer,
  Search,
  Share2,
  X,
} from "lucide-react";
import { useBusinessName } from "@/context/BusinessContext";
import { downloadExcelWorkbook } from "@/lib/excelExport";
import { elementAsPdfBlob } from "@/lib/domPdf";

type RecordRow = {
  id: string;
  resource: string;
  title: string;
  status: string;
  firmId?: string | null;
  createdAt?: string;
  payload: Record<string, unknown>;
};
type Firm = { id: string; name: string; gstin?: string; stateCode?: string };
type Business = { id: string; name?: string; legalName?: string; gstin?: string; firms?: Firm[] };
type ReportUser = { id: string; name: string };
type ReportLine = {
  id: string;
  date: string;
  type: string;
  name: string;
  reference: string;
  amount: number;
  paid: number;
  balance: number;
  firm: string;
  detail: string;
  resource: string;
  fields: Record<string, string | number>;
};
type ProfitLossNode = {
  id: string;
  label: string;
  amount: number;
  children?: ProfitLossNode[];
  strong?: boolean;
  hideAmount?: boolean;
  tone?: "positive" | "negative";
  showMinus?: boolean;
};
type TrialBalanceNode = {
  id: string;
  label: string;
  opening: number;
  debit: number;
  credit: number;
  closing: number;
  children?: TrialBalanceNode[];
};

const configurations: Record<string, { resources: string[]; title?: string; lineItems?: boolean }> =
  {
    "Day book": {
      resources: [
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "payment-in",
        "payment-out",
        "cashbook",
        "bank-transactions",
        "sale-returns",
        "purchase-returns",
      ],
    },
    "All Transactions": {
      resources: [
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "payment-in",
        "payment-out",
        "cashbook",
        "bank-transactions",
        "sale-returns",
        "purchase-returns",
        "loan-transactions",
      ],
    },
    "Profit And Loss": {
      resources: [
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "sale-returns",
        "purchase-returns",
        "loan-transactions",
        "items",
      ],
    },
    "Bill Wise Profit": { resources: ["sale-invoices", "items"] },
    "Cash flow": {
      resources: ["cashbook", "cash-in-hand", "bank-transactions", "payment-in", "payment-out"],
    },
    "Trial Balance Report": {
      resources: [
        "sale-invoices",
        "purchase-bills",
        "sale-returns",
        "purchase-returns",
        "expenses",
        "payment-in",
        "payment-out",
        "cashbook",
        "cash-in-hand",
        "bank-accounts",
        "bank-transactions",
        "loan-accounts",
        "loan-transactions",
        "parties",
        "items",
        "cheques",
        "sale-orders",
        "purchase-orders",
      ],
    },
    "Balance Sheet": {
      resources: [
        "sale-invoices",
        "purchase-bills",
        "bank-accounts",
        "bank-transactions",
        "cashbook",
        "cash-in-hand",
        "loan-accounts",
        "loan-transactions",
        "parties",
        "items",
        "expenses",
        "cheques",
      ],
    },
    "Party Statement": {
      resources: [
        "parties",
        "sale-invoices",
        "purchase-bills",
        "payment-in",
        "payment-out",
        "sale-returns",
        "purchase-returns",
      ],
    },
    "Party wise Profit & Loss": {
      resources: ["parties", "sale-invoices", "purchase-bills", "expenses", "items"],
    },
    "All parties": {
      resources: ["parties", "sale-invoices", "purchase-bills", "payment-in", "payment-out"],
    },
    "Party Report By Item": {
      resources: ["parties", "sale-invoices", "purchase-bills"],
      lineItems: true,
    },
    "Sale Purchase By Party": { resources: ["parties", "sale-invoices", "purchase-bills"] },
    "Sale Purchase By Party Group": { resources: ["parties", "sale-invoices", "purchase-bills"] },
    "GSTR 1": { resources: ["sale-invoices", "sale-returns"], lineItems: true },
    "GSTR 2": { resources: ["purchase-bills", "purchase-returns"], lineItems: true },
    "GSTR 3 B": {
      resources: ["sale-invoices", "purchase-bills", "sale-returns", "purchase-returns"],
      lineItems: true,
    },
    "GSTR 9": {
      resources: ["sale-invoices", "purchase-bills", "sale-returns", "purchase-returns"],
      lineItems: true,
    },
    "Sale Summary By HSN": { resources: ["sale-invoices"], lineItems: true },
    "SAC Report": { resources: ["sale-invoices", "purchase-bills"], lineItems: true },
    "Stock summary": { resources: ["items", "stock-adjustments"], lineItems: true },
    "Item Report By Party": { resources: ["sale-invoices", "purchase-bills"], lineItems: true },
    "Item Wise Profit And Loss": {
      resources: ["sale-invoices", "purchase-bills"],
      lineItems: true,
    },
    "Item Category Wise Profit And Loss": {
      resources: ["items", "item-categories", "sale-invoices", "purchase-bills"],
      lineItems: true,
    },
    "Low Stock Summary": { resources: ["items", "low-stock"], lineItems: true },
    "Stock Detail": {
      resources: ["items", "sale-invoices", "purchase-bills", "stock-adjustments"],
      lineItems: true,
    },
    "Item Detail": { resources: ["items", "sale-invoices", "purchase-bills"], lineItems: true },
    "Sale/ Purchase Report By Item Category": {
      resources: ["sale-invoices", "purchase-bills", "items"],
      lineItems: true,
    },
    "Stock Summary Report By Item Category": {
      resources: ["items", "item-categories", "stock-adjustments"],
      lineItems: true,
    },
    "Item Wise Discount": {
      resources: ["sale-invoices", "purchase-bills", "items"],
      lineItems: true,
    },
    "Bank Statement": { resources: ["bank-accounts", "bank-transactions"] },
    "Discount Report": { resources: ["sale-invoices", "purchase-bills"], lineItems: true },
    "GST Report": { resources: ["sale-invoices", "purchase-bills", "expenses"], lineItems: true },
    "GST Rate Report": {
      resources: ["sale-invoices", "purchase-bills", "expenses"],
      lineItems: true,
    },
    "Form No. 27EQ": { resources: ["sale-invoices", "purchase-bills", "expenses"] },
    "TCS Receivable": { resources: ["sale-invoices"] },
    "TDS Payable": { resources: ["expenses", "purchase-bills"] },
    "TDS Receivable": { resources: ["sale-invoices"] },
    Expense: { resources: ["expenses"] },
    "Expense Category Report": { resources: ["expenses", "expense-categories"] },
    "Expense Item Report": { resources: ["expenses"], lineItems: true },
    "Sale/ Purchase Orders": { resources: ["sale-orders", "purchase-orders"] },
    "Sale/ Purchase Order Item": { resources: ["sale-orders", "purchase-orders"], lineItems: true },
    "Loan Statement": { resources: ["loan-accounts", "loan-transactions"] },
  };

const dateIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const displayDate = (v: unknown) => {
  const s = String(v || "").slice(0, 10);
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB");
};
const num = (v: unknown) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const money = (v: number) => `₹ ${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const labelFor = (resource: string, payload: Record<string, unknown>) => {
  const explicit = String(payload.transactionType || payload.kind || "");
  if (explicit) return explicit;
  const labels: Record<string, string> = {
    "sale-invoices": "Sale",
    "purchase-bills": "Purchase",
    expenses: "Expense",
    "payment-in": "Payment-In",
    "payment-out": "Payment-Out",
    cashbook: "Cashbook",
    "cash-in-hand": "Cash",
    "bank-transactions": "Bank Transaction",
    "sale-returns": "Sale Return",
    "purchase-returns": "Purchase Return",
    "loan-transactions": String(payload.type || "Loan Transaction"),
    "loan-accounts": "Loan Account",
    "bank-accounts": "Bank Account",
    parties: "Party",
    items: "Item",
    "sale-orders": "Sale Order",
    "purchase-orders": "Purchase Order",
    "stock-adjustments": "Stock Adjustment",
    "item-categories": "Item Category",
    "expense-categories": "Expense Category",
    "low-stock": "Low Stock",
  };
  return labels[resource] || resource;
};
const columnsFor = (report: string): string[] => {
  if (report === "Day book")
    return [
      "Name",
      "Ref No.",
      "Type",
      "Payment Type",
      "Total",
      "Money In",
      "Money Out",
      "Print / Share",
    ];
  if (report === "Cash flow")
    return [
      "Date",
      "Ref No.",
      "Name",
      "Category",
      "Type",
      "Cash In",
      "Cash Out",
      "Running Cash",
      "Print / Share",
    ];
  if (report === "All Transactions")
    return [
      "#",
      "Date",
      "Ref No.",
      "Party Name",
      "Category Name",
      "Type",
      "Total",
      "Received/Paid",
      "Balance",
      "Print / Share",
    ];
  if (report === "Profit And Loss")
    return [
      "#",
      "Date",
      "Ref No.",
      "Party Name",
      "Category Name",
      "Type",
      "Total",
      "Received / Paid",
      "Balance",
      "Print / Share",
    ];
  if (["Trial Balance Report", "Balance Sheet"].includes(report))
    return ["Account", "Debit", "Credit"];
  if (report === "Party Statement")
    return ["Date", "Type", "Ref No.", "Particulars", "Amount", "Received / Paid", "Balance"];
  if (
    ["Party wise Profit & Loss", "Sale Purchase By Party", "Sale Purchase By Party Group"].includes(
      report,
    )
  )
    return ["Party Name", "Phone", "GSTIN", "Sale Amount", "Purchase Amount", "Balance"];
  if (report === "All parties")
    return ["Party Name", "Phone", "GSTIN", "Email", "Opening Balance", "Balance"];
  if (
    [
      "Stock summary",
      "Low Stock Summary",
      "Stock Detail",
      "Item Detail",
      "Item Category Wise Profit And Loss",
      "Stock Summary Report By Item Category",
    ].includes(report)
  )
    return ["Item Name", "HSN/SAC", "Category", "Unit", "In Stock", "Sale Price", "Purchase Price"];
  if (
    [
      "GSTR 1",
      "GSTR 2",
      "GSTR 3 B",
      "GSTR 9",
      "Sale Summary By HSN",
      "SAC Report",
      "GST Report",
      "GST Rate Report",
      "Form No. 27EQ",
      "TCS Receivable",
      "TDS Payable",
      "TDS Receivable",
    ].includes(report)
  )
    return [
      "Date",
      "Invoice No.",
      "Party Name",
      "GSTIN",
      "HSN/SAC",
      "Quantity",
      "Taxable Value",
      "Tax",
      "Total Amount",
    ];
  if (report === "Loan Statement")
    return [
      "Date",
      "Account Name",
      "Transaction Type",
      "Principal",
      "Interest & Other Charges",
      "Total Amount",
      "Reference",
    ];
  if (report === "Bank Statement")
    return ["Date", "Account Name", "Transaction Type", "Details", "Amount", "Balance"];
  if (["Expense", "Expense Category Report", "Expense Item Report"].includes(report))
    return [
      "Date",
      "Expense Category",
      "Payment Type",
      "Reference",
      "Amount",
      "Paid From",
      "Description",
    ];
  if (["Sale/ Purchase Orders", "Sale/ Purchase Order Item"].includes(report))
    return ["Date", "Order No.", "Party Name", "Order Type", "Status", "Amount", "Balance Due"];
  if (["Sale/ Purchase Report By Item Category"].includes(report))
    return [
      "Category",
      "Date",
      "Item Name",
      "Party Name",
      "Quantity",
      "Transaction Type",
      "Amount",
    ];
  if (
    [
      "Party Report By Item",
      "Item Report By Party",
      "Item Wise Profit And Loss",
      "Item Wise Discount",
      "Discount Report",
      "Bill Wise Profit",
    ].includes(report)
  )
    return [
      "Date",
      "Item Name",
      "Party Name",
      "HSN/SAC",
      "Quantity",
      "Rate",
      "Discount",
      "Amount",
      "Transaction Type",
    ];
  if (["Profit And Loss", "Cash flow", "Trial Balance Report", "Balance Sheet"].includes(report))
    return [
      "Date",
      "Particulars",
      "Type",
      "Reference",
      "Debit / Outflow",
      "Credit / Inflow",
      "Balance",
    ];
  return [
    "Date",
    "Type",
    "Name / Party",
    "Ref No.",
    "Payment Type",
    "Amount",
    "Paid",
    "Balance",
    "Firm",
    "Details",
  ];
};

export default function ReportDataView({ reportName }: { reportName: string }) {
  const { settings } = useBusinessName();
  const config = configurations[reportName] || { resources: ["sale-invoices", "purchase-bills"] };
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [stockByItem, setStockByItem] = useState<Record<string, number>>({});
  const [start, setStart] = useState(() => {
    const n = new Date();
    return reportName === "Day book"
      ? dateIso(n)
      : ["Balance Sheet", "Trial Balance Report"].includes(reportName)
        ? dateIso(new Date(n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1, 3, 1))
        : reportName === "GSTR 9"
          ? "2025-04-01"
          : dateIso(new Date(n.getFullYear(), n.getMonth(), 1));
  });
  const [end, setEnd] = useState(() => {
    const n = new Date();
    return reportName === "GSTR 9"
      ? "2026-03-31"
      : [
            "Day book",
            "Profit And Loss",
            "Bill Wise Profit",
            "Balance Sheet",
            "Trial Balance Report",
          ].includes(reportName)
        ? dateIso(n)
        : dateIso(new Date(n.getFullYear(), n.getMonth() + 1, 0));
  });
  const [firmId, setFirmId] = useState("all");
  const [userId, setUserId] = useState("all");
  const [users, setUsers] = useState<ReportUser[]>([]);
  const [period, setPeriod] = useState(
    reportName === "Trial Balance Report" ? "Custom" : "This Month",
  );
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [showZeroBalances, setShowZeroBalances] = useState(false);
  const [showWorkingTrialBalance, setShowWorkingTrialBalance] = useState(false);
  const [selectedTrialAccount, setSelectedTrialAccount] = useState<TrialBalanceNode | null>(null);
  const [expandedTrialBalance, setExpandedTrialBalance] = useState<Set<string>>(
    new Set(["tb-assets", "tb-equities-liabilities", "tb-incomes", "tb-expenses"]),
  );
  const [transactionTypeFilter, setTransactionTypeFilter] = useState("All Transaction");
  const [actionMenuId, setActionMenuId] = useState("");
  const [profitLossView, setProfitLossView] = useState<"Vyapar" | "Accounting">("Vyapar");
  const [expandedProfitLoss, setExpandedProfitLoss] = useState<Set<string>>(new Set());
  const [billPartyFilter, setBillPartyFilter] = useState("");
  const [expandedBillId, setExpandedBillId] = useState("");
  const [billDetailsOpen, setBillDetailsOpen] = useState(true);
  const [balanceLayout, setBalanceLayout] = useState<"Horizontal" | "Vertical">("Horizontal");
  const [expandedBalance, setExpandedBalance] = useState<Set<string>>(
    new Set([
      "capital",
      "owners-equity",
      "reserves",
      "long-term-liabilities",
      "current-liabilities",
      "other-current-liabilities",
      "current-assets",
      "bank-accounts",
      "cash-accounts",
      "other-current-assets",
      "opening-difference",
    ]),
  );
  const [selectedParty, setSelectedParty] = useState("all");
  const [partyView, setPartyView] = useState<"Vyapar" | "Accounting">("Vyapar");
  const [partySummaryOpen, setPartySummaryOpen] = useState(false);
  const [itemCategoryFilter, setItemCategoryFilter] = useState("all");
  const [itemNameFilter, setItemNameFilter] = useState("");
  const [itemDateFilter, setItemDateFilter] = useState(true);
  const [itemsHavingSale, setItemsHavingSale] = useState(false);
  const [showItemsInStock, setShowItemsInStock] = useState(false);
  const [discountDetailItem, setDiscountDetailItem] = useState<string>("");
  const [selectedLoanAccount, setSelectedLoanAccount] = useState("all");
  const [selectedBankAccount, setSelectedBankAccount] = useState("all");
  const [orderTypeFilter, setOrderTypeFilter] = useState("Sale Order");
  const [orderStatusFilter, setOrderStatusFilter] = useState("All Status");
  const [gstTableView, setGstTableView] = useState<"Summary view" | "Transaction view">(
    "Summary view",
  );
  const [removeEInvoice, setRemoveEInvoice] = useState(true);
  const [considerNonTax, setConsiderNonTax] = useState(false);
  const [gstErrorDialog, setGstErrorDialog] = useState<
    "Business" | "Item" | "Party" | "Invoice" | "All" | ""
  >("");
  const [gstTurnover, setGstTurnover] = useState("");
  const [savingGstReview, setSavingGstReview] = useState(false);
  const [gstReviewSaved, setGstReviewSaved] = useState(false);
  const [financialYear, setFinancialYear] = useState("2025-2026");
  const [expandedGstId, setExpandedGstId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setGstTurnover(window.localStorage.getItem("vyaparflow-gstr1-turnover") || "");
  }, []);
  useEffect(() => {
    const party = new URLSearchParams(window.location.search).get("party");
    if (party) setSelectedParty(party);
  }, []);
  useEffect(() => {
    if (settings.enableAccountingModule === false) {
      setProfitLossView("Vyapar");
      setPartyView("Vyapar");
    }
  }, [settings.enableAccountingModule]);

  useEffect(() => {
    let live = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const br = await fetch("/api/v1/businesses");
        const bj = await br.json();
        if (!br.ok) throw new Error(bj.error || "Could not load business.");
        const current = bj.data?.[0] as Business | undefined;
        if (!current) {
          if (live) {
            setBusiness(null);
            setRecords([]);
          }
          return;
        }
        if (live) setBusiness(current);
        const userRequest = fetch(
          `/api/v1/businesses/${encodeURIComponent(current.id)}/users`,
        ).then(async (r) => ({ ok: r.ok, data: await r.json() }));
        const stockRequest = config.resources.includes("items")
          ? fetch(`/api/v1/items/stocks?businessId=${encodeURIComponent(current.id)}`)
              .then(async (r) => ({ ok: r.ok, data: await r.json() }))
              .catch(() => ({ ok: false, data: { data: {} } }))
          : Promise.resolve({ ok: false, data: { data: {} } });
        const loaded = await Promise.all(
          config.resources.map(async (resource) => {
            const response = await fetch(
              `/api/v1/${resource}?businessId=${encodeURIComponent(current.id)}`,
            );
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || `Could not load ${resource}.`);
            return ((Array.isArray(result.data) ? result.data : []) as RecordRow[])
              .filter((row) => row.status === "ACTIVE")
              .map((row) => ({ ...row, resource }));
          }),
        );
        const [userResult, stockResult] = await Promise.all([userRequest, stockRequest]);
        if (live) {
          setRecords(loaded.flat());
          setUsers(userResult.ok ? userResult.data.data || [] : []);
          setStockByItem(stockResult.ok ? stockResult.data.data || {} : {});
        }
      } catch (cause) {
        if (live) setError(cause instanceof Error ? cause.message : "Could not load this report.");
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [reportName]);

  const firms = business?.firms || [];
  const rows = useMemo<ReportLine[]>(() => {
    const rawRows = records.flatMap((record) => {
      const p = record.payload || {};
      const date = String(p.date || record.createdAt || "").slice(0, 10);
      const total = num(
        p.total ??
          p.totalAmount ??
          p.amount ??
          p.balanceAmount ??
          p.currentBalance ??
          p.openingBalance,
      );
      const paid = num(
        p.paid ??
          p.paidAmount ??
          p.totalPaid ??
          (["payment-in", "payment-out"].includes(record.resource) ? total : 0),
      );
      const transactionType = labelFor(record.resource, p);
      const isOpening = String(p.type || p.transactionType || p.kind || "")
        .toLowerCase()
        .includes("opening");
      const cashbookType = String(p.type || p.transactionType || p.kind || "").toLowerCase();
      const inward = num(
        p.received ??
          p.moneyIn ??
          p.cashIn ??
          p.deposit ??
          p.inflow ??
          (record.resource === "sale-invoices" ||
          record.resource === "payment-in" ||
          (record.resource === "cashbook" && cashbookType.includes("deposit"))
            ? paid || total
            : isOpening && record.resource === "cashbook"
              ? total
              : 0),
      );
      const outward = num(
        p.paidOut ??
          p.moneyOut ??
          p.cashOut ??
          p.withdrawal ??
          p.outflow ??
          (["purchase-bills", "expenses", "payment-out"].includes(record.resource) ||
          (record.resource === "cashbook" && cashbookType.includes("withdraw"))
            ? paid || total
            : 0),
      );
      const base = {
        date,
        type: transactionType,
        name: String(
          p.party || p.partyName || p.name || p.accountName || p.category || record.title || "—",
        ),
        reference: String(p.invoiceNo || p.referenceNo || p.chequeNo || p.accountNumber || "—"),
        amount: total,
        paid,
        balance: num(p.due ?? p.balance ?? Math.max(0, total - paid)),
        firm: firms.find((f) => f.id === record.firmId)?.name || "—",
        detail: String(p.description || p.notes || ""),
        resource: record.resource,
        fields: {
          "Payment Type": String(p.paymentMode || p.paymentType || "—"),
          Phone: String(p.phone || "—"),
          GSTIN: String(p.gstin || "—"),
          Email: String(p.email || "—"),
          "Opening Balance": num(p.openingBalance),
          Category: String(p.category || p.expenseCategory || "—"),
          Unit: String(p.unit || "—"),
          "In Stock": num(stockByItem[record.id] ?? p.currentStock ?? p.stock ?? p.quantity),
          "Sale Price": num(p.salePrice),
          "Purchase Price": num(p.purchasePrice),
          "HSN/SAC": String(p.hsn || p.sac || "—"),
          Quantity: num(p.qty ?? p.quantity),
          "Taxable Value": num(p.taxableValue ?? p.subTotal ?? p.total),
          Tax: num(p.taxAmount ?? p.tax),
          Profit: num(p.profit ?? p.profitAmount),
          Status: String(p.status || "—"),
          "Paid From": String(p.paidFrom || p.paymentMode || "—"),
          "Order Type": transactionType,
          "Order No.": String(p.orderNo || p.orderNumber || p.referenceNo || "—"),
          "Account Name": String(
            p.accountName || p.loanAccountName || p.bankName || p.name || record.title,
          ),
          Principal: num(p.principal),
          "Interest & Other Charges": num(p.interest ?? p.charges ?? p.fees),
          "Debit / Outflow": num(p.debit ?? p.withdrawal ?? p.outflow),
          "Credit / Inflow": num(p.credit ?? p.deposit ?? p.inflow),
          Particulars: String(p.particulars || p.name || p.party || record.title),
          "Party Name": String(p.party || p.partyName || p.name || "—"),
          Discount: num(p.discount),
          Rate: num(p.price ?? p.rate),
          "Transaction Type": transactionType,
          "Cash In": inward,
          "Cash Out": outward,
          "Money In": inward,
          "Money Out": outward,
          "Category Name": String(p.category || p.expenseCategory || "—"),
          Account: String(p.accountName || p.loanAccountName || p.category || record.title),
          Debit: outward,
          Credit: inward,
        },
      };
      if (config.lineItems && Array.isArray(p.items) && p.items.length)
        return p.items.map((item, i) => {
          const line = item as Record<string, unknown>;
          const qty = num(line.qty ?? line.quantity);
          const rate = num(line.price ?? line.rate ?? line.amount);
          return {
            ...base,
            id: `${record.id}-${i}`,
            name: String(line.name || line.itemName || base.name),
            amount: num(line.total ?? line.lineTotal ?? qty * rate),
            detail: [
              String(line.hsn || ""),
              `${qty || 0} ${String(line.unit || "")}`.trim(),
              base.detail,
            ]
              .filter(Boolean)
              .join(" · "),
            fields: {
              ...base.fields,
              "Item Name": String(line.name || line.itemName || "—"),
              "HSN/SAC": String(line.hsn || line.sac || base.fields["HSN/SAC"]),
              Quantity: qty,
              Unit: String(line.unit || "—"),
              Rate: rate,
              Discount: num(line.discount) + (qty * rate * num(line.discountPercent)) / 100,
              Tax: num(line.taxAmount ?? num(line.total) - qty * rate),
              "Taxable Value": Math.max(0, qty * rate - num(line.discount)),
            },
          };
        });
      return [{ ...base, id: record.id }];
    });
    if (
      [
        "Party wise Profit & Loss",
        "Sale Purchase By Party",
        "Sale Purchase By Party Group",
      ].includes(reportName)
    ) {
      const grouped = new Map<string, ReportLine>();
      rawRows
        .filter((row) => row.resource !== "parties")
        .forEach((row) => {
          const key = row.name.trim().toLocaleLowerCase();
          const current = grouped.get(key) || {
            ...row,
            id: `party-summary:${key}`,
            amount: 0,
            paid: 0,
            balance: 0,
            fields: { ...row.fields, "Sale Amount": 0, "Purchase Amount": 0 },
          };
          const isSale = ["sale-invoices", "sale-returns"].includes(row.resource);
          const isPurchase = ["purchase-bills", "purchase-returns"].includes(row.resource);
          const sign = ["sale-returns", "purchase-returns"].includes(row.resource) ? -1 : 1;
          const saleAmount = num(current.fields["Sale Amount"]) + (isSale ? row.amount * sign : 0);
          const purchaseAmount =
            num(current.fields["Purchase Amount"]) + (isPurchase ? row.amount * sign : 0);
          current.fields = {
            ...current.fields,
            "Sale Amount": saleAmount,
            "Purchase Amount": purchaseAmount,
          };
          current.amount += row.amount * sign;
          current.paid += row.paid;
          current.balance += row.balance;
          grouped.set(key, current);
        });
      return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
    }
    return rawRows;
  }, [records, config.lineItems, firms, stockByItem, reportName]);

  const visible = useMemo(
    () =>
      rows
        .filter((row) => {
          if ((start && row.date && row.date < start) || (end && row.date && row.date > end))
            return false;
          if (
            reportName === "All Transactions" &&
            transactionTypeFilter !== "All Transaction" &&
            row.type !== transactionTypeFilter
          )
            return false;
          const record = records.find((r) => r.id === row.id || row.id.startsWith(`${r.id}-`));
          if (firmId !== "all" && record?.firmId !== firmId) return false;
          if (userId !== "all" && String(record?.payload.createdByUserId || "") !== userId)
            return false;
          return `${row.date} ${row.type} ${row.name} ${row.reference} ${row.amount} ${row.detail} ${JSON.stringify(row.fields)}`
            .toLowerCase()
            .includes(query.toLowerCase());
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
    [rows, records, start, end, firmId, userId, query, reportName, transactionTypeFilter],
  );
  const displayRows = useMemo(
    () =>
      reportName === "Trial Balance Report" && !showZeroBalances
        ? visible.filter((row) => num(row.fields.Debit) !== 0 || num(row.fields.Credit) !== 0)
        : visible,
    [reportName, showZeroBalances, visible],
  );
  const partyOptions = useMemo(
    () =>
      [
        ...new Set(
          records
            .filter((record) => record.resource === "parties")
            .map((record) => record.title)
            .concat(rows.filter((row) => row.resource !== "parties").map((row) => row.name))
            .filter((name) => name && name !== "—"),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [records, rows],
  );
  const partySummaries = useMemo(() => {
    const grouped = new Map<
      string,
      { name: string; phone: string; sale: number; purchase: number; profit: number }
    >();
    records
      .filter((record) =>
        ["sale-invoices", "sale-returns", "purchase-bills", "purchase-returns"].includes(
          record.resource,
        ),
      )
      .forEach((record) => {
        const p = record.payload;
        const date = String(p.date || record.createdAt || "").slice(0, 10);
        if (
          (start && date && date < start) ||
          (end && date && date > end) ||
          (firmId !== "all" && record.firmId !== firmId)
        )
          return;
        const name = String(p.party || p.partyName || p.name || "—");
        const key = name.toLocaleLowerCase();
        const value = grouped.get(key) || {
          name,
          phone: String(p.phone || "—"),
          sale: 0,
          purchase: 0,
          profit: 0,
        };
        const amount = num(p.total ?? p.totalAmount ?? p.amount);
        const isReturn = ["sale-returns", "purchase-returns"].includes(record.resource);
        const sign = isReturn ? -1 : 1;
        if (["sale-invoices", "sale-returns"].includes(record.resource)) {
          value.sale += amount * sign;
          if (record.resource === "sale-invoices") {
            const invoiceItems = Array.isArray(p.items)
              ? (p.items as Record<string, unknown>[])
              : [];
            const invoiceProfit = p.profit ?? p.profitAmount;
            value.profit +=
              invoiceProfit != null
                ? num(invoiceProfit)
                : invoiceItems.reduce((sum, line) => {
                    const itemName = String(line.name || line.itemName || "").toLowerCase();
                    const itemRecord = records.find(
                      (r) =>
                        r.resource === "items" &&
                        (r.title.toLowerCase() === itemName ||
                          String(r.payload.name || "").toLowerCase() === itemName),
                    );
                    const qty = num(line.qty ?? line.quantity);
                    const lineTotal = num(
                      line.total ?? line.lineTotal ?? qty * num(line.price ?? line.rate),
                    );
                    const cost = num(
                      line.purchasePrice ??
                        line.purchaseRate ??
                        line.costPrice ??
                        itemRecord?.payload.purchasePrice ??
                        itemRecord?.payload.purchaseRate,
                    );
                    return sum + (line.profit != null ? num(line.profit) : lineTotal - qty * cost);
                  }, 0);
          }
        } else value.purchase += amount * sign;
        grouped.set(key, value);
      });
    return [...grouped.values()]
      .map((row) => {
        const party = records.find(
          (r) =>
            r.resource === "parties" &&
            r.title.toLocaleLowerCase() === row.name.toLocaleLowerCase(),
        );
        return {
          ...row,
          phone:
            row.phone !== "—"
              ? row.phone
              : String(party?.payload.phone || party?.payload.mobile || "—"),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [records, start, end, firmId]);
  const itemPartySummaries = useMemo(() => {
    const grouped = new Map<
      string,
      { name: string; saleQty: number; sale: number; purchaseQty: number; purchase: number }
    >();
    visible
      .filter((row) => ["sale-invoices", "purchase-bills"].includes(row.resource))
      .forEach((row) => {
        const name = String(row.fields["Party Name"] || row.name);
        const key = name.toLocaleLowerCase();
        const value = grouped.get(key) || {
          name,
          saleQty: 0,
          sale: 0,
          purchaseQty: 0,
          purchase: 0,
        };
        if (row.resource === "sale-invoices") {
          value.saleQty += num(row.fields.Quantity);
          value.sale += row.amount;
        } else {
          value.purchaseQty += num(row.fields.Quantity);
          value.purchase += row.amount;
        }
        grouped.set(key, value);
      });
    return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [visible]);
  const allPartyBalances = useMemo(() => {
    const parties = records.filter((record) => record.resource === "parties");
    const partyIds = new Set(parties.map((party) => party.id));
    const partyIdsByName = new Map<string, string[]>();
    for (const party of parties) {
      const key = party.title.trim().toLocaleLowerCase();
      partyIdsByName.set(key, [...(partyIdsByName.get(key) || []), party.id]);
    }

    const transactionsByParty = new Map<string, RecordRow[]>();
    for (const transaction of records) {
      if (
        ![
          "sale-invoices",
          "sale-returns",
          "purchase-bills",
          "purchase-returns",
          "payment-in",
          "payment-out",
        ].includes(transaction.resource)
      )
        continue;
      const payload = transaction.payload || {};
      const matchedIds = new Set<string>();
      const linkedPartyId = String(payload.partyId || "");
      if (partyIds.has(linkedPartyId)) matchedIds.add(linkedPartyId);
      const partyName = String(payload.party || payload.partyName || "")
        .trim()
        .toLocaleLowerCase();
      for (const id of partyIdsByName.get(partyName) || []) matchedIds.add(id);
      for (const id of matchedIds) {
        transactionsByParty.set(id, [...(transactionsByParty.get(id) || []), transaction]);
      }
    }

    return parties
      .map((record) => {
        const payload = record.payload || {};
        const openingBalance = num(payload.openingBalance);
        const balance = (transactionsByParty.get(record.id) || []).reduce(
          (current, transaction) => {
            const transactionPayload = transaction.payload || {};
            const total = num(
              transactionPayload.total ??
                transactionPayload.totalAmount ??
                transactionPayload.amount,
            );
            const paid = num(
              transactionPayload.paid ??
                transactionPayload.paidAmount ??
                transactionPayload.totalPaid,
            );
            const dueValue = transactionPayload.due ?? transactionPayload.balanceDue;
            const due =
              dueValue !== undefined && dueValue !== null && dueValue !== ""
                ? num(dueValue)
                : Math.max(0, total - paid);

            if (transaction.resource === "sale-invoices") return current + due;
            if (transaction.resource === "sale-returns") return current - (due || total);
            if (transaction.resource === "purchase-bills") return current - due;
            if (transaction.resource === "purchase-returns") return current + (due || total);
            if (transaction.resource === "payment-in")
              return current - num(transactionPayload.advanceAmount);
            if (transaction.resource === "payment-out")
              return current + num(transactionPayload.advanceAmount);
            return current;
          },
          openingBalance,
        );

        return {
          id: record.id,
          name: record.title,
          email: String(payload.email || "-"),
          phone: String(payload.phone || payload.mobile || "-"),
          gstin: String(payload.gstin || payload.gstNumber || "-"),
          openingBalance,
          receivable: Math.max(0, balance),
          payable: Math.max(0, -balance),
          balance,
          creditLimit: num(payload.creditLimit),
        };
      })
      .filter((row) =>
        `${row.name} ${row.email} ${row.phone} ${row.gstin}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      );
  }, [records, query]);
  const gstTransactions = useMemo(
    () =>
      records
        .filter((record) =>
          ["sale-invoices", "purchase-bills", "sale-returns", "purchase-returns"].includes(
            record.resource,
          ),
        )
        .filter((record) => {
          const date = String(record.payload.date || record.createdAt || "").slice(0, 10);
          return (
            (!start || !date || date >= start) &&
            (!end || !date || date <= end) &&
            (firmId === "all" || record.firmId === firmId) &&
            (!removeEInvoice ||
              !(record.payload.eInvoice || record.payload.eInvoiceNo || record.payload.irn))
          );
        })
        .map((record) => {
          const p = record.payload;
          const isSale = ["sale-invoices", "sale-returns"].includes(record.resource);
          const sign = ["sale-returns", "purchase-returns"].includes(record.resource) ? -1 : 1;
          const lines = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [];
          const total = num(p.total ?? p.totalAmount ?? p.amount) * sign;
          const taxable =
            num(
              p.taxableValue ??
                p.subTotal ??
                (lines.length
                  ? lines.reduce(
                      (sum, line) =>
                        sum +
                        num(
                          line.taxableValue ??
                            line.subTotal ??
                            num(line.qty ?? line.quantity) * num(line.price ?? line.rate),
                        ),
                      0,
                    )
                  : p.total),
            ) * sign;
          const lineTax = lines.reduce(
            (sum, line) =>
              sum +
              num(
                line.igst ??
                  line.igstAmount ??
                  line.cgst ??
                  line.cgstAmount ??
                  line.sgst ??
                  line.sgstAmount ??
                  line.taxAmount ??
                  line.tax,
              ),
            0,
          );
          const tax = num(p.taxAmount ?? p.totalTax ?? p.tax ?? lineTax) * sign;
          return {
            id: record.id,
            date: String(p.date || record.createdAt || "").slice(0, 10),
            type: isSale ? "Sale" : "Purchase",
            resource: record.resource,
            invoice: String(p.invoiceNo || p.invoiceNumber || p.referenceNo || p.billNo || "—"),
            party: String(p.party || p.partyName || p.name || "—"),
            gstin: String(p.gstin || p.partyGstin || p.gstNumber || "—"),
            total,
            taxable,
            tax,
            igst: num(p.igst ?? p.igstAmount) * sign,
            cgst: num(p.cgst ?? p.cgstAmount) * sign,
            sgst: num(p.sgst ?? p.sgstAmount ?? p.stateTax) * sign,
            cess: num(p.cess ?? p.cessAmount) * sign,
            rate: num(p.gstRate ?? p.taxRate),
            reverse: Boolean(p.reverseCharge),
            supplyType: String(p.supplyType || p.placeOfSupply || "Other"),
            hsn: String(p.hsn || lines[0]?.hsn || lines[0]?.sac || "NA"),
            lines,
          };
        })
        .filter((row) => reportName !== "GSTR 1" || considerNonTax || row.tax > 0),
    [records, start, end, firmId, removeEInvoice, considerNonTax, reportName],
  );
  const gstSummaryRows = useMemo(() => {
    const sections = [
      "B2B (4A,4B,4C,6B,6C)",
      "B2C (L) (5A,5B)",
      "B2C (S) (7)",
      "CDNR (9A)",
      "CDNUR (9B)",
      "Export (6)",
      "Nil rated, exempted and non-GST outward supplies (8)",
      "Advance Received (11A)",
      "Advance Adjusted (11B)",
      "HSN (B2B) (12)",
      "HSN (B2C) (12)",
      "Documents Issued",
    ];
    return sections.map((section, i) => {
      const group =
        i === 0
          ? gstTransactions.filter((r) => r.type === "Sale" && r.gstin !== "—")
          : i === 1 || i === 2
            ? gstTransactions.filter((r) => r.type === "Sale" && r.gstin === "—")
            : i === 3 || i === 4
              ? gstTransactions.filter((r) => r.resource === "sale-returns")
              : i === 9 || i === 10
                ? gstTransactions.filter((r) => r.type === "Sale")
                : [];
      return {
        section,
        count: group.length,
        taxable: group.reduce((s, r) => s + r.taxable, 0),
        igst: group.reduce((s, r) => s + r.igst, 0),
        cgst: group.reduce((s, r) => s + r.cgst, 0),
        sgst: group.reduce((s, r) => s + r.sgst, 0),
        cess: group.reduce((s, r) => s + r.cess, 0),
      };
    });
  }, [gstTransactions]);
  const hsnSummary = useMemo(() => {
    const grouped = new Map<
      string,
      {
        hsn: string;
        type: string;
        qty: number;
        total: number;
        taxable: number;
        igst: number;
        cgst: number;
        sgst: number;
        cess: number;
      }
    >();
    gstTransactions.forEach((invoice) => {
      const lines = invoice.lines.length
        ? invoice.lines
        : [
            {
              hsn: invoice.hsn,
              qty: 0,
              total: invoice.total,
              taxableValue: invoice.taxable,
              igst: invoice.igst,
              cgst: invoice.cgst,
              sgst: invoice.sgst,
              cess: invoice.cess,
            },
          ];
      lines.forEach((line) => {
        const hsn = String(line.hsn || line.sac || invoice.hsn || "NA");
        const key = `${hsn}-${invoice.type}`;
        const row = grouped.get(key) || {
          hsn,
          type: invoice.type,
          qty: 0,
          total: 0,
          taxable: 0,
          igst: 0,
          cgst: 0,
          sgst: 0,
          cess: 0,
        };
        const qty = num(line.qty ?? line.quantity);
        const total =
          num(line.total ?? line.lineTotal ?? qty * num(line.price ?? line.rate)) *
          (invoice.total < 0 ? -1 : 1);
        row.qty += qty * (invoice.total < 0 ? -1 : 1);
        row.total += total;
        row.taxable +=
          num(line.taxableValue ?? line.subTotal ?? total) * (invoice.total < 0 ? -1 : 1);
        row.igst += num(line.igst ?? line.igstAmount) * (invoice.total < 0 ? -1 : 1);
        row.cgst += num(line.cgst ?? line.cgstAmount) * (invoice.total < 0 ? -1 : 1);
        row.sgst += num(line.sgst ?? line.sgstAmount) * (invoice.total < 0 ? -1 : 1);
        row.cess += num(line.cess ?? line.cessAmount) * (invoice.total < 0 ? -1 : 1);
        grouped.set(key, row);
      });
    });
    return [...grouped.values()].filter((r) =>
      `${r.hsn} ${r.type}`.toLowerCase().includes(query.toLowerCase()),
    );
  }, [gstTransactions, query]);
  const runningById = useMemo(() => {
    let running = 0;
    return new Map(
      visible.map((row) => {
        running += num(row.fields["Cash In"]) - num(row.fields["Cash Out"]);
        return [row.id, running] as const;
      }),
    );
  }, [visible]);
  const total = visible.reduce((sum, row) => sum + row.amount, 0);
  const paid = visible.reduce((sum, row) => sum + row.paid, 0);
  const moneyIn = visible.reduce((sum, row) => sum + num(row.fields["Money In"]), 0);
  const moneyOut = visible.reduce((sum, row) => sum + num(row.fields["Money Out"]), 0);
  const runningBalance = visible.reduce(
    (sum, row) => sum + num(row.fields["Cash In"]) - num(row.fields["Cash Out"]),
    0,
  );
  const profitLossNodes = useMemo(() => {
    const sumRows = (predicate: (row: ReportLine) => boolean) =>
      visible.filter(predicate).reduce((sum, row) => sum + row.amount, 0);
    const sale = sumRows((row) => row.resource === "sale-invoices");
    const creditNote = sumRows((row) => row.resource === "sale-returns");
    const purchase = sumRows((row) => row.resource === "purchase-bills");
    const debitNote = sumRows((row) => row.resource === "purchase-returns");
    const expenses = visible.filter((row) => row.resource === "expenses");
    const loanRows = visible.filter((row) => row.resource === "loan-transactions");
    const loanAmount = (pattern: RegExp) =>
      loanRows.filter((row) => pattern.test(row.type)).reduce((sum, row) => sum + row.amount, 0);
    const processingFee = loanAmount(/processing fee/i);
    const interest = loanAmount(/interest|emi paid/i);
    const loanCharges = loanAmount(/charges on loan|loan charge/i);
    const indirectExpenseNames = new Set([
      "other expense",
      "expenses on purchase of assets",
      "depreciation on assets",
      "loyalty redeemed",
      "rent",
      "salary",
      "tea",
      "transport",
    ]);
    const directExpenseRows = expenses.filter(
      (row) => !indirectExpenseNames.has(row.name.toLocaleLowerCase()),
    );
    const otherExpenseRows = expenses.filter((row) =>
      indirectExpenseNames.has(row.name.toLocaleLowerCase()),
    );
    const directExpense = directExpenseRows.reduce((sum, row) => sum + row.amount, 0);
    const otherExpense = otherExpenseRows.reduce((sum, row) => sum + row.amount, 0);
    const expenseCategories = new Map<string, number>();
    directExpenseRows.forEach((row) =>
      expenseCategories.set(
        row.name || "Other Direct Expenses",
        (expenseCategories.get(row.name || "Other Direct Expenses") || 0) + row.amount,
      ),
    );
    const otherExpenseCategories = new Map<string, number>();
    otherExpenseRows.forEach((row) =>
      otherExpenseCategories.set(
        row.name || "Other Expense",
        (otherExpenseCategories.get(row.name || "Other Expense") || 0) + row.amount,
      ),
    );
    const stockItems = records.filter((record) => record.resource === "items");
    const openingStock = stockItems.reduce((sum, record) => {
      const payload = record.payload || {};
      return (
        sum +
        num(
          payload.openingStockValue ??
            payload.openingStockAmount ??
            num(payload.openingStock ?? payload.openingQty) *
              num(payload.purchasePrice ?? payload.purchaseRate),
        )
      );
    }, 0);
    const closingStock = stockItems.reduce((sum, record) => {
      const payload = record.payload || {};
      const quantity = num(
        stockByItem[record.id] ?? payload.currentStock ?? payload.stock ?? payload.quantity,
      );
      return (
        sum +
        num(
          payload.currentStockValue ??
            payload.closingStockValue ??
            quantity * num(payload.purchasePrice ?? payload.purchaseRate),
        )
      );
    }, 0);
    const otherIncome = sumRows((row) => /other income/i.test(row.type));
    const taxPayable = visible
      .filter((row) => ["purchase-bills", "expenses"].includes(row.resource))
      .reduce((sum, row) => sum + num(row.fields.Tax), 0);
    const taxReceivable = visible
      .filter((row) => row.resource === "sale-invoices")
      .reduce((sum, row) => sum + num(row.fields.Tax), 0);
    const directChildren: ProfitLossNode[] = [
      {
        id: "payment-in-discount-account",
        label: "Payment-in Discount",
        amount: 0,
        tone: "negative",
      },
      {
        id: "manufacturing-expense",
        label: "Manufacturing Expense",
        amount: -num(expenseCategories.get("Manufacturing Expense")),
        tone: "negative",
      },
      ...[...expenseCategories.entries()]
        .filter(([label]) => label.toLowerCase() !== "manufacturing expense")
        .map(([label, amount]) => ({
          id: `direct-${label}`,
          label,
          amount: -amount,
          tone: "negative" as const,
        })),
    ];
    const indirectChildren: ProfitLossNode[] = [
      { id: "other-expense", label: "Other Expense", amount: -otherExpense, tone: "negative" },
      {
        id: "payment-out-discount-account",
        label: "Payment-out Discount",
        amount: 0,
        tone: "negative",
      },
      ...loanRows
        .filter((row) => /interest|emi paid/i.test(row.type))
        .map((row) => ({
          id: `loan-interest-${row.id}`,
          label: `Interest Payment for ${row.name}`,
          amount: -row.amount,
          tone: "negative" as const,
        })),
      ...loanRows
        .filter((row) => /processing fee/i.test(row.type))
        .map((row) => ({
          id: `loan-processing-${row.id}`,
          label: `Processing Fee for Loans`,
          amount: -row.amount,
          tone: "negative" as const,
        })),
      ...loanRows
        .filter((row) => /charges on loan|loan charge/i.test(row.type))
        .map((row) => ({
          id: `loan-charges-${row.id}`,
          label: "Charges on Loan",
          amount: -row.amount,
          tone: "negative" as const,
        })),
    ];
    const grossProfit =
      sale - creditNote - purchase + debitNote - directExpense - openingStock + closingStock;
    const netProfit =
      grossProfit + otherIncome - otherExpense - interest - processingFee - loanCharges;
    const taxPayableChildren = ["GST Payable (-)", "TCS Payable (-)", "TDS Payable (-)"].map(
      (label) => ({ id: `tax-payable-${label}`, label, amount: 0 }),
    );
    const taxReceivableChildren = [
      "GST Receivable (+)",
      "TCS Receivable (+)",
      "TDS Receivable (+)",
    ].map((label) => ({ id: `tax-receivable-${label}`, label, amount: 0 }));
    const vyapar: ProfitLossNode[] = [
      { id: "sale", label: "Sale (+)", amount: sale },
      { id: "credit-note", label: "Credit Note (-)", amount: -creditNote, tone: "negative" },
      { id: "sale-fa", label: "Sale FA (+)", amount: 0 },
      { id: "purchase", label: "Purchase (-)", amount: -purchase, tone: "negative" },
      { id: "debit-note", label: "Debit Note (+)", amount: debitNote },
      { id: "purchase-fa", label: "Purchase FA (-)", amount: 0, tone: "negative" },
      {
        id: "direct-expenses",
        label: "Direct Expenses (-)",
        amount: -directExpense,
        tone: "negative",
        children: [
          {
            id: "other-direct",
            label: "Other Direct Expenses (-)",
            amount: -directExpense,
            tone: "negative",
          },
        ],
      },
      { id: "payment-discount", label: "Payment-in Discount (-)", amount: 0, tone: "negative" },
      {
        id: "tax-payable",
        label: "Tax Payable (-)",
        amount: -taxPayable,
        children: taxPayableChildren,
      },
      {
        id: "tax-receivable",
        label: "Tax Receivable (+)",
        amount: taxReceivable,
        children: taxReceivableChildren,
      },
      { id: "opening-stock", label: "Opening Stock (-)", amount: -openingStock, tone: "negative" },
      { id: "closing-stock", label: "Closing Stock (+)", amount: closingStock },
      { id: "opening-stock-fa", label: "Opening Stock FA (-)", amount: 0, tone: "negative" },
      { id: "closing-stock-fa", label: "Closing Stock FA (+)", amount: 0 },
      { id: "gross-profit", label: "Gross Profit", amount: grossProfit, strong: true },
      { id: "other-income", label: "Other Income (+)", amount: otherIncome },
      {
        id: "indirect-expenses",
        label: "Indirect Expenses (-)",
        amount: -(interest + processingFee + loanCharges + otherExpense),
        tone: "negative",
        children: indirectChildren,
      },
      { id: "net-profit", label: "Net Profit", amount: netProfit, strong: true },
    ];
    const costOfGoods = -purchase + debitNote - openingStock + closingStock;
    const accounting: ProfitLossNode[] = [
      {
        id: "incomes",
        label: "Incomes",
        amount: sale - creditNote + otherIncome,
        hideAmount: true,
        children: [
          {
            id: "sale-accounts",
            label: "Sale Accounts",
            amount: sale - creditNote,
            children: [
              { id: "sale-revenue", label: "Sale (Revenue) Account", amount: sale },
              { id: "sale-additional-charges", label: "Additional Charges on Sale", amount: 0 },
            ],
          },
          {
            id: "direct-income",
            label: "Other Incomes (Direct)",
            amount: 0,
            children: [
              { id: "payment-out-discount", label: "Payment-out Discount", amount: 0 },
              { id: "other-direct-incomes", label: "Other Direct Incomes", amount: 0 },
            ],
          },
          {
            id: "indirect-income",
            label: "Other Incomes (Indirect)",
            amount: otherIncome,
            children: [
              { id: "profit-sale-assets", label: "Profit on Sale of Assets", amount: 0 },
              { id: "appreciation-assets", label: "Appreciation on Assets", amount: 0 },
            ],
          },
        ],
      },
      {
        id: "expenses",
        label: "Expenses",
        amount: costOfGoods - directExpense - otherExpense - interest - processingFee - loanCharges,
        hideAmount: true,
        children: [
          {
            id: "cogs",
            label: "Cost of Goods Sold",
            amount: costOfGoods,
            tone: "negative",
            showMinus: true,
            children: [
              {
                id: "purchase-accounts",
                label: "Purchase Accounts",
                amount: -purchase + debitNote,
                tone: "negative",
                showMinus: true,
                children: [
                  {
                    id: "purchase-account",
                    label: "Purchase",
                    amount: -purchase,
                    tone: "negative",
                    showMinus: true,
                  },
                  {
                    id: "purchase-additional-charges",
                    label: "Additional Charges on Purchase",
                    amount: 0,
                    tone: "negative",
                  },
                ],
              },
              {
                id: "opening-stock-account",
                label: "Opening Stock",
                amount: -openingStock,
                tone: "negative",
              },
              { id: "closing-stock-account", label: "Closing Stock", amount: closingStock },
            ],
          },
          {
            id: "direct-expense-accounts",
            label: "Direct Expenses",
            amount: -directExpense,
            tone: "negative",
            children: directChildren,
          },
          {
            id: "indirect-expense-accounts",
            label: "Indirect Expenses",
            amount: -(interest + processingFee + loanCharges + otherExpense),
            tone: "negative",
            children: [
              {
                id: "financing",
                label: "Cost of Financing",
                amount: -(interest + processingFee + loanCharges),
                tone: "negative",
                children: [
                  {
                    id: "loan-charges-account",
                    label: "Charges on Loan",
                    amount: -loanCharges,
                    tone: "negative",
                  },
                  {
                    id: "processing-fee-account",
                    label: "Processing Fee for Loans",
                    amount: -processingFee,
                    tone: "negative",
                  },
                  ...loanRows
                    .filter((row) => /interest|emi paid/i.test(row.type))
                    .map((row) => ({
                      id: `interest-account-${row.id}`,
                      label: `Interest Payment for ${row.name}`,
                      amount: -row.amount,
                      tone: "negative" as const,
                    })),
                ],
              },
              {
                id: "other-expense-accounts",
                label: "Other Expenses",
                amount: -otherExpense,
                tone: "negative",
                children: [
                  {
                    id: "asset-purchase-expense",
                    label: "Expenses on Purchase of Assets",
                    amount: -num(otherExpenseCategories.get("Expenses on Purchase of Assets")),
                    tone: "negative",
                  },
                  {
                    id: "depreciation-expense",
                    label: "Depreciation on Assets",
                    amount: -num(otherExpenseCategories.get("Depreciation on Assets")),
                    tone: "negative",
                  },
                  {
                    id: "loyalty-expense",
                    label: "Loyalty Redeemed",
                    amount: -num(otherExpenseCategories.get("Loyalty Redeemed")),
                    tone: "negative",
                  },
                  {
                    id: "rent-expense",
                    label: "Rent",
                    amount: -num(otherExpenseCategories.get("Rent")),
                    tone: "negative",
                  },
                  {
                    id: "salary-expense",
                    label: "Salary",
                    amount: -num(otherExpenseCategories.get("Salary")),
                    tone: "negative",
                  },
                  {
                    id: "tea-expense",
                    label: "Tea",
                    amount: -num(otherExpenseCategories.get("Tea")),
                    tone: "negative",
                  },
                  {
                    id: "transport-expense",
                    label: "Transport",
                    amount: -num(otherExpenseCategories.get("Transport")),
                    tone: "negative",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "net-profit-accounting",
        label: "Net Profit (Incomes - Expenses)",
        amount: netProfit,
        strong: true,
      },
    ];
    return { vyapar, accounting };
  }, [visible, records, stockByItem]);
  const billRows = useMemo(
    () =>
      records
        .filter((record) => record.resource === "sale-invoices")
        .filter((record) => {
          const p = record.payload || {};
          const date = String(p.date || record.createdAt || "").slice(0, 10);
          return (
            (!start || !date || date >= start) &&
            (!end || !date || date <= end) &&
            (firmId === "all" || record.firmId === firmId) &&
            `${p.party || p.partyName || p.name || ""}`
              .toLowerCase()
              .includes(billPartyFilter.toLowerCase())
          );
        })
        .map((record) => {
          const p = record.payload || {};
          const items = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [];
          const saleAmount = num(p.total ?? p.totalAmount ?? p.amount);
          const totalCost = items.reduce((sum, line) => {
            const itemName = String(line.name || line.itemName || "").toLowerCase();
            const catalog = records.find(
              (item) =>
                item.resource === "items" &&
                (item.title.toLowerCase() === itemName ||
                  String(item.payload.name || "").toLowerCase() === itemName),
            );
            const cost = num(
              line.purchasePrice ??
                line.purchaseRate ??
                line.costPrice ??
                catalog?.payload.purchasePrice ??
                catalog?.payload.purchaseRate,
            );
            return (
              sum + num(line.totalCost ?? line.costAmount ?? num(line.qty ?? line.quantity) * cost)
            );
          }, 0);
          const taxPayable = num(p.taxAmount ?? p.tax ?? p.totalTax);
          const tdsReceivable = num(p.tdsReceivable ?? p.tdsAmount ?? p.tds);
          const explicitProfit = p.profit ?? p.profitAmount;
          const computedProfit = saleAmount - totalCost - taxPayable + tdsReceivable;
          const profit = explicitProfit != null ? num(explicitProfit) : computedProfit;
          return {
            id: record.id,
            date: String(p.date || record.createdAt || "").slice(0, 10),
            invoice: String(p.invoiceNo || p.invoiceNumber || p.referenceNo || p.number || "—"),
            party: String(p.party || p.partyName || p.name || "—"),
            amount: saleAmount,
            profit,
            totalCost,
            taxPayable,
            tdsReceivable,
            additionalCharges: num(p.additionalCharges ?? p.extraCharges ?? p.shippingCharge),
            items,
            note: String(p.notes || p.description || ""),
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
    [records, start, end, firmId, billPartyFilter],
  );
  const balanceSheet = useMemo(() => {
    const resourceRows = (resource: string) =>
      records.filter((record) => record.resource === resource);
    const bankAccounts = resourceRows("bank-accounts");
    const bankOpening = bankAccounts.reduce((sum, r) => sum + num(r.payload.openingBalance), 0);
    const bankMoves = resourceRows("bank-transactions").reduce((sum, r) => {
      const p = r.payload;
      return (
        sum + num(p.deposit ?? p.inflow ?? p.credit) - num(p.withdrawal ?? p.outflow ?? p.debit)
      );
    }, 0);
    const bank = bankOpening + bankMoves;
    const bankRows = bankAccounts.map((account) => {
      const moves = resourceRows("bank-transactions")
        .filter((r) => String(r.payload.bankAccountId || "") === account.id)
        .reduce(
          (sum, r) =>
            sum +
            num(r.payload.deposit ?? r.payload.inflow ?? r.payload.credit) -
            num(r.payload.withdrawal ?? r.payload.outflow ?? r.payload.debit),
          0,
        );
      return {
        id: `bank-${account.id}`,
        label:
          account.title ||
          String(account.payload.accountName || account.payload.bankName || "Bank Account"),
        amount: num(account.payload.openingBalance) + moves,
      };
    });
    const cashAccounts = resourceRows("cash-in-hand");
    const cashbookRows = resourceRows("cashbook");
    const cashbookTotal = cashbookRows.reduce((sum, r) => {
      const p = r.payload;
      const type = String(p.type || p.transactionType || "").toLowerCase();
      const amount = num(p.amount ?? p.total);
      return sum + (/withdraw|payment out|expense/.test(type) ? -amount : amount);
    }, 0);
    const cash =
      cashAccounts.reduce(
        (sum, r) =>
          sum +
          num(
            r.payload.currentBalance ??
              r.payload.balance ??
              r.payload.openingBalance ??
              r.payload.amount,
          ),
        0,
      ) + cashbookTotal;
    const cashChildren: ProfitLossNode[] = cashAccounts.map((account) => ({
      id: `cash-${account.id}`,
      label: account.title || String(account.payload.name || "Cash Account"),
      amount: num(
        account.payload.currentBalance ??
          account.payload.balance ??
          account.payload.openingBalance ??
          account.payload.amount,
      ),
    }));
    if (cashbookTotal || !cashChildren.length)
      cashChildren.push({ id: "cashbook-balance", label: "Cash-in-Hand", amount: cashbookTotal });
    const loanAccounts = resourceRows("loan-accounts");
    const loanChildren: ProfitLossNode[] = [
      { id: "loan-default", label: "Loan Accounts [Default]", amount: 0 },
      ...loanAccounts.map((loan) => ({
        id: `loan-${loan.id}`,
        label:
          loan.title || String(loan.payload.accountName || loan.payload.name || "Loan Account"),
        amount: num(
          loan.payload.currentBalance ??
            loan.payload.balanceAmount ??
            loan.payload.balance ??
            loan.payload.openingBalance,
        ),
      })),
    ];
    const loanLiability = loanChildren.reduce((sum, row) => sum + row.amount, 0);
    const debtor = resourceRows("sale-invoices").reduce(
      (sum, r) =>
        sum +
        num(
          r.payload.due ??
            r.payload.balance ??
            Math.max(0, num(r.payload.total) - num(r.payload.paid ?? r.payload.paidAmount)),
        ),
      0,
    );
    const creditor = resourceRows("purchase-bills").reduce(
      (sum, r) =>
        sum +
        num(
          r.payload.due ??
            r.payload.balance ??
            Math.max(0, num(r.payload.total) - num(r.payload.paid ?? r.payload.paidAmount)),
        ),
      0,
    );
    const itemRows = resourceRows("items");
    const stock = itemRows.reduce((sum, r) => {
      const p = r.payload;
      const qty = num(stockByItem[r.id] ?? p.currentStock ?? p.stock ?? p.quantity);
      return (
        sum +
        num(
          p.currentStockValue ??
            p.closingStockValue ??
            qty * num(p.purchasePrice ?? p.purchaseRate),
        )
      );
    }, 0);
    const openingStock = itemRows.reduce(
      (sum, r) =>
        sum +
        num(r.payload.openingStock ?? r.payload.openingQuantity) *
          num(r.payload.purchasePrice ?? r.payload.purchaseRate),
      0,
    );
    const issuedCheques = resourceRows("cheques").filter(
      (r) =>
        String(r.payload.chequeType || "").toLowerCase() !== "received" &&
        /pending|unwithdrawn|uncleared/i.test(String(r.payload.status || "Pending")),
    );
    const unwithdrawnChequeTotal = issuedCheques.reduce((sum, r) => sum + num(r.payload.amount), 0);
    const netIncome = profitLossNodes.vyapar.find((node) => node.id === "net-profit")?.amount || 0;
    const assetRows: ProfitLossNode[] = [
      { id: "fixed-assets", label: "Fixed Assets", amount: 0 },
      { id: "non-current-assets", label: "Non Current Assets", amount: 0 },
      {
        id: "current-assets",
        label: "Current Assets",
        amount: debtor + bank + cash + stock,
        children: [
          { id: "sundry-debtors", label: "Sundry Debtors", amount: debtor },
          { id: "input-tax", label: "Input Duties & Taxes", amount: 0 },
          { id: "bank-accounts", label: "Bank Accounts", amount: bank, children: bankRows },
          { id: "cash-accounts", label: "Cash Accounts", amount: cash, children: cashChildren },
          {
            id: "other-current-assets",
            label: "Other Current Assets",
            amount: stock,
            children: [{ id: "stock-in-hand", label: "Stock-in-hand", amount: stock }],
          },
        ],
      },
      { id: "other-assets", label: "Other Assets", amount: 0 },
    ];
    const equityLiabilityBase = netIncome + loanLiability + creditor + unwithdrawnChequeTotal;
    const assetsTotal = assetRows.reduce((sum, node) => sum + node.amount, 0);
    const difference = assetsTotal - equityLiabilityBase;
    const liabilityRows: ProfitLossNode[] = [
      {
        id: "capital",
        label: "Capital Account",
        amount: netIncome,
        children: [
          {
            id: "owners-equity",
            label: "Owner's Equity",
            amount: 0,
            children: [
              { id: "owners-equity-default", label: "Owner's Equity [Default]", amount: 0 },
            ],
          },
          {
            id: "reserves",
            label: "Reserves & Surplus",
            amount: netIncome,
            children: [
              { id: "default-reserve", label: "Reserves & Surplus [Default]", amount: 0 },
              { id: "net-income", label: "Net Income (Profit)", amount: netIncome },
              { id: "revaluation", label: "Revaluation Reserve", amount: 0 },
              { id: "retained-earnings", label: "Retained Earnings", amount: 0 },
            ],
          },
        ],
      },
      {
        id: "long-term-liabilities",
        label: "Long-term Liabilities",
        amount: loanLiability,
        children: loanChildren,
      },
      {
        id: "current-liabilities",
        label: "Current Liabilities",
        amount: creditor + unwithdrawnChequeTotal,
        children: [
          { id: "sundry-creditors", label: "Sundry Creditors", amount: creditor },
          { id: "outward-tax", label: "Outward Duties & Taxes", amount: 0 },
          {
            id: "other-current-liabilities",
            label: "Other Current Liabilities",
            amount: unwithdrawnChequeTotal,
            children: [
              {
                id: "unwithdrawn-cheques",
                label: "Unwithdrawn Cheques",
                amount: unwithdrawnChequeTotal,
              },
            ],
          },
        ],
      },
      { id: "other-liabilities", label: "Other Liabilities", amount: 0 },
      {
        id: "opening-difference",
        label: "Difference in Opening Balance",
        amount: difference,
        strong: true,
        children: [
          { id: "opening-bank-balance", label: "Opening Bank Balance", amount: bankOpening },
          { id: "opening-stock-balance", label: "Opening Stock Balance", amount: openingStock },
        ],
      },
    ];
    const liabilitiesTotal = liabilityRows.reduce((sum, node) => sum + node.amount, 0);
    return { assets: assetRows, liabilities: liabilityRows, assetsTotal, liabilitiesTotal };
  }, [records, stockByItem, profitLossNodes]);
  const trialBalanceNodes = useMemo(() => {
    const get = (resource: string) => records.filter((record) => record.resource === resource);
    const getInPeriod = (resource: string) =>
      get(resource).filter((record) => {
        const d = String(record.payload.date || record.createdAt || "").slice(0, 10);
        return (
          (!start || !d || d >= start) &&
          (!end || !d || d <= end) &&
          (firmId === "all" || record.firmId === firmId)
        );
      });
    const amount = (r: RecordRow) =>
      num(r.payload.total ?? r.payload.totalAmount ?? r.payload.amount ?? r.payload.value);
    const sum = (resource: string, selector: (r: RecordRow) => number = amount) =>
      getInPeriod(resource).reduce((s, r) => s + selector(r), 0);
    const entry = (
      id: string,
      label: string,
      opening: number,
      debit: number,
      credit: number,
    ): TrialBalanceNode => ({
      id,
      label,
      opening,
      debit,
      credit,
      closing: opening + debit - credit,
    });
    const current = (
      id: string,
      label: string,
      closing: number,
      debit = 0,
      credit = 0,
    ): TrialBalanceNode => entry(id, label, closing - debit + credit, debit, credit);
    const group = (id: string, label: string, children: TrialBalanceNode[]): TrialBalanceNode => ({
      id,
      label,
      opening: children.reduce((s, n) => s + n.opening, 0),
      debit: children.reduce((s, n) => s + n.debit, 0),
      credit: children.reduce((s, n) => s + n.credit, 0),
      closing: children.reduce((s, n) => s + n.closing, 0),
      children,
    });
    const saleBills = sum("sale-invoices");
    const saleReturns = sum("sale-returns");
    const purchaseBills = sum("purchase-bills");
    const purchaseReturns = sum("purchase-returns");
    const debtors = get("sale-invoices").reduce(
      (s, r) =>
        s +
        num(
          r.payload.due ??
            r.payload.balance ??
            Math.max(0, amount(r) - num(r.payload.paid ?? r.payload.paidAmount)),
        ),
      0,
    );
    const creditors = get("purchase-bills").reduce(
      (s, r) =>
        s +
        num(
          r.payload.due ??
            r.payload.balance ??
            Math.max(0, amount(r) - num(r.payload.paid ?? r.payload.paidAmount)),
        ),
      0,
    );
    const bankAccounts = get("bank-accounts");
    const openingBankTransactions = getInPeriod("bank-transactions").filter((r) =>
      /opening/i.test(String(r.payload.transactionType || r.payload.type || r.title)),
    );
    const openingBankBalance =
      openingBankTransactions.reduce(
        (s, r) =>
          s + num(r.payload.deposit ?? r.payload.inflow ?? r.payload.credit ?? r.payload.amount),
        0,
      ) || bankAccounts.reduce((s, r) => s + num(r.payload.openingBalance), 0);
    const bankChildren = bankAccounts.map((account) => {
      const moves = getInPeriod("bank-transactions").filter(
        (r) => String(r.payload.bankAccountId || "") === account.id,
      );
      const debit = moves.reduce(
        (s, r) => s + num(r.payload.deposit ?? r.payload.inflow ?? r.payload.credit),
        0,
      );
      const credit = moves.reduce(
        (s, r) => s + num(r.payload.withdrawal ?? r.payload.outflow ?? r.payload.debit),
        0,
      );
      const opening = num(account.payload.openingBalance);
      return entry(
        `tb-bank-${account.id}`,
        account.title ||
          String(account.payload.accountName || account.payload.bankName || "Bank Account"),
        opening,
        debit,
        credit,
      );
    });
    if (!bankChildren.length) {
      const opening = get("bank-transactions").reduce(
        (s, r) =>
          s +
          (/opening/i.test(String(r.payload.transactionType || r.payload.type || r.title))
            ? num(r.payload.amount ?? r.payload.deposit)
            : 0),
        0,
      );
      const debit = sum("bank-transactions", (r) =>
        num(r.payload.deposit ?? r.payload.inflow ?? r.payload.credit),
      );
      const credit = sum("bank-transactions", (r) =>
        num(r.payload.withdrawal ?? r.payload.outflow ?? r.payload.debit),
      );
      bankChildren.push(
        entry("tb-bank-default", "Bank Accounts [Default]", opening, debit, credit),
      );
    }
    const cashRecords = getInPeriod("cashbook");
    const cashAmount = (r: RecordRow) => num(r.payload.amount ?? r.payload.total);
    const cashDebit = cashRecords.reduce(
      (s, r) =>
        s +
        (/deposit|received|cash in|opening/i.test(
          String(r.payload.type || r.payload.transactionType || ""),
        )
          ? cashAmount(r)
          : 0),
      0,
    );
    const cashCredit = cashRecords.reduce(
      (s, r) =>
        s +
        (/withdraw|payment out|expense/i.test(
          String(r.payload.type || r.payload.transactionType || ""),
        )
          ? cashAmount(r)
          : 0),
      0,
    );
    const cashAccounts = get("cash-in-hand");
    const cashChildren: TrialBalanceNode[] = cashAccounts.length
      ? cashAccounts.map((account, index) => {
          const linked = cashRecords.filter(
            (r) =>
              String(r.payload.cashAccountId || "") === account.id ||
              (index === 0 && !r.payload.cashAccountId),
          );
          const debit = linked.reduce(
            (s, r) =>
              s +
              (/deposit|received|cash in|opening/i.test(
                String(r.payload.type || r.payload.transactionType || ""),
              )
                ? cashAmount(r)
                : 0),
            0,
          );
          const credit = linked.reduce(
            (s, r) =>
              s +
              (/withdraw|payment out|expense/i.test(
                String(r.payload.type || r.payload.transactionType || ""),
              )
                ? cashAmount(r)
                : 0),
            0,
          );
          const opening = num(account.payload.openingBalance);
          return entry(
            `tb-cash-${account.id}`,
            account.title || String(account.payload.name || "Cash Account"),
            opening,
            debit,
            credit,
          );
        })
      : [entry("tb-cash-default", "Cash Accounts [Default]", 0, cashDebit, cashCredit)];
    const openingStock = get("items").reduce(
      (s, r) =>
        s +
        num(r.payload.openingStock ?? r.payload.openingQuantity) *
          num(r.payload.purchasePrice ?? r.payload.purchaseRate),
      0,
    );
    const issued = get("cheques").filter(
      (r) =>
        String(r.payload.chequeType || "").toLowerCase() !== "received" &&
        /pending|unwithdrawn|uncleared/i.test(String(r.payload.status || "Pending")),
    );
    const unwithdrawn = issued.reduce((s, r) => s + num(r.payload.amount), 0);
    const receivedCheques = get("cheques").filter(
      (r) =>
        String(r.payload.chequeType || "").toLowerCase() === "received" &&
        /pending|undeposited|uncleared/i.test(String(r.payload.status || "Pending")),
    );
    const undeposited = receivedCheques.reduce((s, r) => s + num(r.payload.amount), 0);
    const purchaseAdvances = getInPeriod("purchase-orders").reduce(
      (s, r) => s + num(r.payload.advance ?? r.payload.advanceAmount ?? r.payload.paid),
      0,
    );
    const partyLabel = (r: RecordRow) =>
      String(
        r.payload.party || r.payload.partyName || r.payload.name || r.title || "Unknown Party",
      );
    const partyLedger = (
      resource: string,
      paymentResource: string,
      direction: "debit" | "credit",
    ) => {
      const balances = new Map<string, number>();
      const debit = new Map<string, number>();
      const credit = new Map<string, number>();
      get(resource).forEach((r) => {
        const name = partyLabel(r);
        const bill = amount(r);
        const paid = num(r.payload.paid ?? r.payload.paidAmount);
        balances.set(
          name,
          (balances.get(name) || 0) +
            num(r.payload.due ?? r.payload.balance ?? Math.max(0, bill - paid)),
        );
      });
      getInPeriod(resource).forEach((r) => {
        const name = partyLabel(r);
        const value = amount(r);
        if (direction === "debit") debit.set(name, (debit.get(name) || 0) + value);
        else credit.set(name, (credit.get(name) || 0) + value);
      });
      getInPeriod(paymentResource).forEach((r) => {
        const name = partyLabel(r);
        const value = num(r.payload.amount ?? r.payload.paid ?? r.payload.total);
        if (direction === "debit") credit.set(name, (credit.get(name) || 0) + value);
        else debit.set(name, (debit.get(name) || 0) + value);
      });
      const names = new Set([
        ...balances.keys(),
        ...debit.keys(),
        ...credit.keys(),
        ...get("parties")
          .filter((r) => num(r.payload.openingBalance) !== 0)
          .map(partyLabel),
      ]);
      return [...names].map((name) =>
        current(
          `tb-${resource}-${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`,
          name,
          (direction === "debit" ? 1 : -1) * (balances.get(name) || 0),
          debit.get(name) || 0,
          credit.get(name) || 0,
        ),
      );
    };
    const debtorAccounts = partyLedger("sale-invoices", "payment-in", "debit");
    const creditorAccounts = partyLedger("purchase-bills", "payment-out", "credit");
    const loans = get("loan-accounts").map((r) => {
      const movements = getInPeriod("loan-transactions").filter(
        (t) => String(t.payload.loanAccountId || "") === r.id,
      );
      const debit = movements.reduce(
        (s, t) =>
          s +
          num(
            t.payload.principalPaid ??
              t.payload.principal ??
              (/emi|repay/i.test(String(t.payload.transactionType || t.payload.type || t.title))
                ? t.payload.amount
                : 0),
          ),
        0,
      );
      const credit = movements.reduce(
        (s, t) =>
          s +
          (/opening loan|additional loan|loan received/i.test(
            String(t.payload.transactionType || t.payload.type || t.title),
          )
            ? num(t.payload.amount ?? t.payload.principal)
            : 0),
        0,
      );
      const closing = -Math.abs(
        num(
          r.payload.currentBalance ??
            r.payload.balanceAmount ??
            r.payload.balance ??
            r.payload.openingBalance,
        ),
      );
      return entry(
        `tb-loan-${r.id}`,
        r.title || String(r.payload.accountName || r.payload.name || "Loan Account"),
        closing - debit + credit,
        debit,
        credit,
      );
    });
    const loanOpening = get("loan-accounts").reduce((s, r) => s + num(r.payload.openingBalance), 0);
    const loanDebit = sum("loan-transactions", (r) =>
      num(
        r.payload.principalPaid ??
          r.payload.principal ??
          (String(r.payload.transactionType || r.payload.type || r.title)
            .toLowerCase()
            .includes("emi")
            ? r.payload.amount
            : 0),
      ),
    );
    const loanCredit = sum("loan-transactions", (r) =>
      /opening loan|additional loan|loan received/i.test(
        String(r.payload.transactionType || r.payload.type || r.title),
      )
        ? num(r.payload.amount ?? r.payload.principal)
        : 0,
    );
    const currentAssets = group("tb-current-assets", "Current Assets", [
      group(
        "tb-debtors",
        "Sundry Debtors",
        debtorAccounts.length
          ? debtorAccounts
          : [
              current(
                "tb-debtor-default",
                "Sundry Debtors [Default]",
                debtors,
                sum("sale-invoices"),
                sum("payment-in"),
              ),
            ],
      ),
      group("tb-input-tax", "Input Duties & Taxes", [
        group("tb-input-gst", "Input GST", [
          current("tb-tcs-receivable", "TCS Receivable", 0),
          current("tb-tds-receivable", "TDS Receivable", 0),
          current("tb-cess-receivable", "Cess Receivable", 0),
          current("tb-other-input-tax", "Other Input Tax", 0),
        ]),
      ]),
      group("tb-bank-accounts", "Bank Accounts", bankChildren),
      group("tb-cash-accounts", "Cash Accounts", cashChildren),
      group("tb-other-current-assets", "Other Current Assets", [
        current(
          "tb-purchase-order-advances",
          "Advances Paid for Purchase Orders",
          purchaseAdvances,
          purchaseAdvances,
        ),
        current("tb-undeposited-cheques", "Undeposited Cheques", undeposited, undeposited),
      ]),
      current("tb-opening-stock", "Opening Stock", openingStock),
    ]);
    const assets = group("tb-assets", "Assets", [
      current("tb-fixed-assets", "Fixed Assets", 0),
      current("tb-non-current-assets", "Non Current Assets", 0),
      currentAssets,
      current("tb-other-assets", "Other Assets", 0),
    ]);
    const liabilities = group("tb-equities-liabilities", "Equities & Liabilities", [
      group("tb-capital", "Capital Account", [
        group("tb-owners-equity", "Owner's Equity", [
          current("tb-owner-equity-default", "Owner's Equity [Default]", 0),
        ]),
        group("tb-adjustments", "Adjustments", [
          group("tb-cash-adjustment", "Cash Adjustment", [
            current("tb-add-cash", "Add Cash", 0),
            current("tb-reduce-cash", "Reduce Cash", 0),
          ]),
          group("tb-bank-adjustment", "Bank Adjustment", [
            current("tb-increase-bank", "Increase Bank Balance", 0),
            current("tb-decrease-bank", "Decrease Bank Balance", 0),
          ]),
        ]),
        group("tb-reserves", "Reserves & Surplus", [
          current("tb-reserves-default", "Reserves & Surplus [Default]", 0),
          current("tb-net-income", "Net Income (Profit)", 0),
          current("tb-revaluation", "Revaluation Reserve", 0),
          current("tb-retained-earnings", "Retained Earnings", 0),
        ]),
      ]),
      group("tb-long-term-liabilities", "Long-term Liabilities", [
        group("tb-loan-accounts", "Loan Accounts", [
          loans.length
            ? current("tb-loan-default", "Loan Accounts [Default]", 0)
            : entry(
                "tb-loan-default",
                "Loan Accounts [Default]",
                -loanOpening,
                loanDebit,
                loanCredit,
              ),
          ...loans,
        ]),
      ]),
      group("tb-current-liabilities", "Current Liabilities", [
        ...(creditorAccounts.length
          ? [group("tb-sundry-creditors", "Sundry Creditors", creditorAccounts)]
          : [
              current(
                "tb-sundry-creditors",
                "Sundry Creditors",
                -creditors,
                sum("payment-out"),
                sum("purchase-bills"),
              ),
            ]),
        group("tb-outward-tax", "Outward Duties & Taxes", [
          group("tb-output-gst", "Output GST", [
            current("tb-output-default", "Output GST [Default]", 0),
            current("tb-output-cgst", "Output CGST", 0),
            current("tb-output-sgst", "Output SGST", 0),
            current("tb-output-igst", "Output IGST", 0),
          ]),
          current("tb-tcs-payable", "TCS Payable", 0),
          current("tb-tds-payable", "TDS Payable", 0),
          current("tb-cess-payable", "Cess Payable", 0),
          current("tb-other-output-tax", "Other Output Tax", 0),
        ]),
        group("tb-other-current-liabilities", "Other Current Liabilities", [
          current("tb-advance-orders", "Advances Received for Sale Order", 0),
          current("tb-unwithdrawn-cheques", "Unwithdrawn Cheques", -unwithdrawn, 0, unwithdrawn),
        ]),
      ]),
      current("tb-other-liabilities", "Other Liabilities", 0),
    ]);
    const incomes = group("tb-incomes", "Incomes", [
      group("tb-sale-accounts", "Sale Accounts", [
        current(
          "tb-sale-revenue",
          "Sale (Revenue) Account",
          -(saleBills - saleReturns),
          saleReturns,
          saleBills,
        ),
        current("tb-sale-additional-charges", "Additional Charges on Sale", 0),
      ]),
      group("tb-other-income-direct", "Other Incomes (Direct)", [
        current("tb-payment-out-discount", "Payment-out Discount", 0),
        current("tb-direct-income", "Other Direct Incomes", 0),
      ]),
      group("tb-other-income-indirect", "Other Incomes (Indirect)", [
        current("tb-asset-sale-profit", "Profit on Sale of Assets", 0),
        current("tb-asset-appreciation", "Appreciation on Assets", 0),
      ]),
    ]);
    const expenseRecords = getInPeriod("expenses");
    const expenseByCategory = (direct: boolean) => {
      const categories = new Map<string, number>();
      expenseRecords
        .filter(
          (r) =>
            /direct/i.test(String(r.payload.categoryType || r.payload.expenseType || "")) ===
            direct,
        )
        .forEach((r) => {
          const category = String(
            r.payload.category || r.payload.expenseCategory || "Other Expense",
          );
          categories.set(category, (categories.get(category) || 0) + amount(r));
        });
      return [...categories].map(([label, value]) =>
        current(
          `tb-expense-${direct ? "direct" : "indirect"}-${label.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`,
          label,
          value,
          value,
        ),
      );
    };
    const directExpenseRows = [
      current("tb-payment-in-discount", "Payment-in Discount", 0),
      current("tb-manufacturing-expense", "Manufacturing Expense", 0),
      ...expenseByCategory(true),
    ];
    const indirectExpenseRows = [
      "Depreciation on Assets",
      "Expenses on Purchase of Assets",
      "Charges on Loan",
      "Processing Fee for Loans",
      "Loyalty Redeemed",
      "Rent",
      "Salary",
      "Tea",
      "Transport",
      "Interest Payment",
    ].map((label) =>
      current(`tb-indirect-${label.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`, label, 0),
    );
    expenseByCategory(false).forEach((expense) => {
      const index = indirectExpenseRows.findIndex(
        (row) => row.label.toLowerCase() === expense.label.toLowerCase(),
      );
      if (index >= 0) indirectExpenseRows[index] = expense;
      else indirectExpenseRows.push(expense);
    });
    const processingFee = sum("loan-transactions", (r) =>
      /processing fee/i.test(String(r.payload.transactionType || r.payload.type || r.title))
        ? num(r.payload.amount ?? r.payload.fees)
        : 0,
    );
    const interest = sum("loan-transactions", (r) =>
      /interest/i.test(String(r.payload.transactionType || r.payload.type || r.title))
        ? num(r.payload.interest ?? r.payload.amount)
        : 0,
    );
    indirectExpenseRows.forEach((row, index) => {
      if (/processing fee/i.test(row.label))
        indirectExpenseRows[index] = current(row.id, row.label, processingFee, processingFee);
      else if (/^interest payment$/i.test(row.label))
        indirectExpenseRows[index] = current(row.id, row.label, interest, interest);
    });
    const expenses = group("tb-expenses", "Expenses", [
      group("tb-purchase-accounts", "Purchase Accounts", [
        current(
          "tb-purchase",
          "Purchase",
          purchaseBills - purchaseReturns,
          purchaseBills,
          purchaseReturns,
        ),
        current("tb-purchase-additional-charges", "Additional Charges on Purchase", 0),
      ]),
      group("tb-direct-expenses", "Direct Expenses", directExpenseRows),
      group("tb-indirect-expenses", "Indirect Expenses", indirectExpenseRows),
    ]);
    const difference = -(assets.closing + liabilities.closing + incomes.closing + expenses.closing);
    const openingResidual = difference + openingStock + openingBankBalance;
    const openingDifference = group("tb-opening-difference", "Difference in Opening Balance", [
      current("tb-opening-debtor", "Sundry Debtor Opening Balance", 0),
      current("tb-opening-creditor", "Sundry Creditor Opening Balance", 0),
      current("tb-opening-fixed-assets", "Fixed Asset Opening Balance", 0),
      current("tb-opening-cash", "Opening Cash Balance", 0),
      entry("tb-opening-bank", "Opening Bank Balance", 0, 0, openingBankBalance),
      entry("tb-opening-stock", "Opening Stock Balance", -openingStock, 0, 0),
      current("tb-opening-cheques", "Open Cheques' Opening Balance", 0),
      current("tb-opening-loan", "Opening Loan Balance", 0),
      current("tb-opening-noncurrent-assets", "Non Current Assets Opening Balance", 0),
      current("tb-opening-input-tax", "Input Duties & Taxes Opening Balance", 0),
      current("tb-opening-other-current-assets", "Other Current Asset Opening Balance", 0),
      current("tb-opening-other-assets", "Other Asset Opening Balance", 0),
      current("tb-opening-long-term-liabilities", "Long-term Liabilities Opening Balance", 0),
      current("tb-opening-outward-tax", "Outward Duties & Taxes Opening Balance", 0),
      current(
        "tb-opening-other-current-liabilities",
        "Other Current Liabilities Opening Balance",
        0,
      ),
      current("tb-opening-other-liabilities", "Other Liabilities Opening Balance", 0),
      current("tb-opening-capital", "Capital Account Opening Balance", openingResidual),
    ]);
    return [assets, liabilities, incomes, expenses, openingDifference];
  }, [records, start, end, firmId, stockByItem]);
  const trialAccountSummary = useMemo(() => {
    if (!selectedTrialAccount) return null;
    type Movement = { date: string; debit: number; credit: number };
    const normalize = (value: unknown) =>
      String(value ?? "")
        .trim()
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, "-");
    const dateOf = (r: RecordRow) => String(r.payload.date || r.createdAt || "").slice(0, 10);
    const amountOf = (r: RecordRow) =>
      num(r.payload.total ?? r.payload.totalAmount ?? r.payload.amount ?? r.payload.value);
    const periodRecords = records.filter((r) => {
      const date = dateOf(r);
      return (
        (!date || ((!start || date >= start) && (!end || date <= end))) &&
        (firmId === "all" || r.firmId === firmId)
      );
    });
    const partyName = (r: RecordRow) =>
      String(r.payload.party || r.payload.partyName || r.payload.name || r.title || "");
    const movement = (r: RecordRow, debit: number, credit: number): Movement | null =>
      dateOf(r) ? { date: dateOf(r), debit, credit } : null;
    let movements: Movement[] = [];
    const id = selectedTrialAccount.id;
    const partyMatch = (r: RecordRow) =>
      normalize(partyName(r)) === normalize(selectedTrialAccount.label);
    if (id.startsWith("tb-sale-invoices-")) {
      movements = periodRecords
        .filter((r) => r.resource === "sale-invoices" && partyMatch(r))
        .map((r) => movement(r, amountOf(r), 0))
        .filter((r): r is Movement => Boolean(r));
      movements.push(
        ...periodRecords
          .filter((r) => r.resource === "payment-in" && partyMatch(r))
          .map((r) => movement(r, 0, amountOf(r)))
          .filter((r): r is Movement => Boolean(r)),
      );
    } else if (id.startsWith("tb-purchase-bills-")) {
      movements = periodRecords
        .filter((r) => r.resource === "purchase-bills" && partyMatch(r))
        .map((r) => movement(r, 0, amountOf(r)))
        .filter((r): r is Movement => Boolean(r));
      movements.push(
        ...periodRecords
          .filter((r) => r.resource === "payment-out" && partyMatch(r))
          .map((r) => movement(r, amountOf(r), 0))
          .filter((r): r is Movement => Boolean(r)),
      );
    } else if (id.startsWith("tb-bank-")) {
      const accountId = id === "tb-bank-default" ? "" : id.slice("tb-bank-".length);
      movements = periodRecords
        .filter(
          (r) =>
            r.resource === "bank-transactions" &&
            (!accountId || String(r.payload.bankAccountId || "") === accountId),
        )
        .map((r) =>
          movement(
            r,
            num(r.payload.deposit ?? r.payload.inflow ?? r.payload.credit),
            num(r.payload.withdrawal ?? r.payload.outflow ?? r.payload.debit),
          ),
        )
        .filter((r): r is Movement => Boolean(r));
    } else if (id.startsWith("tb-cash-")) {
      const accountId = id === "tb-cash-default" ? "" : id.slice("tb-cash-".length);
      const isCashAccount = (r: RecordRow) => {
        const linkedAccount = String(r.payload.cashAccountId || "");
        return accountId
          ? linkedAccount === accountId ||
              (!linkedAccount && normalize(selectedTrialAccount.label) === "cash")
          : !linkedAccount;
      };
      const cashbookMovements = periodRecords
        .filter((r) => r.resource === "cashbook" && isCashAccount(r))
        .map((r) => {
          const type = String(
            r.payload.type || r.payload.transactionType || r.payload.kind || "",
          ).toLowerCase();
          const value = amountOf(r);
          return movement(
            r,
            /deposit|received|cash in|opening|add cash|transfer in|increase|adjust/.test(type)
              ? value
              : 0,
            /withdraw|payment out|expense|cash out|reduce|transfer out|decrease/.test(type)
              ? value
              : 0,
          );
        })
        .filter((r): r is Movement => Boolean(r));
      const cashPayments = (resource: "payment-in" | "payment-out", incoming: boolean) =>
        periodRecords
          .filter(
            (r) =>
              r.resource === resource &&
              String(r.payload.paymentType || "Cash").toLowerCase() === "cash",
          )
          .map((r) => movement(r, incoming ? amountOf(r) : 0, incoming ? 0 : amountOf(r)))
          .filter((r): r is Movement => Boolean(r));
      const cashBills = (resource: "sale-invoices" | "purchase-bills", incoming: boolean) =>
        periodRecords
          .filter(
            (r) =>
              r.resource === resource &&
              String(r.payload.paymentMode || "Cash").toLowerCase() === "cash",
          )
          .map((r) => {
            const paid = num(r.payload.paid ?? r.payload.paidAmount) || amountOf(r);
            return movement(r, incoming ? paid : 0, incoming ? 0 : paid);
          })
          .filter((r): r is Movement => Boolean(r));
      movements = [
        ...cashbookMovements,
        ...cashBills("sale-invoices", true),
        ...cashBills("purchase-bills", false),
        ...cashPayments("payment-in", true),
        ...cashPayments("payment-out", false),
      ];
      movements.push(
        ...periodRecords
          .filter((r) => r.resource === "expenses")
          .map((r) => movement(r, 0, amountOf(r)))
          .filter((r): r is Movement => Boolean(r)),
      );
      movements.push(
        ...periodRecords
          .filter(
            (r) =>
              r.resource === "purchase-returns" &&
              (String(r.payload.paymentStatus || "").toLowerCase() === "refunded" ||
                num(r.payload.paid) > 0),
          )
          .map((r) => movement(r, amountOf(r), 0))
          .filter((r): r is Movement => Boolean(r)),
      );
      movements.push(
        ...periodRecords
          .filter(
            (r) =>
              r.resource === "sale-returns" &&
              (String(r.payload.paymentStatus || "").toLowerCase() === "refunded" ||
                num(r.payload.paid) > 0),
          )
          .map((r) => movement(r, 0, amountOf(r)))
          .filter((r): r is Movement => Boolean(r)),
      );
    } else if (id === "tb-purchase") {
      movements = periodRecords
        .filter((r) => r.resource === "purchase-bills")
        .map((r) => movement(r, amountOf(r), 0))
        .filter((r): r is Movement => Boolean(r));
      movements.push(
        ...periodRecords
          .filter((r) => r.resource === "purchase-returns")
          .map((r) => movement(r, 0, amountOf(r)))
          .filter((r): r is Movement => Boolean(r)),
      );
    } else if (id === "tb-sale-revenue") {
      movements = periodRecords
        .filter((r) => r.resource === "sale-invoices")
        .map((r) => movement(r, 0, amountOf(r)))
        .filter((r): r is Movement => Boolean(r));
      movements.push(
        ...periodRecords
          .filter((r) => r.resource === "sale-returns")
          .map((r) => movement(r, amountOf(r), 0))
          .filter((r): r is Movement => Boolean(r)),
      );
    } else if (id.startsWith("tb-expense-") || id.startsWith("tb-indirect-")) {
      movements = periodRecords
        .filter(
          (r) =>
            r.resource === "expenses" &&
            normalize(r.payload.category || r.payload.expenseCategory || "Other Expense") ===
              normalize(selectedTrialAccount.label),
        )
        .map((r) => movement(r, amountOf(r), 0))
        .filter((r): r is Movement => Boolean(r));
    } else if (id.startsWith("tb-loan-")) {
      const accountId = id.slice("tb-loan-".length);
      movements = periodRecords
        .filter(
          (r) =>
            r.resource === "loan-transactions" &&
            (!r.payload.loanAccountId || String(r.payload.loanAccountId) === accountId),
        )
        .map((r) => {
          const type = String(r.payload.transactionType || r.payload.type || r.title).toLowerCase();
          const value = amountOf(r);
          return movement(
            r,
            /emi|repay|principal paid/.test(type)
              ? num(r.payload.principalPaid ?? r.payload.principal ?? value)
              : 0,
            /opening loan|additional loan|loan received/.test(type) ? value : 0,
          );
        })
        .filter((r): r is Movement => Boolean(r));
    }
    const monthStart = start || dateIso(new Date());
    const monthEnd = end || monthStart;
    const [sy, sm] = monthStart.split("-").map(Number);
    const [ey, em] = monthEnd.split("-").map(Number);
    const months: { key: string; label: string; debit: number; credit: number; closing: number }[] =
      [];
    let balance = selectedTrialAccount.opening;
    for (let year = sy, month = sm; year < ey || (year === ey && month <= em);) {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      const monthRows = movements.filter((m) => m.date.startsWith(key));
      const debit = monthRows.reduce((s, m) => s + m.debit, 0);
      const credit = monthRows.reduce((s, m) => s + m.credit, 0);
      balance += debit - credit;
      const firstDay = `${key}-01`;
      const lastDay = dateIso(new Date(year, month, 0));
      const from = key === monthStart.slice(0, 7) ? monthStart : firstDay;
      const to = key === monthEnd.slice(0, 7) ? monthEnd : lastDay;
      const monthName = new Date(year, month - 1, 1).toLocaleString("en-US", { month: "long" });
      const isFirstMonth = key === monthStart.slice(0, 7);
      const isLastMonth = key === monthEnd.slice(0, 7);
      const dateNote =
        isFirstMonth && isLastMonth
          ? ` (from ${displayDate(from)} to ${displayDate(to)})`
          : isFirstMonth
            ? ` (from ${displayDate(from)})`
            : isLastMonth
              ? ` (to ${displayDate(to)})`
              : "";
      months.push({
        key,
        label: `${monthName} ${year}${dateNote}`,
        debit,
        credit,
        closing: balance,
      });
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return { account: selectedTrialAccount, months };
  }, [selectedTrialAccount, records, start, end, firmId]);
  const tableColumns =
    reportName === "Trial Balance Report" && showWorkingTrialBalance
      ? ["Account", "Opening Balance", "Debit", "Credit", "Closing Balance"]
      : columnsFor(reportName);
  const transactionTypes = [...new Set(rows.map((row) => row.type).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const cellValue = (row: ReportLine, column: string): string | number => {
    const direct: Record<string, string | number> = {
      Date: row.date ? displayDate(row.date) : "—",
      Type: row.type,
      "Transaction Type": row.type,
      "Name / Party": row.name,
      "Party Name": ["expenses", "loan-transactions", "cashbook"].includes(row.resource)
        ? ""
        : row.name,
      "Item Name": row.name,
      "Expense Category": row.name,
      "Ref No.": row.reference,
      Reference: row.reference,
      "Invoice No.": row.reference,
      "Order No.": row.fields["Order No."],
      Amount: row.amount,
      "Total Amount": row.amount,
      Paid: row.paid,
      Balance: row.balance,
      "Balance Due": row.balance,
      Firm: row.firm,
      Details: row.detail,
      Description: row.detail,
      "#": visible.findIndex((item) => item.id === row.id) + 1,
      Name: row.name,
      "Category Name": row.fields["Category Name"],
      Category: row.fields.Category,
      "Cash In": row.fields["Cash In"],
      "Cash Out": row.fields["Cash Out"],
      "Money In": row.fields["Money In"],
      "Money Out": row.fields["Money Out"],
      "Running Cash": runningById.get(row.id) || 0,
      "Received / Paid": row.paid,
      Total: row.amount,
      Account: row.fields.Account,
      Debit: row.fields.Debit,
      Credit: row.fields.Credit,
      "Received/Paid": row.paid,
      "Opening Balance": row.fields["Opening Balance"],
      "Closing Balance": num(row.fields.Debit) - num(row.fields.Credit),
      "Sale Amount":
        row.fields["Sale Amount"] ?? (["Sale", "Sale Return"].includes(row.type) ? row.amount : 0),
      "Purchase Amount":
        row.fields["Purchase Amount"] ??
        (["Purchase", "Purchase Return"].includes(row.type) ? row.amount : 0),
      Particulars: row.detail || row.type,
    };
    return direct[column] ?? row.fields[column] ?? "—";
  };
  const cashFlowDocumentPath = (row: ReportLine) => {
    const record = records.find((item) => item.id === row.id);
    const payload = record?.payload || {};
    const linkedResource = String(payload.sourceResource || "");
    const linkedId = String(payload.sourceTransactionId || "");
    const printableResources = ["sale-invoices", "purchase-bills", "payment-in", "payment-out"];
    const resource = printableResources.includes(linkedResource)
      ? linkedResource
      : printableResources.includes(row.resource)
        ? row.resource
        : "";
    const invoiceId = resource ? (linkedResource === resource && linkedId ? linkedId : row.id) : "";
    return invoiceId ? `/workspace/${resource}/${encodeURIComponent(invoiceId)}/preview` : "";
  };
  const printCashFlowDocument = (row: ReportLine) => {
    const previewPath = cashFlowDocumentPath(row);
    if (!previewPath) {
      window.alert("Is cash flow row ke saath koi invoice ya payment receipt linked nahi hai.");
      return;
    }
    const printFrame = document.createElement("iframe");
    printFrame.title = "Transaction print preview";
    printFrame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:100vw;height:100vh;border:0;pointer-events:none";
    let cleanupTimer = 0;
    const cleanup = () => {
      window.clearTimeout(cleanupTimer);
      printFrame.remove();
    };
    printFrame.onload = () => {
      printFrame.contentWindow?.addEventListener("afterprint", cleanup, { once: true });
    };
    printFrame.src = `${previewPath}?autoPrint=1`;
    document.body.appendChild(printFrame);
    cleanupTimer = window.setTimeout(cleanup, 5 * 60 * 1000);
  };
  const shareCashFlowOnWhatsApp = async (row: ReportLine) => {
    const previewPath = cashFlowDocumentPath(row);
    if (!previewPath) {
      window.alert("Is cash flow row ke saath koi invoice ya payment receipt linked nahi hai.");
      return;
    }
    const filename = `${row.type}-${row.reference || row.name}`.replace(/[^a-z0-9_-]/gi, "-");
    const message = [
      `Cash Flow: ${row.type}`,
      `Name: ${row.name}`,
      `Reference No: ${row.reference}`,
      `Date: ${cellValue(row, "Date")}`,
      `Amount: ${money(row.amount)}`,
      `Cash In: ${money(num(cellValue(row, "Cash In")))}`,
      `Cash Out: ${money(num(cellValue(row, "Cash Out")))}`,
    ].join("\n");
    const canSharePdf =
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [new File([], `${filename}.pdf`, { type: "application/pdf" })] });
    const whatsappWindow = canSharePdf ? null : window.open("about:blank", "_blank");
    const frame = document.createElement("iframe");
    frame.title = "PDF share preview";
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:100vw;height:100vh;border:0;pointer-events:none";
    frame.src = previewPath;
    document.body.appendChild(frame);
    try {
      const article = await new Promise<HTMLElement>((resolve, reject) => {
        let interval: number | undefined;
        const timeout = window.setTimeout(() => {
          if (interval !== undefined) window.clearInterval(interval);
          reject(new Error("Invoice preview took too long to load."));
        }, 30_000);
        interval = window.setInterval(() => {
          const printable = frame.contentDocument?.querySelector<HTMLElement>("article");
          if (printable) {
            window.clearTimeout(timeout);
            window.clearInterval(interval);
            resolve(printable);
          }
        }, 250);
        frame.onerror = () => {
          window.clearTimeout(timeout);
          window.clearInterval(interval);
          reject(new Error("Could not load the invoice preview."));
        };
      });
      const blob = await elementAsPdfBlob(article);
      const file = new File([blob], `${filename}.pdf`, { type: "application/pdf" });
      if (canSharePdf) {
        await navigator.share({
          files: [file],
          title: `${row.type} ${row.reference}`,
          text: message,
        });
      } else {
        const fileUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = fileUrl;
        link.download = `${filename}.pdf`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
        const whatsappMessage = `${message}\nPDF downloaded: ${filename}.pdf\nAttach the PDF in WhatsApp before sending.`;
        if (whatsappWindow) {
          whatsappWindow.location.href = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;
        } else {
          window.alert("PDF downloaded. Attach it in WhatsApp to send.");
        }
      }
    } catch (cause) {
      whatsappWindow?.close();
      if (cause instanceof Error && cause.name === "AbortError") return;
      window.alert(cause instanceof Error ? cause.message : "Could not prepare the PDF to share.");
    } finally {
      frame.remove();
    }
  };
  const isMoneyColumn = (column: string) =>
    [
      "Amount",
      "Total",
      "Total Amount",
      "Paid",
      "Received / Paid",
      "Balance",
      "Balance Due",
      "Opening Balance",
      "Sale Price",
      "Purchase Price",
      "Rate",
      "Taxable Value",
      "Tax",
      "Principal",
      "Interest & Other Charges",
      "Debit / Outflow",
      "Credit / Inflow",
      "Discount",
      "In Stock",
      "Cash In",
      "Cash Out",
      "Money In",
      "Money Out",
      "Running Cash",
      "Debit",
      "Credit",
    ].includes(column);
  function setPeriodRange(value: string) {
    setPeriod(value);
    const now = new Date();
    if (value === "This Month") {
      setStart(dateIso(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEnd(dateIso(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    }
    if (value === "Last Month") {
      setStart(dateIso(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setEnd(dateIso(new Date(now.getFullYear(), now.getMonth(), 0)));
    }
    if (value === "This Year") {
      setStart(dateIso(new Date(now.getFullYear(), 0, 1)));
      setEnd(dateIso(new Date(now.getFullYear(), 11, 31)));
    }
    if (value === "All Time") {
      setStart("");
      setEnd("");
    }
  }

  function exportCsv() {
    downloadExcelWorkbook(`${reportName.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`, {
      headers: tableColumns,
      rows: visible.map((r) => tableColumns.map((column) => cellValue(r, column))),
      sheetName: reportName,
    });
  }

  const displayedProfitLoss =
    profitLossView === "Vyapar" ? profitLossNodes.vyapar : profitLossNodes.accounting;
  const allProfitLossIds = (nodes: ProfitLossNode[]): string[] =>
    nodes.flatMap((node) => [node.id, ...(node.children ? allProfitLossIds(node.children) : [])]);
  const profitLossBranchIds = (nodes: ProfitLossNode[]): string[] =>
    nodes.flatMap((node) =>
      node.children?.length ? [node.id, ...profitLossBranchIds(node.children)] : [],
    );
  const allProfitLossExpanded = profitLossBranchIds(displayedProfitLoss).every((id) =>
    expandedProfitLoss.has(id),
  );
  const setProfitLossMode = (mode: "Vyapar" | "Accounting") => {
    setProfitLossView(mode);
    setExpandedProfitLoss(
      new Set(
        mode === "Vyapar"
          ? ["direct-expenses", "tax-payable", "tax-receivable", "indirect-expenses"]
          : [
              "incomes",
              "sale-accounts",
              "direct-income",
              "indirect-income",
              "expenses",
              "cogs",
              "purchase-accounts",
              "direct-expense-accounts",
              "indirect-expense-accounts",
              "financing",
            ],
      ),
    );
  };
  const exportProfitLoss = () => {
    const rows: (string | number)[][] = [];
    const append = (nodes: ProfitLossNode[], indent = "") =>
      nodes.forEach((node) => {
        rows.push([`${indent}${node.label}`, node.amount]);
        if (node.children) append(node.children, `${indent}  `);
      });
    append(displayedProfitLoss);
    downloadExcelWorkbook("profit-and-loss-report", {
      headers: ["Particulars", "Amount"],
      rows,
      sheetName: "Profit and Loss",
    });
  };
  const renderProfitLossNodes = (nodes: ProfitLossNode[], depth = 0): React.ReactNode =>
    nodes.map((node, index) => {
      const expanded = expandedProfitLoss.has(node.id);
      return (
        <div key={node.id}>
          <div
            className={`flex min-h-[38px] items-center border-b border-[#e2e8f0] bg-white px-4 text-sm ${node.strong ? "bg-[#f8fafc] font-semibold text-[#202b38]" : "text-[#334155]"}`}
          >
            <div
              className="flex min-w-0 flex-1 items-center"
              style={{ paddingLeft: `${depth * 18}px` }}
            >
              {node.children?.length ? (
                <button
                  type="button"
                  aria-label={`${expanded ? "Collapse" : "Expand"} ${node.label}`}
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedProfitLoss((current) => {
                      const next = new Set(current);
                      if (next.has(node.id)) next.delete(node.id);
                      else next.add(node.id);
                      return next;
                    })
                  }
                  className="mr-2 grid h-5 w-4 shrink-0 place-items-center text-[#47698c]"
                >
                  {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
              ) : depth > 0 ? (
                <span className="mr-2 text-[#7a8290]">•</span>
              ) : (
                <span className="mr-2 w-4" />
              )}
              <span className="truncate">{node.label}</span>
            </div>
            <span
              className={`w-[180px] shrink-0 pr-1 text-right ${node.tone === "negative" || (node.tone !== "positive" && node.amount < 0) ? "text-[#991b1b]" : "text-[#166534]"}`}
            >
              {node.hideAmount
                ? ""
                : profitLossView === "Accounting" && node.showMinus && node.amount < 0
                  ? `- ${money(Math.abs(node.amount))}`
                  : money(Math.abs(node.amount))}
            </span>
          </div>
          {node.children?.length && expanded
            ? renderProfitLossNodes(node.children, depth + 1)
            : null}
        </div>
      );
    });

  const toggleBalanceNode = (id: string) =>
    setExpandedBalance((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const renderBalanceNodes = (nodes: ProfitLossNode[], depth = 0): React.ReactNode =>
    nodes.map((node, index) => {
      const expanded = expandedBalance.has(node.id);
      return (
        <div key={node.id}>
          <div
            className={`flex min-h-[42px] items-center border-b border-dashed border-[#d9dee7] px-2 text-[13px] ${index % 2 ? "bg-[#f7f7f7]" : "bg-white"} ${node.strong ? "font-semibold" : ""}`}
          >
            <div
              className="flex min-w-0 flex-1 items-center"
              style={{ paddingLeft: `${depth * 26}px` }}
            >
              {node.children?.length ? (
                <button
                  type="button"
                  aria-label={`${expanded ? "Collapse" : "Expand"} ${node.label}`}
                  aria-expanded={expanded}
                  onClick={() => toggleBalanceNode(node.id)}
                  className="mr-2 grid h-5 w-4 shrink-0 place-items-center text-[#47698c]"
                >
                  {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
              ) : (
                <span className="mr-2 w-4 shrink-0 text-[#788198]">{depth > 0 ? "•" : ""}</span>
              )}
              <span className="truncate">{node.label}</span>
            </div>
            <span className="w-[180px] shrink-0 text-right">
              {Math.round(node.amount).toLocaleString("en-IN")}
            </span>
          </div>
          {node.children?.length && expanded ? renderBalanceNodes(node.children, depth + 1) : null}
        </div>
      );
    });
  const trialLeaves = (nodes: TrialBalanceNode[]): TrialBalanceNode[] =>
    nodes.flatMap((node) => (node.children?.length ? trialLeaves(node.children) : [node]));
  const trialExpanded = (id: string) => expandedTrialBalance.has(id);
  const renderTrialBalanceNodes = (
    nodes: TrialBalanceNode[],
    depth = 0,
    zeroSide: "debit" | "credit" = "debit",
  ): React.ReactNode =>
    nodes.map((node, index) => {
      const expanded = trialExpanded(node.id);
      const hasChildren = Boolean(node.children?.length);
      const isCategory = [
        "tb-assets",
        "tb-equities-liabilities",
        "tb-incomes",
        "tb-expenses",
      ].includes(node.id);
      const hasBalance =
        node.opening !== 0 || node.debit !== 0 || node.credit !== 0 || node.closing !== 0;
      if (
        !hasChildren &&
        !hasBalance &&
        !showZeroBalances &&
        depth > 1 &&
        ![
          "tb-fixed-assets",
          "tb-non-current-assets",
          "tb-input-tax",
          "tb-other-assets",
          "tb-capital",
          "tb-outward-tax",
          "tb-other-liabilities",
          "tb-other-income-direct",
          "tb-other-income-indirect",
        ].includes(node.id)
      )
        return null;
      const side = node.closing > 0 ? "debit" : node.closing < 0 ? "credit" : zeroSide;
      const formatSide = (value: number, defaultSide: "debit" | "credit") =>
        `${Math.round(Math.abs(value)).toLocaleString("en-IN")} ${value > 0 ? "Dr." : value < 0 ? "Cr." : defaultSide === "debit" ? "Dr." : "Cr."}`;
      const values: Array<number | string> = showWorkingTrialBalance
        ? [
            formatSide(node.opening, zeroSide),
            node.debit,
            node.credit,
            formatSide(node.closing, side),
          ]
        : [node.closing > 0 ? node.closing : 0, node.closing < 0 ? Math.abs(node.closing) : 0];
      if (isCategory) {
        const childSide =
          node.id === "tb-equities-liabilities" || node.id === "tb-incomes" ? "credit" : "debit";
        return (
          <Fragment key={node.id}>
            <tr className="h-[40px] bg-white">
              <td
                colSpan={showWorkingTrialBalance ? 5 : 3}
                className="px-3 pt-3 text-[15px] font-semibold text-[#333]"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedTrialBalance((old) => {
                      const next = new Set(old);
                      if (next.has(node.id)) next.delete(node.id);
                      else next.add(node.id);
                      return next;
                    })
                  }
                  className="flex items-center gap-2"
                >
                  {expanded ? (
                    <ChevronDown size={14} className="text-[#47698c]" />
                  ) : (
                    <ChevronRight size={14} className="text-[#47698c]" />
                  )}
                  {node.label}
                </button>
              </td>
            </tr>
            {expanded &&
              node.children &&
              renderTrialBalanceNodes(node.children, depth + 1, childSide)}
          </Fragment>
        );
      }
      return (
        <Fragment key={node.id}>
          <tr
            onClick={() => setSelectedTrialAccount(node)}
            className={`h-[38px] border-b border-dashed border-[#d9dee7] ${index % 2 ? "bg-[#f7f7f7]" : "bg-white"}`}
          >
            <td className="min-w-[360px] px-3">
              <span
                className="flex min-w-0 items-center"
                style={{ paddingLeft: `${Math.max(0, depth - 1) * 28}px` }}
              >
                {hasChildren ? (
                  <button
                    type="button"
                    aria-label={`${expanded ? "Collapse" : "Expand"} ${node.label}`}
                    aria-expanded={expanded}
                    onClick={(event) => {
                      event.stopPropagation();
                      setExpandedTrialBalance((old) => {
                        const next = new Set(old);
                        if (next.has(node.id)) next.delete(node.id);
                        else next.add(node.id);
                        return next;
                      });
                    }}
                    className="mr-2 grid h-5 w-4 shrink-0 place-items-center text-[#47698c]"
                  >
                    {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                ) : (
                  <span className="mr-2 w-4 shrink-0 text-[#788198]">{depth > 1 ? "•" : ""}</span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedTrialAccount(node)}
                  className="cursor-pointer truncate text-left text-[#202b38]"
                >
                  {node.label}
                </button>
              </span>
            </td>
            {values.map((value, i) => (
              <td
                key={i}
                className="w-[105px] border-l border-[#dce2ea] px-3 text-right tabular-nums"
              >
                {typeof value === "number"
                  ? value
                    ? Math.round(value).toLocaleString("en-IN")
                    : "0"
                  : value}
              </td>
            ))}
          </tr>
          {hasChildren &&
            expanded &&
            node.children &&
            renderTrialBalanceNodes(node.children, depth + 1, zeroSide)}
        </Fragment>
      );
    });
  const exportBalanceSheet = () => {
    const rows: (string | number)[][] = [];
    const append = (nodes: ProfitLossNode[], indent = "") =>
      nodes.forEach((node) => {
        rows.push([`${indent}${node.label}`, node.amount]);
        if (node.children) append(node.children, `${indent}  `);
      });
    append(balanceSheet.liabilities);
    rows.push(["Total Equities & Liabilities", balanceSheet.liabilitiesTotal]);
    append(balanceSheet.assets);
    rows.push(["Total Assets", balanceSheet.assetsTotal]);
    downloadExcelWorkbook("balance-sheet", {
      headers: ["Account", "Amount"],
      rows,
      sheetName: "Balance Sheet",
    });
  };

  if (reportName === "Bill Wise Profit") {
    const totalSale = billRows.reduce((sum, row) => sum + row.amount, 0);
    const totalProfit = billRows.reduce((sum, row) => sum + row.profit, 0);
    const selectedBill = billRows.find((row) => row.id === expandedBillId) || billRows[0] || null;
    const selectedBillItems =
      selectedBill?.items.map((line) => {
        const itemName = String(line.name || line.itemName || "—");
        const catalog = records.find(
          (item) =>
            item.resource === "items" &&
            (item.title.toLowerCase() === itemName.toLowerCase() ||
              String(item.payload.name || "").toLowerCase() === itemName.toLowerCase()),
        );
        const quantity = num(line.qty ?? line.quantity);
        const purchasePrice = num(
          line.purchasePrice ??
            line.purchaseRate ??
            line.costPrice ??
            catalog?.payload.purchasePrice ??
            catalog?.payload.purchaseRate,
        );
        return {
          name: itemName,
          quantity,
          purchasePrice,
          cost: num(line.totalCost ?? line.costAmount ?? quantity * purchasePrice),
        };
      }) || [];
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center justify-between px-1 pb-3">
          <div>
            <h1 className="m-0 text-lg font-semibold">Bill Wise Profit</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Bill Wise Profit</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              title="Excel Report"
              onClick={() =>
                downloadExcelWorkbook("bill-wise-profit", {
                  sheetName: "Bill Wise Profit",
                  headers: [
                    "Date",
                    "Invoice No",
                    "Party",
                    "Total Sale Amount",
                    "Profit (+) / Loss (-)",
                  ],
                  rows: billRows.map((row) => [
                    displayDate(row.date),
                    row.invoice,
                    row.party,
                    row.amount,
                    row.profit,
                  ]),
                })
              }
              className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
            >
              <FileSpreadsheet size={15} />
            </button>
            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
            >
              <Printer size={15} />
            </button>
          </div>
        </header>
        <div className="mb-3 flex min-h-[50px] shrink-0 flex-wrap items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 py-2">
          <span className="px-1 text-xs font-medium text-[#334155]">From</span>
          <label className="flex h-8 items-center rounded border border-[#dce2ea] px-2 text-xs">
            <input
              aria-label="Bill wise profit start date"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-[125px] outline-none"
            />
          </label>
          <span className="px-1 text-xs font-medium text-[#334155]">To</span>
          <label className="flex h-8 items-center rounded border border-[#dce2ea] px-2 text-xs">
            <input
              aria-label="Bill wise profit end date"
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="w-[125px] outline-none"
            />
          </label>
        </div>
        <div
          className={`grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden ${billDetailsOpen ? "lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,1fr)]" : ""}`}
        >
          <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="flex min-h-[48px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] px-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#334155]">
                Profit on Sale Invoices
              </span>
              <input
                aria-label="Party filter"
                value={billPartyFilter}
                onChange={(e) => setBillPartyFilter(e.target.value)}
                placeholder="Party filter"
                className="h-8 w-36 rounded border border-[#dce2ea] px-2 text-xs outline-none focus:border-[#47698c]"
              />
            </div>
            {error && (
              <p role="alert" className="m-3 text-sm text-rose-700">
                {error}
              </p>
            )}
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-[10px] font-semibold text-[#64748b]">
                  <tr>
                    {["DATE", "INVOICE NO", "PARTY", "TOTAL SALE AMOUNT", "PROFIT (+/-)", ""].map(
                      (label) => (
                        <th key={label || "details"} className="h-9 border-b border-[#dce2ea] px-2">
                          {label}
                          {["DATE", "INVOICE NO", "PROFIT (+/-)"].includes(label) && (
                            <Filter size={12} className="ml-1 inline" />
                          )}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-sm text-slate-500">
                        Loading bill wise profit.
                      </td>
                    </tr>
                  ) : billRows.length ? (
                    billRows.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setExpandedBillId(row.id);
                          setBillDetailsOpen(true);
                        }}
                        className={`h-10 cursor-pointer border-b border-[#e7ebf0] transition-colors hover:bg-blue-50 ${selectedBill?.id === row.id ? "bg-[#eef3f8]" : "bg-white"}`}
                      >
                        <td className="whitespace-nowrap px-2">{displayDate(row.date)}</td>
                        <td className="px-2 font-medium text-[#47698c]">{row.invoice}</td>
                        <td className="max-w-[130px] truncate px-2">{row.party}</td>
                        <td className="whitespace-nowrap px-2 text-right tabular-nums">
                          {money(row.amount)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-2 text-right font-medium tabular-nums ${row.profit < 0 ? "text-rose-600" : "text-emerald-700"}`}
                        >
                          {money(row.profit)}
                        </td>
                        <td className="px-2 text-center">
                          <button
                            type="button"
                            aria-label={`Show cost details for invoice ${row.invoice}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setExpandedBillId(row.id);
                              setBillDetailsOpen(true);
                            }}
                            className="inline-grid h-7 w-7 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#173659]"
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-[13px] text-[#64748b]">
                        No sale invoices to show
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#e2e8f0] bg-[#fbfcfd] px-3 py-2 text-[11px]">
              <span className="text-[#64748b]">Total Sale Amount</span>
              <strong className="text-right">{money(totalSale)}</strong>
              <span className="text-[#64748b]">Total Profit / Loss</span>
              <strong
                className={`text-right ${totalProfit < 0 ? "text-rose-600" : "text-emerald-700"}`}
              >
                {money(totalProfit)}
              </strong>
            </footer>
          </section>
          {billDetailsOpen && (
            <aside className="flex min-h-[280px] min-w-0 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
              <header className="flex min-h-[48px] shrink-0 items-center justify-between border-b border-[#e2e8f0] px-3">
                <div className="min-w-0">
                  <h2 className="m-0 text-sm font-semibold text-[#202b38]">Cost Calculation</h2>
                  {selectedBill && (
                    <p className="mt-0.5 truncate text-[10px] text-[#64748b]">
                      Invoice {selectedBill.invoice} - {selectedBill.party}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close cost calculation"
                  title="Close details"
                  onClick={() => setBillDetailsOpen(false)}
                  className="ml-2 grid h-7 w-7 shrink-0 place-items-center rounded text-[#64748b] hover:bg-[#f1f3f6]"
                >
                  <X size={15} />
                </button>
              </header>
              {selectedBill ? (
                <>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <table className="w-full border-collapse text-[11px]">
                      <thead className="sticky top-0 bg-[#f1f3f6] text-[9px] font-semibold text-[#64748b]">
                        <tr>
                          {["ITEM NAME", "QUANTITY", "PURCHASE PRICE", "TOTAL COST"].map((h) => (
                            <th key={h} className="px-2 py-2 text-left">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selectedBillItems.length ? (
                          selectedBillItems.map((line, i) => (
                            <tr key={`${line.name}-${i}`} className="h-8 even:bg-[#f8fafc]">
                              <td className="border-b border-[#edf0f4] px-2">{line.name}</td>
                              <td className="border-b border-[#edf0f4] px-2">{line.quantity}</td>
                              <td className="border-b border-[#edf0f4] px-2">
                                {money(line.purchasePrice)}
                              </td>
                              <td className="border-b border-[#edf0f4] px-2">{money(line.cost)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-500">
                              No item cost details for this invoice.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="shrink-0 border-t border-[#e2e8f0] text-[11px]">
                    {[
                      ["Sale Amount", selectedBill.amount],
                      ["Total Cost", selectedBill.totalCost],
                      ["Tax Payable", selectedBill.taxPayable],
                      ["TDS Receivable", selectedBill.tdsReceivable],
                    ].map(([label, amount]) => (
                      <div
                        key={String(label)}
                        className="flex justify-between border-b border-[#edf0f4] px-3 py-2"
                      >
                        <span className="text-[#64748b]">{label}</span>
                        <span>{money(Number(amount))}</span>
                      </div>
                    ))}
                    <div className="flex justify-between bg-[#f8fafc] px-3 py-2 font-semibold">
                      <span>Profit / Loss</span>
                      <span
                        className={selectedBill.profit < 0 ? "text-rose-600" : "text-emerald-700"}
                      >
                        {money(selectedBill.profit)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[#e2e8f0] px-3 py-2 font-semibold">
                      <span>Profit (Excluding Additional Charges)</span>
                      <span className="text-emerald-700">
                        {money(selectedBill.profit - selectedBill.additionalCharges)}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-[#64748b]">
                  Select an invoice to see its cost details.
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    );
  }

  if (reportName === "Balance Sheet") {
    const section = (title: string, nodes: ProfitLossNode[]) => (
      <section className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-[#dce2ea] last:border-r-0">
        <div className="flex h-8 shrink-0 items-center border-b border-[#dce2ea] bg-[#f3f5f8] px-3 text-[10px] font-semibold uppercase tracking-wide text-[#687891]">
          <span>{title}</span>
          <span className="ml-auto">Amount</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{renderBalanceNodes(nodes)}</div>
      </section>
    );
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center px-1 pb-3">
          <div>
            <h1 className="m-0 text-lg font-semibold">Balance Sheet</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Balance Sheet</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              title="Export Excel"
              onClick={exportBalanceSheet}
              className="rounded-md border border-[#dce2ea] bg-white px-3 py-1.5 text-xs font-semibold text-[#47698c] hover:bg-[#f8fafc]"
            >
              XLS
            </button>
            <button
              title="Print / Save as PDF"
              onClick={() => window.print()}
              className="rounded-md border border-[#dce2ea] bg-white px-3 py-1.5 text-xs font-semibold text-[#47698c] hover:bg-[#f8fafc]"
            >
              PDF
            </button>
          </div>
        </header>
        <div className="mb-3 flex min-h-[46px] shrink-0 flex-wrap items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 py-2">
          <span className="text-xs font-medium">Period</span>
          <CustomSelect
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-8 rounded border border-[#dce2ea] bg-white px-3 text-xs"
          >
            <option>Custom</option>
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
          </CustomSelect>
          <span className="flex h-8 items-center gap-2 rounded border border-[#dce2ea] bg-white px-2 text-xs">
            <CalendarDays size={14} />
            <input
              aria-label="Balance sheet start date"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[112px] bg-transparent outline-none"
            />
            <span>To</span>
            <input
              aria-label="Balance sheet end date"
              type="date"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[112px] bg-transparent outline-none"
            />
          </span>
          <div className="ml-auto flex items-center gap-2 text-[12px]">
            <button
              type="button"
              onClick={() => setBalanceLayout("Horizontal")}
              className={
                balanceLayout === "Horizontal" ? "font-semibold text-[#47698c]" : "text-[#59677d]"
              }
            >
              Horizontal
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={balanceLayout === "Vertical"}
              aria-label="Toggle vertical layout"
              onClick={() =>
                setBalanceLayout((v) => (v === "Horizontal" ? "Vertical" : "Horizontal"))
              }
              className={`relative h-6 w-12 rounded-full ${balanceLayout === "Vertical" ? "bg-[#d9eaff]" : "bg-[#d9eaff]"}`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-[#4d7fff] transition-all ${balanceLayout === "Vertical" ? "left-7" : "left-1"}`}
              />
            </button>
            <button
              type="button"
              onClick={() => setBalanceLayout("Vertical")}
              className={
                balanceLayout === "Vertical" ? "font-semibold text-[#47698c]" : "text-[#59677d]"
              }
            >
              Vertical
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
          <div
            className={`min-h-0 flex-1 ${balanceLayout === "Horizontal" ? "flex min-w-[760px] flex-row overflow-auto" : "flex flex-col overflow-auto"}`}
          >
            {section("Liabilities & Equity", balanceSheet.liabilities)}
            {section("Assets", balanceSheet.assets)}
          </div>
          <footer
            className={`grid ${balanceLayout === "Horizontal" ? "grid-cols-2" : "grid-cols-1"} shrink-0 border-t border-[#dce2ea] bg-[#f1f3f6] text-xs font-semibold text-[#202b38]`}
          >
            <div className="flex min-h-[38px] min-w-0 items-center border-r border-[#dce2ea] px-3">
              <span className="whitespace-nowrap">Total Liabilities &amp; Equity</span>
              <span className="ml-auto whitespace-nowrap pl-3">
                {Math.round(balanceSheet.liabilitiesTotal).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex min-h-[38px] min-w-0 items-center px-3">
              <span className="whitespace-nowrap">Total Assets</span>
              <span className="ml-auto whitespace-nowrap pl-3">
                {Math.round(balanceSheet.assetsTotal).toLocaleString("en-IN")}
              </span>
            </div>
          </footer>
        </div>
      </div>
    );
  }

  if (
    [
      "Party Statement",
      "Party wise Profit & Loss",
      "All parties",
      "Party Report By Item",
      "Sale Purchase By Party",
      "Sale Purchase By Party Group",
    ].includes(reportName)
  ) {
    const partyStatementRows = visible.filter(
      (row) =>
        row.resource !== "parties" &&
        (selectedParty === "all" || row.name.toLowerCase() === selectedParty.toLowerCase()),
    );
    const saleTotal = partyStatementRows
      .filter((row) => ["sale-invoices", "sale-returns"].includes(row.resource))
      .reduce((sum, row) => sum + row.amount * (row.resource === "sale-returns" ? -1 : 1), 0);
    const purchaseTotal = partyStatementRows
      .filter((row) => ["purchase-bills", "purchase-returns"].includes(row.resource))
      .reduce((sum, row) => sum + row.amount * (row.resource === "purchase-returns" ? -1 : 1), 0);
    const expenseTotal = partyStatementRows
      .filter((row) => row.resource === "expenses")
      .reduce((sum, row) => sum + row.amount, 0);
    const moneyInTotal = partyStatementRows
      .filter((row) => ["payment-in", "sale-invoices"].includes(row.resource))
      .reduce((sum, row) => sum + row.paid, 0);
    const moneyOutTotal = partyStatementRows
      .filter((row) => ["payment-out", "purchase-bills", "expenses"].includes(row.resource))
      .reduce((sum, row) => sum + row.paid, 0);
    const exportPartyRows = (headers: string[], data: (string | number)[][], filename: string) =>
      downloadExcelWorkbook(filename.replace(/\.csv$/i, ""), {
        headers,
        rows: data,
        sheetName: reportName,
      });
    const toolbar = (withParty = false, showActions = true) => (
      <div className="flex min-h-[62px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-4 py-3 shadow-sm">
        <CustomSelect
          aria-label="Date period"
          value={period}
          onChange={(e) => setPeriodRange(e.target.value)}
          className="h-9 bg-white px-1 text-[16px] font-semibold"
        >
          <option>This Month</option>
          <option>Last Month</option>
          <option>This Year</option>
          <option>All Time</option>
          <option>Custom</option>
        </CustomSelect>
        <span className="flex h-8 items-center border border-[#dce2ea] text-[12px]">
          <span className="flex h-full items-center bg-[#aaa] px-2 text-white">Between</span>
          <input
            aria-label="Start date"
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              setPeriod("Custom");
            }}
            className="w-[104px] px-2 outline-none"
          />
          <span className="px-2">To</span>
          <input
            aria-label="End date"
            type="date"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              setPeriod("Custom");
            }}
            className="w-[104px] px-2 outline-none"
          />
        </span>
        {withParty && (
          <CustomSelect
            aria-label="Select party"
            value={selectedParty}
            onChange={(e) => setSelectedParty(e.target.value)}
            className="h-9 min-w-[180px] rounded border border-[#bbb] bg-white px-3 text-[12px]"
          >
            <option value="all">All Parties</option>
            {partyOptions.map((party) => (
              <option key={party}>{party}</option>
            ))}
          </CustomSelect>
        )}
        {showActions && (
          <div className="ml-auto flex items-center gap-5">
            <button
              type="button"
              onClick={() =>
                exportPartyRows(
                  ["Date", "Type", "Ref No.", "Party", "Amount"],
                  partyStatementRows.map((r) => [
                    displayDate(r.date),
                    r.type,
                    r.reference,
                    r.name,
                    r.amount,
                  ]),
                  `${reportName.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}.csv`,
                )
              }
              className="flex flex-col items-center gap-1 text-[#263445]"
            >
              <FileSpreadsheet size={19} />
              <span className="text-[10px]">Excel Report</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex flex-col items-center gap-1 text-[#263445]"
            >
              <Printer size={19} />
              <span className="text-[10px]">Print</span>
            </button>
          </div>
        )}
      </div>
    );
    const tableHead = (headers: string[]) => (
      <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#777]">
        <tr>
          {headers.map((heading) => (
            <th key={heading} className="h-[40px] border-b border-r border-[#dce2ea] px-2.5">
              <span className="flex items-center justify-between gap-2">
                {heading.toUpperCase()}
                {heading !== "#" && <Filter size={13} />}
              </span>
            </th>
          ))}
        </tr>
      </thead>
    );
    const searchBox = (
      <div className="flex h-[48px] shrink-0 items-center border-b border-[#dce2ea] px-3">
        <input
          aria-label={`Search ${reportName}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="⌕"
          className="h-[30px] w-[220px] border border-[#d8d8d8] px-2 text-[13px] outline-none focus:border-[#47698c]"
        />
      </div>
    );
    if (reportName === "Party Statement") {
      let runningBalance = 0;
      const accountingRows = [...partyStatementRows]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => {
          const debit = ["sale-invoices", "purchase-returns", "payment-out", "expenses"].includes(
            row.resource,
          )
            ? row.resource.startsWith("payment-")
              ? row.paid || row.amount
              : row.amount
            : 0;
          const credit = ["sale-returns", "purchase-bills", "payment-in"].includes(row.resource)
            ? row.resource === "payment-in"
              ? row.paid || row.amount
              : row.amount
            : 0;
          runningBalance += debit - credit;
          return { row, debit, credit, runningBalance };
        });
      const accounting = partyView === "Accounting";
      const statementRows = accounting
        ? accountingRows
        : partyStatementRows.map((row) => ({ row, debit: 0, credit: 0, runningBalance: 0 }));
      const headers = accounting
        ? [
            "Date",
            "Txn Type",
            "Ref No.",
            "Payment Type",
            "Debit",
            "Credit",
            "Running Balance",
            "Print / Share",
          ]
        : ["Date", "Type", "Ref No.", "Particulars", "Amount", "Received/Paid", "Balance"];
      return (
        <div
          data-party-statement-print-root
          className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]"
        >
          <header className="flex shrink-0 items-center justify-between px-1 pb-3">
            <div>
              <h1 className="m-0 text-lg font-semibold">Party Statement</h1>
              <p className="mt-0.5 text-sm text-[#64748b]">Reports › Party Statement</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Excel Report"
                onClick={() =>
                  exportPartyRows(
                    headers,
                    statementRows.map(({ row }) => [
                      displayDate(row.date),
                      row.type,
                      row.reference,
                      row.name,
                      row.amount,
                    ]),
                    "party-statement",
                  )
                }
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
              >
                <FileSpreadsheet size={15} />
              </button>
              <button
                type="button"
                title="Print"
                onClick={() => window.print()}
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
              >
                <Printer size={15} />
              </button>
            </div>
          </header>
          <section
            data-print-hide
            className="mb-3 flex shrink-0 flex-col gap-2 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5"
          >
            <div className="flex min-h-8 flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#334155]">Date Filter</span>
              <span className="text-[#64748b]">Between</span>
              <span className="flex h-8 items-center rounded border border-[#dce2ea] text-[12px]">
                <input
                  type="date"
                  aria-label="Start date"
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    setPeriod("Custom");
                  }}
                  className="w-[104px] px-2 outline-none"
                />
                <span className="px-2">To</span>
                <input
                  type="date"
                  aria-label="End date"
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    setPeriod("Custom");
                  }}
                  className="w-[104px] px-2 outline-none"
                />
              </span>{" "}
              <CustomSelect
                aria-label="Select party"
                value={selectedParty}
                onChange={(e) => setSelectedParty(e.target.value)}
                className="h-8 min-w-[150px] rounded border border-[#dce2ea] bg-white px-3 text-xs"
              >
                <option value="all">Select Party</option>
                {partyOptions.map((party) => (
                  <option key={party}>{party}</option>
                ))}
              </CustomSelect>
              <button
                type="button"
                onClick={() => setPeriod("Custom")}
                className="ml-auto rounded px-3 py-1.5 font-semibold text-[#334155] hover:bg-[#f3f5f8]"
              >
                View
              </button>
            </div>
            <div className="flex w-fit items-center gap-1 rounded-md bg-[#f1f3f6] p-1 text-xs">
              <button
                type="button"
                onClick={() => setPartyView("Vyapar")}
                className={`rounded border px-4 py-1 ${partyView === "Vyapar" ? "border-[#dce2ea] bg-white font-semibold text-[#47698c] shadow-sm" : "border-transparent text-[#64748b]"}`}
              >
                Standard
              </button>
              {settings.enableAccountingModule !== false && (
                <button
                  type="button"
                  onClick={() => setPartyView("Accounting")}
                  className={`rounded border px-4 py-1 ${partyView === "Accounting" ? "border-[#dce2ea] bg-white font-semibold text-[#47698c] shadow-sm" : "border-transparent text-[#64748b]"}`}
                >
                  Accounting
                </button>
              )}
            </div>{" "}
          </section>
          <section className="mb-3 grid shrink-0 grid-cols-2 divide-x divide-[#e2e8f0] rounded-md border border-[#dce2ea] bg-white">
            <div className="px-4 py-3">
              <p className="m-0 text-xs text-[#64748b]">Total Receivable</p>
              <b className="mt-1 block text-lg">
                {money(
                  partyStatementRows
                    .filter((r) => ["sale-invoices", "sale-returns"].includes(r.resource))
                    .reduce((sum, r) => sum + r.balance, 0),
                )}
              </b>
            </div>
            <div className="px-4 py-3">
              <p className="m-0 text-xs text-[#64748b]">Total Payable</p>
              <b className="mt-1 block text-lg">
                {money(
                  partyStatementRows
                    .filter((r) => ["purchase-bills", "purchase-returns"].includes(r.resource))
                    .reduce((sum, r) => sum + r.balance, 0),
                )}
              </b>
            </div>
          </section>
          <section
            data-party-statement-table
            className="min-h-0 flex-1 overflow-auto rounded-md border border-[#dce2ea] bg-white"
          >
            <header className="flex h-11 items-center justify-between border-b border-[#e2e8f0] px-3">
              <b className="text-sm">Party Statement Summary</b>
              <label className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2 top-2 text-[#94a3b8]"
                />
                <input
                  aria-label="Search report"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search report"
                  className="h-8 w-40 rounded border border-[#dce2ea] pl-7 pr-2 text-xs outline-none"
                />
              </label>
            </header>
            <div className="overflow-x-auto">
              <table
                className={`w-full border-collapse text-[12px] ${accounting ? "min-w-[1000px]" : "min-w-[850px]"}`}
              >
                <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#667085]">
                  <tr>
                    {headers.map((heading) => (
                      <th
                        key={heading}
                        className="h-[34px] border-b border-[#e2e8f0] px-2.5 text-left font-semibold first:text-left"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={headers.length} className="py-16 text-center">
                        Loading party statement…
                      </td>
                    </tr>
                  ) : statementRows.length ? (
                    statementRows.map(({ row, debit, credit, runningBalance }, i) => (
                      <tr
                        key={row.id}
                        className={`h-[36px] border-b border-[#e5e7eb] ${i % 2 ? "bg-[#f8f9fb]" : "bg-white"} hover:bg-[#eef3f8]`}
                      >
                        <td className="px-2">{displayDate(row.date)}</td>
                        <td className="px-2">{row.type}</td>
                        <td className="px-2">{row.reference}</td>
                        {accounting ? (
                          <>
                            <td className="px-2">{row.fields["Payment Type"]}</td>
                            <td className="px-2 text-right">{debit ? money(debit) : "—"}</td>
                            <td className="px-2 text-right">{credit ? money(credit) : "—"}</td>
                            <td className="px-2 text-right">
                              {money(Math.abs(runningBalance))} ({runningBalance >= 0 ? "Dr" : "Cr"}
                              )
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-2">
                              {row.detail || (row.type === "Payment-In" ? "Receipt" : "Invoice")}
                            </td>
                            <td className="px-2 text-right">{money(row.amount)}</td>
                            <td className="px-2 text-right">{money(row.paid)}</td>
                            <td className="px-2 text-right">{money(row.balance)}</td>
                          </>
                        )}
                        {accounting && (
                          <td className="px-2 text-center">
                            <button
                              type="button"
                              title="Print statement"
                              aria-label={`Print ${row.reference}`}
                              onClick={() =>
                                window.open(
                                  `/workspace/${row.resource}/${encodeURIComponent(row.id)}/preview?autoPrint=1`,
                                  "_blank",
                                  "noopener,noreferrer",
                                )
                              }
                              className="text-[#52647c] hover:text-[#47698c]"
                            >
                              <Printer size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={headers.length} className="py-16 text-center">
                        No transactions to show
                      </td>
                    </tr>
                  )}
                </tbody>{" "}
              </table>
            </div>
          </section>{" "}
          <div className="flex shrink-0 justify-end pt-2">
            <button
              type="button"
              aria-expanded={partySummaryOpen}
              onClick={() => setPartySummaryOpen(true)}
              className="rounded-md border border-[#dce2ea] bg-white px-3 py-1.5 text-xs font-semibold text-[#47698c] shadow-sm hover:bg-[#f8fafc]"
            >
              Party Statement Summary
            </button>
          </div>
          <div
            aria-hidden={!partySummaryOpen}
            onClick={() => setPartySummaryOpen(false)}
            className={`absolute inset-0 z-20 transition-colors duration-300 ${partySummaryOpen ? "bg-black/20" : "pointer-events-none bg-transparent"}`}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Party Statement Summary"
              onClick={(event) => event.stopPropagation()}
              className={`absolute inset-x-0 bottom-0 h-[112px] border-t border-[#dce2ea] bg-white px-3 py-2.5 shadow-[0_-8px_24px_rgba(15,23,42,0.14)] transition-transform duration-300 ease-out ${partySummaryOpen ? "translate-y-0" : "translate-y-full"}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <h2 className="m-0 text-xs font-semibold text-[#202b38]">
                  Party Statement Summary
                </h2>
                <button
                  type="button"
                  aria-label="Close summary"
                  onClick={() => setPartySummaryOpen(false)}
                  className="grid h-6 w-6 place-items-center rounded text-base text-[#64748b] hover:bg-[#f1f5f9]"
                >
                  ×
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto text-[11px]">
                <div className="min-w-[140px] rounded border border-[#e2e8f0] px-2.5 py-1.5">
                  <span className="text-[#64748b]">Total Sale</span>
                  <b className="mt-0.5 block text-xs">{money(saleTotal)}</b>
                </div>
                <div className="min-w-[140px] rounded border border-[#e2e8f0] px-2.5 py-1.5">
                  <span className="text-[#64748b]">Total Money-In</span>
                  <b className="mt-0.5 block text-xs">{money(moneyInTotal)}</b>
                </div>
                <div className="min-w-[140px] rounded border border-[#e2e8f0] px-2.5 py-1.5">
                  <span className="text-[#64748b]">Total Purchase</span>
                  <b className="mt-0.5 block text-xs">{money(purchaseTotal)}</b>
                </div>
                <div className="min-w-[140px] rounded border border-[#e2e8f0] px-2.5 py-1.5">
                  <span className="text-[#64748b]">Total Money-Out</span>
                  <b className="mt-0.5 block text-xs">{money(moneyOutTotal)}</b>
                </div>
                <div className="min-w-[140px] rounded border border-[#e2e8f0] px-2.5 py-1.5">
                  <span className="text-[#64748b]">Total Expense</span>
                  <b className="mt-0.5 block text-xs">{money(expenseTotal)}</b>
                </div>
              </div>
            </section>
          </div>
        </div>
      );
    }
    if (reportName === "All parties") {
      const searchedParties = allPartyBalances.filter((party) =>
        `${party.name} ${party.phone} ${party.gstin} ${party.email}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      );
      const totalReceivable = allPartyBalances.reduce((sum, party) => sum + party.receivable, 0);
      const totalPayable = allPartyBalances.reduce((sum, party) => sum + party.payable, 0);
      const exportHeaders = [
        "Party Name",
        "Phone",
        "GSTIN",
        "Email",
        "Opening Balance",
        "Balance",
        "Receivable Balance",
        "Payable Balance",
        "Credit Limit",
      ];

      return (
        <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
          <header className="flex h-8 shrink-0 items-center justify-between px-1">
            <div>
              <h1 className="m-0 text-base font-semibold">All parties</h1>
              <p className="m-0 text-[11px] text-[#64748b]">Reports › All parties</p>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() =>
                  exportPartyRows(
                    exportHeaders,
                    searchedParties.map((party) => [
                      party.name,
                      party.phone,
                      party.gstin,
                      party.email,
                      party.openingBalance,
                      party.balance,
                      party.receivable,
                      party.payable,
                      party.creditLimit,
                    ]),
                    "all-parties",
                  )
                }
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c] hover:bg-[#f8fafc]"
                aria-label="Export report"
                title="Export report"
              >
                <FileSpreadsheet size={16} />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c] hover:bg-[#f8fafc]"
                aria-label="Print report"
                title="Print report"
              >
                <Printer size={17} />
              </button>
            </div>
          </header>

          <section className="flex shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
            <span className="text-xs font-medium text-[#334155]">Date Filter</span>
            <span className="flex h-8 items-center rounded border border-[#dce2ea] text-xs">
              <input
                aria-label="Start date"
                type="date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className="w-[112px] bg-transparent px-2 outline-none"
              />
              <span className="text-[#64748b]">To</span>
              <input
                aria-label="End date"
                type="date"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                className="w-[112px] bg-transparent px-2 outline-none"
              />
            </span>
            <label className="relative ml-auto">
              <Search
                size={14}
                className="pointer-events-none absolute left-2 top-2 text-[#94a3b8]"
              />
              <input
                aria-label="Search report"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search report"
                className="h-8 w-44 rounded border border-[#dce2ea] pl-7 pr-2 text-xs outline-none focus:border-[#47698c]"
              />
            </label>
          </section>

          <section className="grid shrink-0 grid-cols-2 divide-x divide-[#e2e8f0] overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="px-4 py-2.5">
              <p className="m-0 text-xs text-[#64748b]">Total Receivable</p>
              <b className="mt-1 block text-base text-[#166534]">{money(totalReceivable)}</b>
            </div>
            <div className="px-4 py-2.5">
              <p className="m-0 text-xs text-[#64748b]">Total Payable</p>
              <b className="mt-1 block text-base text-[#991b1b]">{money(totalPayable)}</b>
            </div>
          </section>

          <section className="min-h-0 flex-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
            <div className="h-full overflow-auto">
              <table className="w-full min-w-[1120px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#667085]">
                  <tr>
                    {[
                      "Party Name",
                      "Phone",
                      "GSTIN",
                      "Email",
                      "Opening Balance",
                      "Balance",
                      "Receivable Balance",
                      "Payable Balance",
                      "Credit Limit",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className={`h-9 border-b border-[#e2e8f0] px-3 font-semibold ${
                          heading.includes("Balance") || heading === "Credit Limit"
                            ? "text-right"
                            : "text-left"
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[#64748b]">
                        Loading parties...
                      </td>
                    </tr>
                  ) : searchedParties.length ? (
                    searchedParties.map((party, index) => (
                      <tr
                        key={party.id}
                        className={`h-9 border-b border-[#edf0f3] ${index % 2 ? "bg-[#f8f9fb]" : "bg-white"} hover:bg-[#eef3f8]`}
                      >
                        <td className="px-3 font-medium">{party.name}</td>
                        <td className="px-3 text-[#475569]">{party.phone}</td>
                        <td className="px-3 text-[#475569]">{party.gstin}</td>
                        <td className="px-3 text-[#475569]">{party.email}</td>
                        <td className="px-3 text-right">{money(party.openingBalance)}</td>
                        <td
                          className={`px-3 text-right font-medium ${party.balance < 0 ? "text-[#991b1b]" : "text-[#166534]"}`}
                        >
                          {money(party.balance)}
                        </td>
                        <td className="px-3 text-right text-[#166534]">
                          {money(party.receivable)}
                        </td>
                        <td className="px-3 text-right text-[#991b1b]">{money(party.payable)}</td>
                        <td className="px-3 text-right">
                          {party.creditLimit ? money(party.creditLimit) : "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[#64748b]">
                        No parties found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      );
    }
    if (reportName === "Party wise Profit & Loss") {
      const filteredSummaries = partySummaries.filter(
        (party) => selectedParty === "all" || party.name === selectedParty,
      );
      const searchedSummaries = filteredSummaries.filter((party) =>
        `${party.name} ${party.phone}`.toLowerCase().includes(query.toLowerCase()),
      );
      const totalSale = filteredSummaries.reduce((sum, party) => sum + party.sale, 0);
      const totalProfit = filteredSummaries.reduce((sum, party) => sum + party.profit, 0);
      const columns = [
        "#",
        "Party Name",
        "Phone No.",
        "Total Sale Amount",
        "Profit (+) / Loss (-)",
      ];

      return (
        <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
          <section className="flex shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
            <span className="text-xs font-medium text-[#334155]">Date Filter</span>
            <CustomSelect
              aria-label="Date period"
              value={period}
              onChange={(event) => setPeriodRange(event.target.value)}
              className="h-8 rounded border border-[#dce2ea] bg-white px-2 text-xs"
            >
              <option>This Month</option>
              <option>Last Month</option>
              <option>This Year</option>
              <option>All Time</option>
              <option>Custom</option>
            </CustomSelect>
            <span className="flex h-8 items-center rounded border border-[#dce2ea] text-xs">
              <input
                aria-label="Start date"
                type="date"
                value={start}
                onChange={(event) => {
                  setStart(event.target.value);
                  setPeriod("Custom");
                }}
                className="w-[112px] bg-transparent px-2 outline-none"
              />
              <span className="text-[#64748b]">To</span>
              <input
                aria-label="End date"
                type="date"
                value={end}
                onChange={(event) => {
                  setEnd(event.target.value);
                  setPeriod("Custom");
                }}
                className="w-[112px] bg-transparent px-2 outline-none"
              />
            </span>
            <CustomSelect
              aria-label="Select party"
              value={selectedParty}
              onChange={(event) => setSelectedParty(event.target.value)}
              className="h-8 min-w-[150px] rounded border border-[#dce2ea] bg-white px-3 text-xs"
            >
              <option value="all">All Parties</option>
              {partyOptions.map((party) => (
                <option key={party}>{party}</option>
              ))}
            </CustomSelect>
            <div className="ml-auto flex items-center gap-3">
              <button
                type="button"
                title="Excel Report"
                onClick={() =>
                  exportPartyRows(
                    ["Party Name", "Phone No.", "Total Sale Amount", "Profit (+) / Loss (-)"],
                    searchedSummaries.map((party) => [
                      party.name,
                      party.phone,
                      party.sale,
                      party.profit,
                    ]),
                    "party-wise-profit-loss",
                  )
                }
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] text-[#47698c] hover:bg-[#f8fafc]"
              >
                <FileSpreadsheet size={15} />
              </button>
              <button
                type="button"
                title="Print"
                onClick={() => window.print()}
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] text-[#47698c] hover:bg-[#f8fafc]"
              >
                <Printer size={15} />
              </button>
            </div>
          </section>

          <section className="grid shrink-0 grid-cols-2 divide-x divide-[#e2e8f0] overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <div className="px-4 py-2.5">
              <p className="m-0 text-xs text-[#64748b]">Total Sale Amount</p>
              <b className="mt-1 block text-base">{money(totalSale)}</b>
            </div>
            <div className="px-4 py-2.5">
              <p className="m-0 text-xs text-[#64748b]">Total Profit (+) / Loss (-)</p>
              <b
                className={`mt-1 block text-base ${totalProfit < 0 ? "text-[#b42318]" : "text-[#166534]"}`}
              >
                {money(totalProfit)}
              </b>
            </div>
          </section>

          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
            <header className="flex h-11 shrink-0 items-center justify-between border-b border-[#e2e8f0] px-3">
              <h2 className="m-0 text-sm font-semibold">Party wise Profit &amp; Loss</h2>
              <label className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2 top-2 text-[#94a3b8]"
                />
                <input
                  aria-label="Search report"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search report"
                  className="h-8 w-44 rounded border border-[#dce2ea] pl-7 pr-2 text-xs outline-none focus:border-[#47698c]"
                />
              </label>
            </header>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[720px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#667085]">
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column}
                        className={`h-9 border-b border-[#e2e8f0] px-3 font-semibold ${
                          ["Total Sale Amount", "Profit (+) / Loss (-)"].includes(column)
                            ? "text-right"
                            : "text-left"
                        }`}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={columns.length} className="py-12 text-center text-[#64748b]">
                        Loading report...
                      </td>
                    </tr>
                  ) : searchedSummaries.length ? (
                    searchedSummaries.map((party, index) => (
                      <tr
                        key={party.name}
                        className={`h-9 border-b border-[#edf0f3] ${index % 2 ? "bg-[#f8f9fb]" : "bg-white"} hover:bg-[#eef3f8]`}
                      >
                        <td className="px-3 text-[#64748b]">{index + 1}</td>
                        <td className="px-3 font-medium">{party.name}</td>
                        <td className="px-3 text-[#475569]">{party.phone}</td>
                        <td className="px-3 text-right">{money(party.sale)}</td>
                        <td
                          className={`px-3 text-right font-medium ${party.profit < 0 ? "text-[#b42318]" : "text-[#166534]"}`}
                        >
                          {money(party.profit)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={columns.length} className="py-12 text-center text-[#64748b]">
                        No party records found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      );
    }
    if (reportName === "Party Report By Item") {
      const filteredItemParties = itemPartySummaries.filter(
        (party) =>
          (selectedParty === "all" || party.name === selectedParty) &&
          party.name.toLowerCase().includes(query.toLowerCase()),
      );
      const saleQuantity = filteredItemParties.reduce((sum, party) => sum + party.saleQty, 0);
      const saleAmount = filteredItemParties.reduce((sum, party) => sum + party.sale, 0);
      const purchaseQuantity = filteredItemParties.reduce(
        (sum, party) => sum + party.purchaseQty,
        0,
      );
      const purchaseAmount = filteredItemParties.reduce((sum, party) => sum + party.purchase, 0);

      return (
        <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
          <header className="flex h-8 shrink-0 items-center justify-between px-1">
            <h1 className="m-0 text-base font-semibold">Party Report By Item</h1>
            <div className="flex gap-1">
              <button
                type="button"
                title="Export report"
                aria-label="Export report"
                onClick={() =>
                  exportPartyRows(
                    [
                      "Party Name",
                      "Sale Quantity",
                      "Sale Amount",
                      "Purchase Quantity",
                      "Purchase Amount",
                    ],
                    filteredItemParties.map((party) => [
                      party.name,
                      party.saleQty,
                      party.sale,
                      party.purchaseQty,
                      party.purchase,
                    ]),
                    "party-report-by-item",
                  )
                }
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c] hover:bg-[#f8fafc]"
              >
                <FileSpreadsheet size={16} />
              </button>
              <button
                type="button"
                title="Print report"
                aria-label="Print report"
                onClick={() => window.print()}
                className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c] hover:bg-[#f8fafc]"
              >
                <Printer size={17} />
              </button>
            </div>
          </header>

          <section className="flex min-h-[46px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-3 py-2">
            <span className="text-xs font-medium text-[#334155]">From</span>
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(event) => {
                setStart(event.target.value);
                setPeriod("Custom");
              }}
              className="h-8 rounded border border-[#dce2ea] bg-white px-2 text-xs outline-none"
            />
            <span className="text-xs text-[#64748b]">To</span>
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(event) => {
                setEnd(event.target.value);
                setPeriod("Custom");
              }}
              className="h-8 rounded border border-[#dce2ea] bg-white px-2 text-xs outline-none"
            />
            <CustomSelect
              aria-label="Select party"
              value={selectedParty}
              onChange={(event) => setSelectedParty(event.target.value)}
              className="h-8 min-w-[150px] rounded border border-[#dce2ea] bg-white px-3 text-xs"
            >
              <option value="all">All Parties</option>
              {partyOptions.map((party) => (
                <option key={party}>{party}</option>
              ))}
            </CustomSelect>
          </section>

          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
            <header className="flex h-11 shrink-0 items-center justify-between border-b border-[#e2e8f0] px-3">
              <h2 className="m-0 text-sm font-semibold">Parties</h2>
              <label className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2 top-2 text-[#94a3b8]"
                />
                <input
                  aria-label="Search report"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search report"
                  className="h-8 w-44 rounded border border-[#dce2ea] pl-7 pr-2 text-xs outline-none focus:border-[#47698c]"
                />
              </label>
            </header>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[760px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#667085]">
                  <tr>
                    {[
                      "Party Name",
                      "Sale Quantity",
                      "Sale Amount",
                      "Purchase Quantity",
                      "Purchase Amount",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className={`h-9 border-b border-[#e2e8f0] px-3 font-semibold ${heading === "Party Name" ? "text-left" : "text-right"}`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[#64748b]">
                        Loading report...
                      </td>
                    </tr>
                  ) : filteredItemParties.length ? (
                    filteredItemParties.map((party, index) => (
                      <tr
                        key={party.name}
                        className={`h-9 border-b border-[#edf0f3] ${index % 2 ? "bg-[#f8f9fb]" : "bg-white"} hover:bg-[#eef3f8]`}
                      >
                        <td className="px-3 font-medium">{party.name}</td>
                        <td className="px-3 text-right">{party.saleQty}</td>
                        <td className="px-3 text-right text-[#166534]">{money(party.sale)}</td>
                        <td className="px-3 text-right">{party.purchaseQty}</td>
                        <td className="px-3 text-right text-[#991b1b]">{money(party.purchase)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[#64748b]">
                        No party item records found
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 bg-white font-semibold">
                  <tr>
                    <td className="border-t border-[#e2e8f0] px-3 py-2.5 text-left">Total:</td>
                    <td className="border-t border-[#e2e8f0] px-3 py-2.5 text-right">
                      {saleQuantity} sold
                    </td>
                    <td className="border-t border-[#e2e8f0] px-3 py-2.5 text-right text-[#166534]">
                      {money(saleAmount)}
                    </td>
                    <td className="border-t border-[#e2e8f0] px-3 py-2.5 text-right">
                      {purchaseQuantity} purchased
                    </td>
                    <td className="border-t border-[#e2e8f0] px-3 py-2.5 text-right text-[#991b1b]">
                      {money(purchaseAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      );
    }
    const byGroup = reportName === "Sale Purchase By Party Group";
    const summaries = partySummaries
      .map((p) => ({
        name: byGroup
          ? String(
              records.find(
                (r) => r.resource === "parties" && r.title.toLowerCase() === p.name.toLowerCase(),
              )?.payload.groupName || "General",
            )
          : p.name,
        sale: p.sale,
        purchase: p.purchase,
      }))
      .reduce((all, p) => {
        const row = all.get(p.name) || { ...p, sale: 0, purchase: 0 };
        row.sale += p.sale;
        row.purchase += p.purchase;
        all.set(p.name, row);
        return all;
      }, new Map<string, { name: string; sale: number; purchase: number }>());
    const summaryRows = [...summaries.values()].filter((p) =>
      p.name.toLowerCase().includes(query.toLowerCase()),
    );
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex h-8 shrink-0 items-center justify-between px-1">
          <h1 className="m-0 text-base font-semibold">{reportName}</h1>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={exportCsv}
              className="grid h-8 w-8 place-items-center text-[#64748b] hover:text-[#47698c]"
              aria-label="Export report"
            >
              <FileSpreadsheet size={16} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center text-[#64748b] hover:text-[#47698c]"
              aria-label="Print report"
            >
              <Printer size={17} />
            </button>
          </div>
        </header>
        {toolbar(false, false)}
        <section className="grid shrink-0 grid-cols-2 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
          <div className="border-r border-[#dce2ea] p-4">
            <p className="m-0 text-sm text-[#64748b]">Total Sale Amount</p>
            <b className="mt-1 block text-lg">
              {money(summaryRows.reduce((s, p) => s + p.sale, 0))}
            </b>
          </div>
          <div className="p-4">
            <p className="m-0 text-sm text-[#64748b]">Total Purchase Amount</p>
            <b className="mt-1 block text-lg">
              {money(summaryRows.reduce((s, p) => s + p.purchase, 0))}
            </b>
          </div>
        </section>
        <section className="min-h-0 flex-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
          <div className="flex h-[54px] items-center justify-between px-3">
            <h2 className="text-[13px] font-semibold uppercase">
              {reportName === "Sale Purchase By Party"
                ? "SALE PURCHASE BY PARTY"
                : "SALE PURCHASE BY PARTY GROUP"}
            </h2>
            <input
              aria-label="Search report"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="⌕"
              className="h-8 w-[220px] border px-2"
            />
          </div>
          <div className="overflow-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-[#f3f5f8] text-[11px] text-[#777]">
                <tr>
                  {[byGroup ? "Group Name" : "Party Name", "Sale Amount", "Purchase Amount"].map(
                    (h) => (
                      <th key={h} className="border-y border-r px-2 py-3 text-left">
                        {h}
                        <Filter size={13} className="ml-2 inline" />
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((p, i) => (
                  <tr key={p.name} className={`h-[40px] ${i % 2 ? "bg-[#f3f5f8]" : "bg-white"}`}>
                    <td className="border-r px-2">{p.name}</td>
                    <td className="border-r px-2 text-right text-[#166534]">{money(p.sale)}</td>
                    <td className="px-2 text-right text-[#991b1b]">{money(p.purchase)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <footer className="hidden">
          Total Sale Amount:{" "}
          <b className="text-[#166534]">{money(summaryRows.reduce((s, p) => s + p.sale, 0))}</b>
          <span>
            Total Purchase Amount:{" "}
            <b className="text-[#991b1b]">
              {money(summaryRows.reduce((s, p) => s + p.purchase, 0))}
            </b>
          </span>
        </footer>
      </div>
    );
  }

  if (
    ["GSTR 1", "GSTR 2", "GSTR 3 B", "GSTR 9", "Sale Summary By HSN", "SAC Report"].includes(
      reportName,
    )
  ) {
    const gstr1 = reportName === "GSTR 1";
    const gstr2 = reportName === "GSTR 2";
    const gstr3 = reportName === "GSTR 3 B";
    const gstr9 = reportName === "GSTR 9";
    const isHsn = reportName === "Sale Summary By HSN";
    const isSac = reportName === "SAC Report";
    const gstRows = gstTransactions.filter((row) =>
      gstr2 ? row.type === "Purchase" : gstr1 ? row.type === "Sale" : true,
    );
    const isValidGstin = (value: string) =>
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(value.trim().toUpperCase());
    const gstStateCodes: Record<string, string> = {
      "Jammu & Kashmir": "01",
      "Himachal Pradesh": "02",
      Punjab: "03",
      Chandigarh: "04",
      Uttarakhand: "05",
      Haryana: "06",
      Delhi: "07",
      Rajasthan: "08",
      "Uttar Pradesh": "09",
      Bihar: "10",
      Sikkim: "11",
      "Arunachal Pradesh": "12",
      Nagaland: "13",
      Manipur: "14",
      Mizoram: "15",
      Tripura: "16",
      Meghalaya: "17",
      Assam: "18",
      "West Bengal": "19",
      Jharkhand: "20",
      Odisha: "21",
      Chhattisgarh: "22",
      "Madhya Pradesh": "23",
      Gujarat: "24",
      "Dadra & Nagar Haveli and Daman & Diu": "26",
      Maharashtra: "27",
      Karnataka: "29",
      Goa: "30",
      Lakshadweep: "31",
      Kerala: "32",
      "Tamil Nadu": "33",
      Puducherry: "34",
      "Andaman & Nicobar Islands": "35",
      Telangana: "36",
      "Andhra Pradesh": "37",
      Ladakh: "38",
    };
    const gstinStateMismatch = (value: string, state?: string) =>
      Boolean(
        isValidGstin(value) &&
        state &&
        gstStateCodes[state] &&
        value.slice(0, 2) !== gstStateCodes[state],
      );
    const businessErrors: { ref: string; issue: string; detail: string }[] = [];
    if (!gstTurnover)
      businessErrors.push({
        ref: "All Firms",
        issue: "Turnover Range is Empty",
        detail: "Select the turnover category for this financial year.",
      });
    if (business?.firms?.length) {
      for (const firm of business.firms) {
        if (!firm.gstin)
          businessErrors.push({
            ref: firm.name,
            issue: "GSTIN No. is missing",
            detail: "Enter this firm's GSTIN.",
          });
        else if (!isValidGstin(firm.gstin))
          businessErrors.push({
            ref: firm.name,
            issue: "GSTIN format is invalid",
            detail: "A GSTIN must be 15 characters in the correct format.",
          });
        else if (gstinStateMismatch(firm.gstin, firm.stateCode))
          businessErrors.push({
            ref: firm.name,
            issue: "GSTIN state does not match",
            detail: `GSTIN starts with ${firm.gstin.slice(0, 2)} but selected state is ${firm.stateCode}. Select the matching state or correct the GSTIN.`,
          });
        if (!firm.stateCode)
          businessErrors.push({
            ref: firm.name,
            issue: "State is missing",
            detail: "Select this firm's state.",
          });
      }
    } else {
      if (!business?.gstin)
        businessErrors.push({
          ref: business?.name || "Business",
          issue: "GSTIN No. is missing",
          detail: "Enter the business GSTIN.",
        });
      else if (!isValidGstin(business.gstin))
        businessErrors.push({
          ref: business?.name || "Business",
          issue: "GSTIN format is invalid",
          detail: "A GSTIN must be 15 characters in the correct format.",
        });
      businessErrors.push({
        ref: business?.name || "Business",
        issue: "State is missing",
        detail: "Select the business state.",
      });
    }
    const gstValidationErrors = {
      Business: businessErrors,
      Item: gstTransactions
        .filter((row) => row.type === "Sale")
        .flatMap((row) =>
          row.lines
            .filter((line) => !line.hsn && !line.sac)
            .map((line) => ({
              ref: `${row.invoice} · ${row.party}`,
              issue: `HSN/SAC missing for ${String(line.name || line.itemName || "item")}`,
              detail: "Open the item and add its HSN/SAC code.",
            })),
        ),
      Party: gstTransactions
        .filter((row) => row.type === "Sale" && row.gstin === "—")
        .map((row) => ({
          ref: `${row.invoice} · ${row.party}`,
          issue: "Party GSTIN is missing",
          detail: "Add the party GSTIN or confirm this is an unregistered customer.",
        })),
      Invoice: gstTransactions
        .filter((row) => !row.invoice || row.invoice === "—" || !row.date)
        .map((row) => ({
          ref: row.party,
          issue:
            !row.invoice || row.invoice === "—"
              ? "Invoice number is missing"
              : "Invoice date is missing",
          detail: "Edit the transaction and complete its invoice number and date.",
        })),
    };
    const gstErrorCounts = {
      Business: gstValidationErrors.Business.length,
      Item: gstValidationErrors.Item.length,
      Party: gstValidationErrors.Party.length,
      Invoice: gstValidationErrors.Invoice.length,
    };
    const reviewFirms = business?.firms?.length
      ? business.firms
      : [
          {
            id: "",
            name: business?.name || "Business",
            gstin: business?.gstin || "",
            stateCode: "",
          },
        ];
    const updateReviewFirm = (index: number, key: "gstin" | "stateCode", value: string) => {
      setGstReviewSaved(false);
      setBusiness((current) =>
        current
          ? {
              ...current,
              firms: reviewFirms.map((firm, i) => (i === index ? { ...firm, [key]: value } : firm)),
              ...(index === 0 && key === "gstin" ? { gstin: value } : {}),
            }
          : current,
      );
    };
    const saveGstErrorReview = async () => {
      if (!business) return;
      setSavingGstReview(true);
      try {
        const response = await fetch("/api/v1/businesses", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: business.id,
            name: business.name,
            legalName: business.legalName,
            gstin: business.gstin || reviewFirms[0]?.gstin || "",
            firms: reviewFirms,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save GST details.");
        setBusiness(result.data as Business);
        window.localStorage.setItem("vyaparflow-gstr1-turnover", gstTurnover);
        setError("");
        setGstReviewSaved(true);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not save GST details.");
      } finally {
        setSavingGstReview(false);
      }
    };
    const gstExport = () =>
      downloadExcelWorkbook(`${reportName.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`, {
        sheetName: reportName,
        headers: [
          "Date",
          "Type",
          "Invoice No.",
          "Party",
          "GSTIN",
          "Taxable Value",
          "IGST",
          "CGST",
          "SGST",
          "Cess",
          "Total",
        ],
        rows: gstRows.map((r) => [
          displayDate(r.date),
          r.type,
          r.invoice,
          r.party,
          r.gstin,
          r.taxable,
          r.igst,
          r.cgst,
          r.sgst,
          r.cess,
          r.total,
        ]),
      });
    const yearControl = (
      <CustomSelect
        aria-label="Financial year"
        value={financialYear}
        onChange={(e) => {
          const next = e.target.value;
          setFinancialYear(next);
          const startYear = Number(next.slice(0, 4));
          setStart(`${startYear}-04-01`);
          setEnd(`${startYear + 1}-03-31`);
        }}
        className="h-9 rounded border border-[#dce2ea] bg-white px-3 text-[12px]"
      >
        <option>2023-2024</option>
        <option>2024-2025</option>
        <option>2025-2026</option>
        <option>2026-2027</option>
      </CustomSelect>
    );
    const gstToolbar = (
      <section className="flex min-h-[64px] shrink-0 flex-wrap items-center gap-3 border-b border-[#dce2e9] bg-white px-4 py-3">
        {gstr9 ? (
          <label className="flex items-center gap-2 text-[12px]">
            Financial Year {yearControl}
          </label>
        ) : (
          <>
            <CustomSelect
              aria-label="GST report period"
              value={period}
              onChange={(e) => setPeriodRange(e.target.value)}
              className="h-9 rounded-full bg-[#f3f5f8] px-3 text-[13px]"
            >
              <option>This Month</option>
              <option>Last Month</option>
              <option>This Year</option>
              <option>All Time</option>
              <option>Custom</option>
            </CustomSelect>
            <span className="flex h-8 items-center gap-2 rounded-full bg-[#f3f5f8] px-3 text-[12px]">
              <CalendarDays size={14} />
              {gstr2 ? (
                <>
                  <input
                    aria-label="GST report start month"
                    type="month"
                    value={start.slice(0, 7)}
                    onChange={(e) => {
                      if (e.target.value) {
                        const [y, m] = e.target.value.split("-").map(Number);
                        setStart(`${e.target.value}-01`);
                        setPeriod("Custom");
                      }
                    }}
                    className="w-[145px] bg-transparent outline-none"
                  />
                  <span>To</span>
                  <input
                    aria-label="GST report end month"
                    type="month"
                    value={end.slice(0, 7)}
                    onChange={(e) => {
                      if (e.target.value) {
                        const [y, m] = e.target.value.split("-").map(Number);
                        setEnd(
                          `${e.target.value}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`,
                        );
                        setPeriod("Custom");
                      }
                    }}
                    className="w-[145px] bg-transparent outline-none"
                  />
                </>
              ) : (
                <>
                  <input
                    aria-label="GST report start date"
                    type="date"
                    value={start}
                    onChange={(e) => {
                      setStart(e.target.value);
                      setPeriod("Custom");
                    }}
                    className="w-[112px] bg-transparent outline-none"
                  />
                  <span>To</span>
                  <input
                    aria-label="GST report end date"
                    type="date"
                    value={end}
                    onChange={(e) => {
                      setEnd(e.target.value);
                      setPeriod("Custom");
                    }}
                    className="w-[112px] bg-transparent outline-none"
                  />
                </>
              )}
            </span>
            {!gstr1 && (
              <CustomSelect
                aria-label="Firm"
                value={firmId}
                onChange={(e) => setFirmId(e.target.value)}
                className="h-9 min-w-[130px] rounded border border-[#bbb] bg-white px-3 text-[12px]"
              >
                <option value="all">ALL FIRMS</option>
                {firms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </CustomSelect>
            )}
          </>
        )}
        <div className="ml-auto flex items-center gap-4">
          <button
            type="button"
            title="Excel Report"
            onClick={gstExport}
            className="flex flex-col items-center gap-1 text-[#263445]"
          >
            <FileSpreadsheet size={19} />
            <span className="text-[10px]">Excel Report</span>
          </button>
          <button
            type="button"
            title="Print"
            onClick={() => window.print()}
            className="flex flex-col items-center gap-1 text-[#263445]"
          >
            <Printer size={19} />
            <span className="text-[10px]">Print</span>
          </button>
        </div>
      </section>
    );
    const gstr1Sections = gstSummaryRows;
    const selectedHsnRow = hsnSummary.find((row) => `${row.hsn}${row.type}` === expandedGstId);
    const selectedHsnItems = selectedHsnRow
      ? gstTransactions
          .filter(
            (invoice) =>
              invoice.type === selectedHsnRow.type &&
              (invoice.hsn === selectedHsnRow.hsn ||
                invoice.lines.some(
                  (line) =>
                    String(line.hsn || line.sac || invoice.hsn || "NA") === selectedHsnRow.hsn,
                )),
          )
          .flatMap((invoice) =>
            invoice.lines.length
              ? invoice.lines
                  .filter(
                    (line) =>
                      String(line.hsn || line.sac || invoice.hsn || "NA") === selectedHsnRow.hsn,
                  )
                  .map((line) => ({
                    name: String(line.name || line.itemName || invoice.party),
                    qty: num(line.qty ?? line.quantity),
                    total: num(
                      line.total ??
                        line.lineTotal ??
                        num(line.qty ?? line.quantity) * num(line.price ?? line.rate),
                    ),
                    taxable: num(line.taxableValue ?? line.subTotal ?? line.total),
                    igst: num(line.igst ?? line.igstAmount),
                    cgst: num(line.cgst ?? line.cgstAmount),
                    sgst: num(line.sgst ?? line.sgstAmount),
                    cess: num(line.cess ?? line.cessAmount),
                    additionalCess: num(line.additionalCess),
                    floodCess: num(line.floodCess),
                    otherTaxes: num(line.otherTaxes),
                  }))
              : [
                  {
                    name: invoice.party,
                    qty: 0,
                    total: invoice.total,
                    taxable: invoice.taxable,
                    igst: invoice.igst,
                    cgst: invoice.cgst,
                    sgst: invoice.sgst,
                    cess: invoice.cess,
                    additionalCess: 0,
                    floodCess: 0,
                    otherTaxes: 0,
                  },
                ],
          )
      : [];
    const gstr3Rows = [
      {
        title: "1. Details of outward supplies and inward supplies liable to reverse charge",
        rows: [
          {
            name: "Outward taxable supplies (other than zero rated, nil rated and exempted)",
            taxable: gstRows
              .filter((r) => r.type === "Sale" && !r.reverse)
              .reduce((s, r) => s + r.taxable, 0),
          },
          { name: "Outward taxable supplies (zero rated)", taxable: 0 },
          {
            name: "Other outward supplies (nil rated, exempted)",
            taxable: considerNonTax
              ? gstRows.filter((r) => r.tax === 0).reduce((s, r) => s + r.taxable, 0)
              : 0,
          },
          {
            name: "Inward supplies (liable to reverse charge)",
            taxable: gstRows
              .filter((r) => r.type === "Purchase" && r.reverse)
              .reduce((s, r) => s + r.taxable, 0),
          },
          { name: "Non-GST outward supplies", taxable: 0 },
        ],
      },
      {
        title:
          "2. Details of inter-State supplies made to unregistered persons, composition dealer and UIN holders",
        rows: [
          {
            name: "Supplies Made To Unregistered Persons",
            taxable: gstRows
              .filter((r) => r.type === "Sale" && r.gstin === "—")
              .reduce((s, r) => s + r.taxable, 0),
          },
          { name: "Supplies Made To Composition Taxable Persons", taxable: 0 },
          { name: "Supplies Made To UIN Holders", taxable: 0 },
        ],
      },
      {
        title: "3. Details of eligible Input Tax Credit",
        rows: [
          { name: "(A) ITC Available (whether in full or part)", taxable: 0 },
          { name: "(1) Import of goods", taxable: 0 },
          { name: "(2) Import of services", taxable: 0 },
          { name: "(3) Inward supplies liable to reverse charge", taxable: 0 },
          { name: "(4) Inward supplies from ISD", taxable: 0 },
          {
            name: "(5) All other ITC",
            taxable: gstRows.filter((r) => r.type === "Purchase").reduce((s, r) => s + r.tax, 0),
          },
          { name: "(D) Ineligible ITC", taxable: 0 },
        ],
      },
      {
        title: "4. Details of exempt, nil-rated and non-GST inward supplies",
        rows: [
          {
            name: "From a supplier under composition scheme, Exempt and Nil rated supply",
            taxable: 0,
          },
          { name: "Non GST supply", taxable: 0 },
        ],
      },
    ];
    const gstr9Parts = [
      {
        part: "Pt. I",
        title: "Basic Details",
        rows: [
          ["1", "Financial Year", financialYear],
          ["2", "GSTIN", ""],
          ["3A", "Legal Name", business?.name || ""],
          ["3B", "Trade Name (if any)", ""],
        ],
      },
      {
        part: "Pt. II",
        title: "Details Of Outward And Inward Supplies Declared During The Financial Year",
        rows: [
          ["4A", "Supplies made to un-registered persons (B2C)", 0],
          [
            "4B",
            "Supplies made to registered persons (B2B)",
            gstRows
              .filter((r) => r.type === "Sale" && r.gstin !== "—")
              .reduce((s, r) => s + r.taxable, 0),
          ],
          ["4C", "Zero rated supply (Export) on payment of tax", 0],
          ["4D", "Supplies to SEZs on payment of tax", 0],
          ["4E", "Deemed Exports", 0],
          ["4F", "Advances on which tax has been paid but invoice has not been issued", 0],
          ["4G", "Inward supplies on which tax is to be paid on reverse charge basis", 0],
          [
            "4N",
            "Supplies and advances on which tax is to be paid",
            gstRows.filter((r) => r.type === "Sale").reduce((s, r) => s + r.taxable, 0),
          ],
          ["5A", "Zero rated supply (Export) without payment of tax", 0],
          ["5D", "Exempted", 0],
          ["5E", "Nil Rated", 0],
          ["5F", "Non-GST Supply", 0],
          [
            "5N",
            "Total Turnover",
            gstRows.filter((r) => r.type === "Sale").reduce((s, r) => s + r.taxable, 0),
          ],
        ],
      },
      {
        part: "Pt. III",
        title: "Details Of ITC As Declared In Returns Filed During The Financial Year",
        rows: [
          [
            "6A",
            "Total amount of input tax credit availed through FORM GSTR-3B",
            gstRows.filter((r) => r.type === "Purchase").reduce((s, r) => s + r.tax, 0),
          ],
          [
            "6B",
            "Inward supplies (other than imports and inward supplies liable to reverse charge)",
            0,
          ],
          ["6C", "Inward supplies received from unregistered persons liable to reverse charge", 0],
          ["6D", "Inward supplies received from registered persons liable to reverse charge", 0],
          ["6E", "Import of goods (including supplies from SEZs)", 0],
          ["6F", "Import of services (excluding inward supplies from SEZs)", 0],
          ["6G", "Input Tax credit received from ISD", 0],
        ],
      },
      {
        part: "Pt. IV",
        title: "Details Of Tax Paid As Declared In Returns Filed During The Financial Year",
        rows: [
          ["9", "Integrated Tax", gstRows.reduce((s, r) => s + r.igst, 0)],
          ["9", "Central Tax", gstRows.reduce((s, r) => s + r.cgst, 0)],
          ["9", "State/ UT tax", gstRows.reduce((s, r) => s + r.sgst, 0)],
          ["9", "Cess", gstRows.reduce((s, r) => s + r.cess, 0)],
          ["10", "Supplies/tax declared through Amendments (+)", 0],
          ["11", "Supplies/tax reduced through Amendments (+)", 0],
        ],
      },
      {
        part: "Pt. V",
        title:
          "Particulars Of The Transactions For The Previous FY Declared In Returns Of April To September Of Current FY",
        rows: [
          ["10", "Supplies/tax declared through Amendments (+) (net of debit notes)", 0],
          ["11", "Supplies/tax reduced through Amendments (+) (net of credit notes)", 0],
          ["12", "ITC of the financial year reversed in the next financial year", 0],
          ["13", "ITC of the financial year availed in the next financial year", 0],
          ["14", "Differential Tax Paid On Account Of Declaration In 10 & 11 Above", 0],
        ],
      },
      {
        part: "Pt. VI",
        title: "Other Information",
        rows: [
          ["15A", "Total Refund claimed", 0],
          ["15B", "Total Refund sanctioned", 0],
          ["15C", "Total Refund rejected", 0],
          ["15D", "Total Refund pending", 0],
          ["16A", "Supplies received from composition taxpayers", 0],
          ["17", "HSN Wise Summary Of Outward Supplies", ""],
        ],
      },
    ];
    // Include the remaining standard annual-return tables so the report can be reviewed end-to-end.
    // Values absent from the local transaction model remain zero instead of being fabricated.
    gstr9Parts[1].rows.splice(
      7,
      0,
      ["4H", "Sub-total (A to G above)", 0],
      ["4I", "Credit Notes issued in respect of transactions specified in (B) to (E) above (-)", 0],
      ["4J", "Debit Notes issued in respect of transactions specified in (B) to (E) above (+)", 0],
      ["4K", "Supplies/tax declared through Amendments (+)", 0],
      ["4L", "Supplies/tax reduced through Amendments (-)", 0],
      ["4M", "Sub-total (I to L above)", 0],
      ["5B", "Supply to SEZs without payment of tax", 0],
      ["5C", "Supplies on which tax is to be paid by the recipient on reverse charge basis", 0],
      ["5G", "Sub-total (A to F above)", 0],
      ["5H", "Credit Notes issued in respect of transactions specified in A to F above (-)", 0],
      ["5I", "Debit Notes issued in respect of transactions specified in A to F above (+)", 0],
      ["5J", "Supplies declared through Amendments (+)", 0],
      ["5K", "Supplies reduced through Amendments (-)", 0],
      ["5L", "Sub-total (H to K above)", 0],
      ["5M", "Turnover on which tax is not to be paid (5G + 5L)", 0],
    );
    gstr9Parts[2].rows.push(
      ["6H", "ITC reclaimed under the provisions of the Act", 0],
      ["6I", "Sub-total (B to H above)", 0],
      ["6J", "Difference (I - A above)", 0],
      ["6K", "Transition credit through TRAN-I", 0],
      ["6L", "Transition credit through TRAN-II", 0],
      ["6M", "Any other ITC availed but not specified above", 0],
      ["6N", "Sub-total (K to M above)", 0],
      ["6O", "Total ITC availed (I + N above)", 0],
      ["7A", "As per Rule 37", 0],
      ["7A1", "As per Rule 37A", 0],
      ["7A2", "As per Rule 38", 0],
      ["7B", "As per Rule 39", 0],
      ["7C", "As per Rule 42", 0],
      ["7D", "As per Rule 43", 0],
      ["7E", "As per section 17(5)", 0],
      ["7F", "Reversal of TRAN-I credit", 0],
      ["7G", "Reversal of TRAN-II credit", 0],
      ["7H", "Other reversals (please specify)", 0],
      ["7I", "Total ITC Reversed (A to H above)", 0],
      ["7J", "Net ITC Available for Utilization (6O - 7I)", 0],
      ["8A", "ITC as per GSTR-2A (Table 3 & 5 thereof)", 0],
      ["8B", "ITC as per sum total of 6B and 6H above", 0],
      [
        "8C",
        "ITC on inward supplies received during the financial year but availed in next financial year",
        0,
      ],
      ["8D", "Difference [A - (B + C)]", 0],
      ["8E", "ITC available but not availed", 0],
      ["8F", "ITC available but ineligible", 0],
      ["8G", "IGST paid on import of goods", 0],
      ["8H", "IGST credit availed on import of goods", 0],
      ["8I", "Difference (G - H)", 0],
      ["8J", "ITC available but not availed on import of goods", 0],
      ["8K", "Total ITC to be lapsed in current financial year", 0],
    );
    gstr9Parts[3].rows.push(
      ["9", "Integrated Tax — Paid through cash", 0],
      ["9", "Integrated Tax — Paid through ITC", 0],
      ["9", "Central Tax — Paid through cash", 0],
      ["9", "Central Tax — Paid through ITC", 0],
      ["9", "State/ UT Tax — Paid through cash", 0],
      ["9", "State/ UT Tax — Paid through ITC", 0],
      ["9", "Cess — Paid through cash", 0],
      ["9", "Interest", 0],
      ["9", "Late fee / Penalty / Other", 0],
    );
    gstr9Parts[5].rows.push(
      ["15E", "Total demand of taxes", 0],
      ["15F", "Total taxes paid in respect of E above", 0],
      ["15G", "Total demands pending out of E above", 0],
      ["16B", "Deemed supply under section 143", 0],
      ["16C", "Goods sent on approval basis but not returned", 0],
      ["18", "HSN Wise Summary Of Inward Supplies", ""],
      ["19", "Late Fee Payable And Paid", 0],
    );
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#eef0f4] text-[#202b38]">
        {gstr1 && (
          <div className="flex min-h-[56px] shrink-0 items-center gap-5 bg-white px-4 text-[12px]">
            <h1 className="mr-auto text-[18px] font-semibold">GSTR1</h1>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={removeEInvoice}
                onChange={(e) => setRemoveEInvoice(e.target.checked)}
                className="h-4 w-4 accent-[#47698c]"
              />
              Remove e-invoice txn from report
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={considerNonTax}
                onChange={(e) => setConsiderNonTax(e.target.checked)}
                className="h-4 w-4 accent-[#47698c]"
              />
              Consider non-tax as exempted
            </label>
            <span className="rounded bg-[#ed5065] px-1 text-white">▶</span>
          </div>
        )}
        {gstr2 && (
          <header className="flex h-[48px] shrink-0 items-center bg-white px-5 text-[14px] font-semibold">
            GST2 REPORT
          </header>
        )}
        {gstToolbar}
        {gstr1 && (
          <>
            {Boolean(settings.showGstr1Errors) && (
              <section className="mx-1 mt-1 flex min-h-[68px] shrink-0 items-center gap-3 border border-[#e0e3e8] bg-white px-4 text-[13px]">
                <b>GSTR Errors:</b>
                {(["Business", "Item", "Party", "Invoice"] as const).map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setGstErrorDialog(label)}
                    className="rounded-full border border-[#adb3c3] px-4 py-2 text-[#17294d] hover:bg-[#f4f8fc]"
                  >
                    {label}{" "}
                    <span
                      className={`ml-1 inline-grid h-4 min-w-4 place-items-center rounded-full ${gstErrorCounts[label] ? "bg-[#ef3755] text-white" : "bg-[#e8fff6] text-[#0db68c]"}`}
                    >
                      {gstErrorCounts[label] || "✓"}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setGstErrorDialog("All")}
                  className="ml-auto text-[#47698c]"
                >
                  See All Errors　›
                </button>
              </section>
            )}
            <section className="m-1 min-h-0 flex-1 overflow-hidden border border-[#e0e3e8] bg-white">
              <div className="flex h-[58px] shrink-0 items-center justify-between border-b px-3">
                <h2 className="text-[15px] font-semibold">
                  {gstTableView === "Summary view" ? "Summary table" : "Transaction table"}
                </h2>
                <div className="flex overflow-hidden rounded-full border text-[12px]">
                  {(["Summary view", "Transaction view"] as const).map((view) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setGstTableView(view)}
                      className={`px-4 py-2 ${gstTableView === view ? "bg-[#e4f1ff] text-[#496b9b]" : "bg-white text-[#9098aa]"}`}
                    >
                      {view}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-[calc(100%-58px)] overflow-auto">
                <table className="w-full min-w-[1050px] border-collapse text-[12px]">
                  <thead className="sticky top-0 bg-[#f8f8f9] text-[#64748b]">
                    <tr>
                      {(gstTableView === "Summary view"
                        ? [
                            "Section",
                            "No. of Records",
                            "Total Taxable Value",
                            "Total Integrated Value",
                            "Total Central Tax Value",
                            "Total State/UT Tax Value",
                            "Total Cess",
                          ]
                        : [
                            "Date",
                            "Invoice No.",
                            "Party Name",
                            "GSTIN",
                            "Taxable Value",
                            "IGST",
                            "CGST",
                            "SGST",
                            "Cess",
                            "Total Value",
                          ]
                      ).map((h) => (
                        <th
                          key={h}
                          className="border-b border-r px-3 py-3 text-right first:text-left"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {gstTableView === "Summary view"
                      ? gstr1Sections.map((r) => (
                          <tr key={r.section} className="h-[50px] even:bg-[#f3f5f8]">
                            <td className="border-r px-3">{r.section}</td>
                            <td className="border-r px-3 text-right">{r.count}</td>
                            {[r.taxable, r.igst, r.cgst, r.sgst, r.cess].map((value, i) => (
                              <td key={i} className="border-r px-3 text-right">
                                {value
                                  ? money(value)
                                  : i > 1 &&
                                      ["B2C (L) (5A,5B)", "CDNUR (9B)", "Export (6)"].includes(
                                        r.section,
                                      )
                                    ? "–"
                                    : num(value).toFixed(2)}
                              </td>
                            ))}
                          </tr>
                        ))
                      : gstRows.map((r) => (
                          <tr key={r.id} className="h-[42px] even:bg-[#f3f5f8]">
                            <td className="border-r px-3">{displayDate(r.date)}</td>
                            <td className="border-r px-3">{r.invoice}</td>
                            <td className="border-r px-3">{r.party}</td>
                            <td className="border-r px-3">{r.gstin}</td>
                            {[r.taxable, r.igst, r.cgst, r.sgst, r.cess, r.total].map((v, i) => (
                              <td key={i} className="border-r px-3 text-right">
                                {money(v)}
                              </td>
                            ))}
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        {gstr2 && (
          <div className="min-h-0 flex-1 overflow-auto bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-[11px]">
              <input
                type="checkbox"
                checked={considerNonTax}
                onChange={(e) => setConsiderNonTax(e.target.checked)}
              />
              CONSIDER NON-TAX AS EXEMPTED
            </div>
            <table
              className={`w-full border-collapse text-[12px] ${showWorkingTrialBalance ? "min-w-[1050px]" : "min-w-[760px]"}`}
            >
              <thead className="bg-[#f7f7f7] text-[#66758a]">
                <tr>
                  {[
                    "GSTIN/UIN",
                    "Party Name",
                    "Bill Details No.",
                    "Date",
                    "Value",
                    "Rate",
                    "Cess Rate",
                    "Taxable Value",
                    "Reverse Charge",
                  ].map((h) => (
                    <th key={h} className="h-[68px] border-b border-r px-2 text-left">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gstRows.map((r) => (
                  <tr key={r.id} className="h-[42px] even:bg-[#f3f5f8]">
                    <td className="px-2">{r.gstin}</td>
                    <td className="px-2">{r.party}</td>
                    <td className="px-2">{r.invoice}</td>
                    <td className="px-2">{displayDate(r.date)}</td>
                    <td className="px-2 text-right">{money(r.total)}</td>
                    <td className="px-2 text-right">{r.rate || "—"}</td>
                    <td className="px-2 text-right">—</td>
                    <td className="px-2 text-right">{money(r.taxable)}</td>
                    <td className="px-2 text-center">{r.reverse ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {gstr3 && (
          <div className="min-h-0 flex-1 overflow-auto bg-white px-5 py-4">
            <div className="mb-4 flex justify-end text-[11px]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={considerNonTax}
                  onChange={(e) => setConsiderNonTax(e.target.checked)}
                />
                CONSIDER NON-TAX AS EXEMPTED
              </label>
            </div>
            <h1 className="mb-5 text-[14px] font-semibold">GSTR3 REPORT</h1>
            {gstr3Rows.map((section) => (
              <section key={section.title} className="mb-12">
                <h2 className="mb-3 text-[15px] text-[#294d7b]">{section.title}</h2>
                <table className="w-full min-w-[900px] border-collapse text-[12px]">
                  <thead className="bg-[#d4d4d4] text-[#66758a]">
                    <tr>
                      <th className="px-2 py-3 text-left">Nature Of Supplies</th>
                      {[
                        "Total Taxable Value",
                        "Integrated Tax",
                        "Central Tax",
                        "State/UT Tax",
                        "Cess",
                      ].map((h) => (
                        <th key={h} className="px-2 py-3 text-right">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.rows.map((row) => (
                      <tr key={row.name} className="h-[34px] even:bg-[#f7f7f7]">
                        <td className="px-2">{row.name}</td>
                        {[row.taxable, 0, 0, 0, 0].map((v, i) => (
                          <td key={i} className="border-l border-[#bbb] px-2 text-right">
                            {num(v).toLocaleString("en-IN")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        )}
        {gstr9 && (
          <div className="min-h-0 flex-1 overflow-auto bg-white px-5 py-3">
            <h1 className="mb-4 text-[14px] font-semibold">GSTR9 REPORT</h1>
            <label className="mb-4 flex justify-end items-center gap-2 text-[10px]">
              <input
                type="checkbox"
                checked={considerNonTax}
                onChange={(e) => setConsiderNonTax(e.target.checked)}
              />
              CONSIDER NON-TAX AS EXEMPTED
            </label>
            {gstr9Parts.map((part) => (
              <section key={part.part} className="mb-14">
                <div className="flex h-[34px] items-center justify-between bg-[#aaa] px-4 text-[12px] text-[#64748b]">
                  <span>{part.part}</span>
                  <span>{part.title}</span>
                </div>
                <table className="w-full border-collapse text-[11px]">
                  <thead className="bg-[#f3f5f8]">
                    <tr>
                      <th className="w-[70px] border px-2 py-2">Pt.</th>
                      <th className="border px-2 py-2 text-center">
                        {part.part === "Pt. I" ? "Basic Details" : "Description"}
                      </th>
                      <th colSpan={4} className="border px-2 py-2 text-center">
                        {part.part === "Pt. I" ? "" : "Amount in Rupees"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {part.rows.map(([code, label, value], i) => (
                      <tr key={`${code}-${i}`} className="min-h-[36px] even:bg-[#f7f7f7]">
                        <td className="border px-2 py-2 text-center">{code}</td>
                        <td className="border px-2 py-2">{label}</td>
                        <td colSpan={4} className="border px-2 py-2 text-right">
                          {typeof value === "number" ? money(value) : value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
            {(
              [
                [
                  "17",
                  "HSN Wise Summary Of Outward Supplies",
                  hsnSummary.filter((r) => r.type === "Sale"),
                ],
                [
                  "18",
                  "HSN Wise Summary Of Inward Supplies",
                  hsnSummary.filter((r) => r.type === "Purchase"),
                ],
              ] as const
            ).map(([part, title, rows]) => (
              <section key={part} className="mb-12">
                <div className="bg-[#aaa] px-4 py-3 text-center text-[12px] text-[#64748b]">
                  {part}　{title}
                </div>
                <table className="w-full border-collapse text-[11px]">
                  <thead className="bg-[#f3f5f8]">
                    <tr>
                      {[
                        "HSN Code",
                        "UQC",
                        "Total Quantity",
                        "Taxable Value",
                        "Rate of Tax",
                        "Central Tax",
                        "State/UT Tax",
                        "Integrated Tax",
                        "Cess",
                      ].map((h) => (
                        <th key={h} className="border px-2 py-2 text-center">
                          {h}
                        </th>
                      ))}
                    </tr>
                    <tr>
                      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((h) => (
                        <th key={h} className="border px-2 py-2 font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr
                        key={`${r.hsn}-${i}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setExpandedGstId(`${r.hsn}${r.type}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ")
                            setExpandedGstId(`${r.hsn}${r.type}`);
                        }}
                        className="h-9 cursor-pointer even:bg-[#f7f7f7] hover:bg-[#d9edf8]"
                      >
                        <td className="border px-2">{r.hsn}</td>
                        <td className="border px-2 text-center">—</td>
                        <td className="border px-2 text-right">{r.qty}</td>
                        <td className="border px-2 text-right">{money(r.taxable)}</td>
                        <td className="border px-2 text-right">—</td>
                        {[r.cgst, r.sgst, r.igst, r.cess].map((v, j) => (
                          <td key={j} className="border px-2 text-right">
                            {money(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        )}
        {(isHsn || isSac) && (
          <section className="m-2 min-h-0 flex-1 overflow-hidden border border-[#e0e3e8] bg-white">
            <div className="flex h-[48px] items-center justify-between px-3">
              <h1 className="text-[13px] font-semibold">
                {isHsn ? "SALE SUMMARY BY HSN" : "SAC REPORT"}
              </h1>
              <input
                aria-label="Search HSN or SAC"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="⌕"
                className="h-8 w-[220px] border px-2"
              />
            </div>
            <div className="h-[calc(100%-92px)] overflow-auto">
              <table className="w-full min-w-[1150px] border-collapse text-[12px]">
                <thead className="sticky top-0 bg-[#f7f7f7] text-[#68758a]">
                  <tr>
                    {(isHsn
                      ? [
                          "#",
                          "HSN",
                          "Total Value",
                          "Taxable Value",
                          "IGST Amount",
                          "CGST Amount",
                          "SGST Amount",
                          "Add. Cess",
                        ]
                      : [
                          "#",
                          "SAC",
                          "Invoice Type",
                          "Total Value",
                          "Taxable Value",
                          "IGST Amount",
                          "CGST Amount",
                          "SGST Amount",
                          "Add. Cess",
                        ]
                    ).map((h) => (
                      <th key={h} className="h-[42px] border-b border-r px-2 text-left">
                        {h}
                        <Filter size={12} className="float-right" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hsnSummary.map((row, i) => (
                    <tr
                      key={`${row.hsn}-${row.type}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setExpandedGstId(`${row.hsn}${row.type}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ")
                          setExpandedGstId(`${row.hsn}${row.type}`);
                      }}
                      className="h-[40px] cursor-pointer even:bg-[#f3f5f8] hover:bg-[#eef3f8]"
                    >
                      <td className="w-8 px-2">
                        <ChevronRight size={14} className="inline" /> {i + 1}
                      </td>
                      <td className="px-2">{row.hsn}</td>
                      {!isHsn && <td className="px-2">{row.type}</td>}
                      <td className="px-2 text-right">{money(row.total)}</td>
                      <td className="px-2 text-right">{money(row.taxable)}</td>
                      {[row.igst, row.cgst, row.sgst, row.cess].map((v, j) => (
                        <td key={j} className="px-2 text-right">
                          {v ? money(v) : "---"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="flex h-[44px] items-center justify-between border-t px-3 text-[13px]">
              Total Value:{" "}
              <b className="text-[#166534]">{money(hsnSummary.reduce((s, r) => s + r.total, 0))}</b>
              <span>Total Items: {hsnSummary.length}</span>
            </footer>
          </section>
        )}
        {selectedHsnRow && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setExpandedGstId("");
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="hsn-detail-title"
              className="flex max-h-[82vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-md bg-white text-[#333] shadow-2xl"
            >
              <header className="flex h-[58px] shrink-0 items-center border-b px-4">
                <h2 id="hsn-detail-title" className="text-[16px] font-semibold">
                  HSN/SAC Code - {selectedHsnRow.hsn}
                </h2>
                <button
                  type="button"
                  aria-label="Close details"
                  onClick={() => setExpandedGstId("")}
                  className="ml-auto text-[30px] leading-none text-[#6d7890]"
                >
                  ×
                </button>
              </header>
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-[1050px] border-collapse text-[12px]">
                  <thead className="sticky top-0 bg-[#f3f5f8] text-[11px] font-semibold text-[#777]">
                    <tr>
                      {[
                        "ITEM NAME",
                        "TOTAL QTY",
                        "TOTAL VALUE",
                        "TAXABLE VALUE",
                        "IGST",
                        "CGST",
                        "SGST",
                        "CESS",
                        "ADD. CESS",
                        "FLOOD CESS",
                        "OTHER TAXES",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="h-[34px] border-r border-[#e1e1e1] px-2 text-left"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedHsnItems.map((item, index) => (
                      <tr key={`${item.name}-${index}`} className="h-[36px] even:bg-[#f3f5f8]">
                        <td className="border-r px-3">{item.name}</td>
                        <td className="border-r px-2">{item.qty}</td>
                        {[
                          item.total,
                          item.taxable,
                          item.igst,
                          item.cgst,
                          item.sgst,
                          item.cess,
                          item.additionalCess,
                          item.floodCess,
                          item.otherTaxes,
                        ].map((value, i) => (
                          <td key={i} className="border-r px-2 text-right">
                            {money(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex h-[50px] shrink-0 items-center border-t px-4 text-[14px]">
                Total Value:{" "}
                <b className="ml-2 text-[#166534]">
                  {money(selectedHsnItems.reduce((sum, item) => sum + item.total, 0))}
                </b>
                <span className="ml-auto">
                  Total Count: <b>{selectedHsnItems.length}</b>
                </span>
              </footer>
            </section>
          </div>
        )}
        {gstErrorDialog && (
          <div className="fixed inset-0 z-[110] flex flex-col bg-white text-[#18304f]">
            <header className="flex h-[58px] shrink-0 items-center gap-3 border-b border-[#d7e1ec] px-5">
              <button
                type="button"
                aria-label="Back to GSTR1"
                onClick={() => setGstErrorDialog("")}
                className="text-[24px] leading-none"
              >
                ‹
              </button>
              <h2 className="text-[15px] font-semibold">GSTR1 Error Review</h2>
            </header>
            <div className="flex min-h-0 flex-1">
              <aside className="w-[254px] shrink-0 border-r-[3px] border-[#cbd8e5] bg-white">
                <div className="flex h-[38px] items-center justify-between px-4 text-[13px]">
                  <span>Total Errors</span>
                  <span className="rounded-full bg-[#ffd9df] px-3 text-[12px] text-[#e33c53]">
                    {Object.values(gstErrorCounts).reduce((sum, count) => sum + count, 0)}
                  </span>
                </div>
                {(["Business", "Item", "Party", "Invoice"] as const).map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setGstErrorDialog(category)}
                    className={`flex h-[57px] w-full items-center justify-between border-l-[3px] px-3 text-left text-[13px] ${gstErrorDialog === category ? "border-[#47698c] bg-[#e3f1ff]" : "border-transparent bg-white hover:bg-slate-50"}`}
                  >
                    <span>
                      {category === "Business" ? "Business Details" : `${category} Errors`}
                    </span>
                    <span
                      className={gstErrorCounts[category] ? "text-[#e33c53]" : "text-[#12a778]"}
                    >
                      {gstErrorCounts[category]}
                    </span>
                  </button>
                ))}
              </aside>
              <main className="min-w-0 flex-1 overflow-auto">
                <h1 className="flex h-[68px] items-center border-b border-[#d7e1ec] px-4 text-[15px] font-semibold">
                  {gstErrorDialog === "Business" || gstErrorDialog === "All"
                    ? "Business Details"
                    : `${gstErrorDialog} Errors`}
                </h1>
                {gstErrorDialog === "Business" || gstErrorDialog === "All" ? (
                  <div className="p-4">
                    <label className="mb-1 block text-[12px] text-[#64748b]">Turnover</label>
                    <CustomSelect
                      value={gstTurnover}
                      onChange={(e) => {
                        setGstReviewSaved(false);
                        setGstTurnover(e.target.value);
                      }}
                      className={`mb-1 h-[40px] w-[300px] rounded-lg border bg-white px-3 text-[13px] ${gstTurnover ? "border-[#ccd4df]" : "border-[#ff5366]"}`}
                    >
                      <option value="">Select turnover</option>
                      <option value="less-than-5-crore">Less than 5 Crore</option>
                      <option value="more-than-5-crore">More than 5 Crore</option>
                    </CustomSelect>
                    {!gstTurnover && (
                      <p className="mb-6 text-[12px] text-[#ff445c]">ⓘ Turnover Range is Empty</p>
                    )}
                    <h3 className="mb-4 mt-5 text-[13px] font-semibold">All Firms:</h3>
                    {reviewFirms.map((firm, index) => (
                      <section
                        key={firm.id || firm.name}
                        className="mb-4 rounded-xl bg-[#f7f7fa] p-5"
                      >
                        <h3 className="mb-5 text-[13px] font-semibold">{firm.name}</h3>
                        <div className="grid max-w-[680px] grid-cols-1 gap-8 sm:grid-cols-2">
                          <label className="text-[12px] text-[#64748b]">
                            GSTIN
                            <input
                              value={firm.gstin || ""}
                              onChange={(e) =>
                                updateReviewFirm(index, "gstin", e.target.value.toUpperCase())
                              }
                              className={`mt-2 h-[38px] w-full rounded-lg border bg-white px-3 text-[13px] text-[#18304f] ${firm.gstin && isValidGstin(firm.gstin) && !gstinStateMismatch(firm.gstin, firm.stateCode) ? "border-[#cbd4df]" : "border-[#ff5366]"}`}
                              placeholder="Enter GSTIN"
                            />
                            {!firm.gstin ? (
                              <span className="mt-1 block text-[12px] text-[#ff445c]">
                                ⓘ GSTIN No. is missing
                              </span>
                            ) : !isValidGstin(firm.gstin) ? (
                              <span className="mt-1 block text-[12px] text-[#ff445c]">
                                ⓘ GSTIN must be 15 characters
                              </span>
                            ) : gstinStateMismatch(firm.gstin, firm.stateCode) ? (
                              <span className="mt-1 block text-[12px] text-[#ff445c]">
                                ⓘ GSTIN state code {firm.gstin.slice(0, 2)} does not match{" "}
                                {firm.stateCode}
                              </span>
                            ) : null}
                          </label>
                          <label className="text-[12px] text-[#64748b]">
                            State
                            <CustomSelect
                              value={firm.stateCode || ""}
                              onChange={(e) => updateReviewFirm(index, "stateCode", e.target.value)}
                              className={`mt-2 h-[38px] w-full rounded-lg border bg-white px-3 text-[13px] text-[#18304f] ${firm.stateCode ? "border-[#cbd4df]" : "border-[#ff5366]"}`}
                            >
                              <option value="">Select state</option>
                              {[
                                "Andaman & Nicobar Islands",
                                "Andhra Pradesh",
                                "Arunachal Pradesh",
                                "Assam",
                                "Bihar",
                                "Chandigarh",
                                "Chhattisgarh",
                                "Dadra & Nagar Haveli and Daman & Diu",
                                "Delhi",
                                "Goa",
                                "Gujarat",
                                "Haryana",
                                "Himachal Pradesh",
                                "Jammu & Kashmir",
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
                              ].map((state) => (
                                <option key={state} value={state}>
                                  {state}
                                </option>
                              ))}
                            </CustomSelect>
                            {!firm.stateCode && (
                              <span className="mt-1 block text-[12px] text-[#ff445c]">
                                ⓘ State is missing
                              </span>
                            )}
                          </label>
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="p-4">
                    {gstValidationErrors[gstErrorDialog].length ? (
                      <table className="w-full border-collapse text-[12px]">
                        <thead className="bg-[#f3f5f8] text-left text-[#64748b]">
                          <tr>
                            <th className="border px-3 py-3">Record</th>
                            <th className="border px-3 py-3">Issue</th>
                            <th className="border px-3 py-3">What to fix</th>
                          </tr>
                        </thead>
                        <tbody>
                          {gstValidationErrors[gstErrorDialog].map((item, i) => (
                            <tr key={`${item.ref}-${i}`} className="even:bg-[#f3f5f8]">
                              <td className="border px-3 py-3">{item.ref}</td>
                              <td className="border px-3 py-3 text-[#f04458]">{item.issue}</td>
                              <td className="border px-3 py-3">{item.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="rounded bg-emerald-50 px-3 py-3 text-[13px] text-emerald-700">
                        No errors found.
                      </p>
                    )}
                  </div>
                )}
              </main>
            </div>
            <footer className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-t border-[#d7e1ec] bg-white px-4">
              <span className="text-[12px] text-emerald-700">
                {gstReviewSaved
                  ? Object.values(gstErrorCounts).reduce((sum, count) => sum + count, 0) === 0
                    ? "Saved — all errors cleared."
                    : `Saved — ${Object.values(gstErrorCounts).reduce((sum, count) => sum + count, 0)} error remains: ${gstValidationErrors.Business[0]?.issue || gstValidationErrors.Item[0]?.issue || gstValidationErrors.Party[0]?.issue || gstValidationErrors.Invoice[0]?.issue || "Please review the report."}`
                  : ""}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setGstTurnover(window.localStorage.getItem("vyaparflow-gstr1-turnover") || "");
                    const response = await fetch("/api/v1/businesses");
                    const result = await response.json();
                    if (response.ok) setBusiness(result.data?.[0] || null);
                    setGstErrorDialog("");
                  }}
                  className="h-[42px] rounded-full border border-[#d8dee7] px-5 text-[13px] text-[#69758b]"
                >
                  Discard
                </button>
                <button
                  type="button"
                  disabled={savingGstReview}
                  onClick={saveGstErrorReview}
                  className="h-[42px] rounded-full bg-[#f04467] px-5 text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {savingGstReview ? "Saving…" : "Save"}
                </button>
              </div>
            </footer>
            {error && (
              <div
                role="alert"
                className="absolute bottom-[76px] right-5 rounded bg-rose-50 px-4 py-2 text-[12px] text-rose-700"
              >
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const itemReportNames = [
    "Stock summary",
    "Item Wise Profit And Loss",
    "Item Category Wise Profit And Loss",
    "Low Stock Summary",
    "Stock Detail",
    "Item Detail",
    "Sale/ Purchase Report By Item Category",
    "Stock Summary Report By Item Category",
    "Item Wise Discount",
  ];
  const itemRecords = records.filter((record) => record.resource === "items");
  const itemSales = records
    .filter(
      (record) =>
        record.resource === "sale-invoices" &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) >= start) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) <= end) &&
        (firmId === "all" || record.firmId === firmId) &&
        (reportName !== "Item Wise Discount" ||
          selectedParty === "all" ||
          String(record.payload.party || record.payload.partyName || "") === selectedParty),
    )
    .flatMap((record) => {
      const p = record.payload;
      const lines = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [];
      return lines.map((line, index) => {
        const name = String(line.name || line.itemName || "Item");
        const qty = num(line.qty ?? line.quantity);
        const rate = num(line.price ?? line.rate ?? line.amount);
        const gross = num(line.subTotal ?? line.grossAmount ?? qty * rate);
        const discount =
          num(line.discountAmount ?? line.discount) + (gross * num(line.discountPercent)) / 100;
        const net = num(line.total ?? line.lineTotal ?? gross - discount);
        const catalog = itemRecords.find(
          (item) =>
            item.title.toLowerCase() === name.toLowerCase() ||
            String(item.payload.name || "").toLowerCase() === name.toLowerCase(),
        );
        return {
          id: `${record.id}-${index}`,
          invoice: String(p.invoiceNo || p.invoiceNumber || p.referenceNo || record.title),
          date: String(p.date || record.createdAt || "").slice(0, 10),
          itemId: catalog?.id || name,
          name,
          category: String(
            line.category ||
              catalog?.payload.category ||
              catalog?.payload.categoryName ||
              "Uncategorized",
          ),
          code: String(
            line.itemCode || line.code || catalog?.payload.itemCode || catalog?.payload.code || "—",
          ),
          qty,
          rate,
          gross,
          discount,
          discountPercent: gross ? (discount / gross) * 100 : 0,
          net,
          party: String(p.party || p.partyName || "—"),
        };
      });
    });
  const itemPurchases = records
    .filter(
      (record) =>
        record.resource === "purchase-bills" &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) >= start) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) <= end) &&
        (firmId === "all" || record.firmId === firmId),
    )
    .flatMap((record) => {
      const p = record.payload;
      const lines = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [];
      return lines.map((line) => {
        const name = String(line.name || line.itemName || "Item");
        const qty = num(line.qty ?? line.quantity);
        const rate = num(line.price ?? line.rate ?? line.amount);
        const catalog = itemRecords.find(
          (item) =>
            item.title.toLowerCase() === name.toLowerCase() ||
            String(item.payload.name || "").toLowerCase() === name.toLowerCase(),
        );
        return {
          itemId: catalog?.id || name,
          name,
          qty,
          amount: num(line.total ?? line.lineTotal ?? qty * rate),
          category: String(
            line.category ||
              catalog?.payload.category ||
              catalog?.payload.categoryName ||
              "Uncategorized",
          ),
        };
      });
    });
  const allItemNames = new Set([
    ...itemRecords.map((item) => item.title || String(item.payload.name || "Item")),
    ...itemSales.map((line) => line.name),
    ...itemPurchases.map((line) => line.name),
  ]);
  const itemCategories = [
    ...new Set([
      ...itemRecords.map((item) =>
        String(item.payload.category || item.payload.categoryName || "Uncategorized"),
      ),
      ...itemSales.map((line) => line.category),
    ]),
  ].sort();
  const stockReports = [...allItemNames]
    .map((name) => {
      const catalog = itemRecords.find(
        (item) =>
          (item.title || String(item.payload.name || "")).toLowerCase() === name.toLowerCase(),
      );
      const id = catalog?.id || name;
      const p = catalog?.payload || {};
      const saleLines = itemSales.filter((line) => line.name.toLowerCase() === name.toLowerCase());
      const purchaseLines = itemPurchases.filter(
        (line) => line.name.toLowerCase() === name.toLowerCase(),
      );
      const stock = num(
        stockByItem[id] ?? p.currentStock ?? p.stock ?? p.quantity ?? p.openingStock,
      );
      const reserved = num(p.reservedQty ?? p.reservedQuantity);
      const salePrice = num(p.salePrice ?? p.sellingPrice);
      const purchasePrice = num(p.purchasePrice ?? p.purchaseRate ?? p.costPrice);
      const opening = num(p.openingStock ?? p.openingQuantity);
      const sold = saleLines.reduce((s, line) => s + line.qty, 0);
      const bought = purchaseLines.reduce((s, line) => s + line.qty, 0);
      const saleAmount = saleLines.reduce((s, line) => s + line.net, 0);
      const purchaseAmount = purchaseLines.reduce((s, line) => s + line.amount, 0);
      const closing = stockByItem[id] != null ? num(stockByItem[id]) : opening + bought - sold;
      return {
        id,
        name,
        category: String(
          p.category ||
            p.categoryName ||
            saleLines[0]?.category ||
            purchaseLines[0]?.category ||
            "Uncategorized",
        ),
        code: String(p.itemCode || p.code || "—"),
        minimum: num(p.minimumStock ?? p.minStock ?? p.minimumStockQty),
        salePrice,
        purchasePrice,
        stock,
        reserved,
        opening,
        sold,
        bought,
        saleAmount,
        purchaseAmount,
        closing,
        stockValue: closing * purchasePrice,
        saleLines,
      };
    })
    .filter((row) => itemCategoryFilter === "all" || row.category === itemCategoryFilter)
    .filter((row) => row.name.toLowerCase().includes(itemNameFilter.toLowerCase()));
  const discountRows = stockReports
    .map((row) => ({
      ...row,
      saleLines: itemSales.filter((line) => line.name.toLowerCase() === row.name.toLowerCase()),
      discount: itemSales
        .filter((line) => line.name.toLowerCase() === row.name.toLowerCase())
        .reduce((sum, line) => sum + line.discount, 0),
      gross: itemSales
        .filter((line) => line.name.toLowerCase() === row.name.toLowerCase())
        .reduce((sum, line) => sum + line.gross, 0),
      net: itemSales
        .filter((line) => line.name.toLowerCase() === row.name.toLowerCase())
        .reduce((sum, line) => sum + line.net, 0),
      qty: itemSales
        .filter((line) => line.name.toLowerCase() === row.name.toLowerCase())
        .reduce((sum, line) => sum + line.qty, 0),
    }))
    .filter((row) => !itemsHavingSale || row.qty > 0);

  if (reportName === "Profit And Loss")
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center justify-between px-1 pb-3">
          <div>
            <h1 className="m-0 text-lg font-semibold">Profit And Loss</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Profit And Loss</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Excel Report"
              onClick={exportProfitLoss}
              className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
            >
              <FileSpreadsheet size={15} />
            </button>
            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded border border-[#dce2ea] bg-white text-[#47698c]"
            >
              <Printer size={15} />
            </button>
          </div>
        </header>
        <div className="mb-3 flex min-h-[46px] shrink-0 items-center rounded-md border border-[#dce2ea] bg-white px-3">
          <div className="flex h-8 items-center gap-2 rounded border border-[#dce2ea] px-3 text-sm">
            <label className="flex items-center gap-2">
              From
              <input
                aria-label="Profit and loss start date"
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-[120px] outline-none"
              />
            </label>
            <label className="flex items-center gap-2">
              To
              <input
                aria-label="Profit and loss end date"
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-[120px] outline-none"
              />
            </label>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-[#dce2ea] bg-white px-4 pb-4">
          <div className="mb-3 flex min-h-[18px] items-center border-b border-[#e2e8f0] text-sm">
            <span className="sr-only">{profitLossView}</span>
            {profitLossView === "Accounting" &&
              (allProfitLossExpanded ? (
                <button
                  type="button"
                  onClick={() => setExpandedProfitLoss(new Set())}
                  className="ml-auto text-[12px] text-[#47698c]"
                >
                  ⌃ Collapse all accounts
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedProfitLoss(new Set(allProfitLossIds(displayedProfitLoss)))
                  }
                  className="ml-auto text-[12px] text-[#47698c]"
                >
                  ⌄ Expand all accounts
                </button>
              ))}
          </div>
          <div className="flex h-[36px] items-center border-y border-[#dce2ea] bg-[#f3f5f8] px-3 text-xs font-medium text-[#475569]">
            <span>Particulars</span>
            <span className="ml-auto w-[180px] pr-1 text-right">Amount</span>
          </div>
          {loading ? (
            <p className="py-16 text-center text-sm text-[#64748b]">
              Loading profit and loss report…
            </p>
          ) : error ? (
            <p role="alert" className="py-10 text-center text-sm text-rose-700">
              {error}
            </p>
          ) : (
            renderProfitLossNodes(displayedProfitLoss)
          )}
        </div>
      </div>
    );

  if (reportName === "Day book")
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center justify-between px-1 pb-1">
          <div>
            <h1 className="m-0 text-lg font-semibold">Day Book</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Day Book</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
            >
              <FileSpreadsheet size={16} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
              aria-label="Print report"
            >
              <Printer size={17} />
            </button>
          </div>
        </header>
        <section className="flex min-h-[66px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-4 py-3 shadow-sm">
          <label className="flex h-9 items-center gap-2 text-sm font-medium text-[#334155]">
            <span>Date Filter</span>
            <input
              aria-label="Day book date"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setEnd(e.target.value);
              }}
              className="h-9 w-[150px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
            />
          </label>
          <CustomSelect
            aria-label="Firm"
            value={firmId}
            onChange={(e) => setFirmId(e.target.value)}
            className="h-9 w-[200px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm text-[#202b38] outline-none focus:border-[#47698c]"
          >
            <option value="all">All Firms</option>
            {firms.map((firm) => (
              <option key={firm.id} value={firm.id}>
                {firm.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            aria-label="User"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="h-9 min-w-[145px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm text-[#202b38] outline-none focus:border-[#47698c]"
          >
            <option value="all">All Users</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </CustomSelect>
        </section>
        <section className="grid shrink-0 grid-cols-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm sm:grid-cols-3">
          <div className="border-b border-[#dce2ea] p-4 sm:border-b-0 sm:border-r">
            <p className="m-0 text-sm text-[#64748b]">Total Money-In</p>
            <b className="mt-1 block text-lg">{money(moneyIn)}</b>
          </div>
          <div className="border-b border-[#dce2ea] p-4 sm:border-b-0 sm:border-r">
            <p className="m-0 text-sm text-[#64748b]">Total Money-Out</p>
            <b className="mt-1 block text-lg">{money(moneyOut)}</b>
          </div>
          <div className="p-4">
            <p className="m-0 text-sm text-[#64748b]">Closing Cash-in Hand</p>
            <b className="mt-1 block text-lg">{money(moneyIn - moneyOut)}</b>
          </div>
        </section>
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
          <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#dce2ea] px-4">
            <h2 className="m-0 text-base font-semibold">Transactions</h2>
            <input
              aria-label="Search day book"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search report"
              className="h-9 w-[230px] rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#777]">
                <tr>
                  {tableColumns.map((heading) => (
                    <th
                      key={heading}
                      className="h-[40px] border-b border-r border-[#dce2ea] px-2.5"
                    >
                      <span className="flex items-center justify-between gap-2">
                        {heading.toUpperCase()}
                        {heading !== "Print / Share" && (
                          <Filter size={13} className="shrink-0 text-[#777]" />
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={tableColumns.length}
                      className="py-20 text-center text-sm text-[#7b8491]"
                    >
                      Loading day book…
                    </td>
                  </tr>
                ) : visible.length ? (
                  visible.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`h-[42px] border-b border-[#ececec] ${index % 2 ? "bg-[#f3f5f8]" : "bg-white"} hover:bg-[#eef3f8]`}
                    >
                      {tableColumns.map((column) => (
                        <td
                          key={column}
                          className={`border-r border-[#e5e5e5] px-2.5 ${["Total", "Money In", "Money Out"].includes(column) ? "text-right" : ""}`}
                        >
                          {column === "Print / Share" ? (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="text-[#47698c]"
                              >
                                Print
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void navigator.clipboard?.writeText(
                                    `${row.name} ${money(row.amount)}`,
                                  )
                                }
                                className="text-[#47698c]"
                              >
                                Share
                              </button>
                            </div>
                          ) : ["Total", "Money In", "Money Out"].includes(column) ? (
                            money(Number(cellValue(row, column)))
                          ) : (
                            cellValue(row, column)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={tableColumns.length}
                      className="py-20 text-center text-[13px] text-[#333]"
                    >
                      No transactions to show
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );

  if (itemReportNames.includes(reportName)) {
    const categorySummary = new Map<
      string,
      {
        category: string;
        saleQty: number;
        sale: number;
        purchaseQty: number;
        purchase: number;
        stock: number;
        value: number;
      }
    >();
    stockReports.forEach((row) => {
      const value = categorySummary.get(row.category) || {
        category: row.category,
        saleQty: 0,
        sale: 0,
        purchaseQty: 0,
        purchase: 0,
        stock: 0,
        value: 0,
      };
      value.saleQty += row.sold;
      value.sale += row.saleAmount;
      value.purchaseQty += row.bought;
      value.purchase += row.purchaseAmount;
      value.stock += row.closing;
      value.value += row.stockValue;
      categorySummary.set(row.category, value);
    });
    const categoryRows = [...categorySummary.values()];
    const pnlReportRows = reportName.startsWith("Item Category")
      ? categoryRows.map((r) => ({
          key: r.category,
          label: r.category,
          sale: r.sale,
          purchase: r.purchase,
          opening: r.stock,
          closing: r.stock,
        }))
      : stockReports.map((r) => ({
          key: r.id,
          label: r.name,
          sale: r.saleAmount,
          purchase: r.purchaseAmount,
          opening: r.opening,
          closing: r.closing,
        }));
    const detailItem = discountRows.find((row) => row.id === discountDetailItem);
    const itemDetailHistory = records
      .flatMap((record) => {
        if (!["sale-invoices", "purchase-bills", "stock-adjustments"].includes(record.resource))
          return [];
        const p = record.payload;
        const date = String(p.date || record.createdAt || "").slice(0, 10);
        if ((start && date && date < start) || (end && date && date > end)) return [];
        const lines = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [p];
        return lines
          .filter(
            (line) =>
              !itemNameFilter ||
              String(line.name || line.itemName || p.itemName || "")
                .toLowerCase()
                .includes(itemNameFilter.toLowerCase()),
          )
          .map((line, index) => ({
            id: `${record.id}-${index}`,
            date,
            sale: record.resource === "sale-invoices" ? num(line.qty ?? line.quantity) : 0,
            purchase: record.resource === "purchase-bills" ? num(line.qty ?? line.quantity) : 0,
            adjustment:
              record.resource === "stock-adjustments"
                ? num(line.quantity ?? line.adjustmentQty ?? p.quantity)
                : 0,
          }));
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    const itemTable = (headers: string[], body: React.ReactNode) => (
      <section className="min-h-0 flex-1 overflow-auto bg-white">
        <table className="w-full min-w-[950px] border-collapse text-[12px]">
          <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[#66758a]">
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className="border-b border-r border-[#ddd] px-2 py-2 text-left font-medium"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </section>
    );
    const rowStyle = (i: number) =>
      `h-[34px] border-b border-[#ececec] ${i % 2 ? "bg-[#f7f7f7]" : "bg-white"}`;
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        {reportName === "Stock summary" && (
          <header className="flex h-8 shrink-0 items-center justify-between px-1">
            <h1 className="m-0 text-base font-semibold">Stock Summary</h1>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={exportCsv}
                className="grid h-8 w-8 place-items-center text-[#64748b] hover:text-[#47698c]"
                aria-label="Export report"
              >
                <FileSpreadsheet size={16} />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="grid h-8 w-8 place-items-center text-[#64748b] hover:text-[#47698c]"
                aria-label="Print report"
              >
                <Printer size={17} />
              </button>
            </div>
          </header>
        )}
        <header className="flex min-h-[58px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-4 py-3 text-sm shadow-sm">
          {reportName === "Stock summary" && (
            <>
              <span className="text-[10px] uppercase">Filters</span>
              <CustomSelect
                aria-label="Filter by item category"
                value={itemCategoryFilter}
                onChange={(e) => setItemCategoryFilter(e.target.value)}
                className="h-9 w-[140px] rounded-md border border-[#dce2ea] px-3 text-sm"
              >
                <option value="all">All Categories</option>
                {itemCategories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </CustomSelect>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={itemDateFilter}
                  onChange={(e) => setItemDateFilter(e.target.checked)}
                />
                Date filter
              </label>
              {itemDateFilter && (
                <input
                  aria-label="As of date"
                  type="date"
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    setPeriod("Custom");
                  }}
                  className="h-9 rounded-md border border-[#dce2ea] px-3 text-sm"
                />
              )}
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={showItemsInStock}
                  onChange={(e) => setShowItemsInStock(e.target.checked)}
                />
                Show items in stock
              </label>
            </>
          )}
          {reportName !== "Stock summary" &&
            reportName !== "Low Stock Summary" &&
            reportName !== "Stock Summary Report By Item Category" &&
            reportName !== "Sale/ Purchase Report By Item Category" && (
              <>
                <label className="flex items-center gap-2">
                  From{" "}
                  <input
                    aria-label="Start date"
                    type="date"
                    value={start}
                    onChange={(e) => {
                      setStart(e.target.value);
                      setPeriod("Custom");
                    }}
                    className="h-8 border px-2"
                  />
                </label>
                <label className="flex items-center gap-2">
                  To{" "}
                  <input
                    aria-label="End date"
                    type="date"
                    value={end}
                    onChange={(e) => {
                      setEnd(e.target.value);
                      setPeriod("Custom");
                    }}
                    className="h-8 border px-2"
                  />
                </label>
              </>
            )}
          {reportName === "Low Stock Summary" && (
            <>
              <span className="text-[10px] uppercase">Filters</span>
              <CustomSelect
                aria-label="Filter by item category"
                value={itemCategoryFilter}
                onChange={(e) => setItemCategoryFilter(e.target.value)}
                className="h-7 w-[140px] border border-[#ccc] px-2 text-[11px]"
              >
                <option value="all">All Categories</option>
                {itemCategories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </CustomSelect>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showItemsInStock}
                  onChange={(e) => setShowItemsInStock(e.target.checked)}
                />
                Show items in stock
              </label>
            </>
          )}
          {reportName === "Sale/ Purchase Report By Item Category" && (
            <>
              <label>
                Party name{" "}
                <input
                  value={itemNameFilter}
                  onChange={(e) => setItemNameFilter(e.target.value)}
                  placeholder="Party name"
                  className="ml-2 h-7 w-[140px] border px-2"
                />
              </label>
              <label>
                From{" "}
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="ml-2 h-8 border px-2"
                />
              </label>
              <label>
                To{" "}
                <input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="ml-2 h-8 border px-2"
                />
              </label>
            </>
          )}
          {reportName === "Stock Summary Report By Item Category" && (
            <>
              <CustomSelect
                aria-label="Filter by item category"
                value={itemCategoryFilter}
                onChange={(e) => setItemCategoryFilter(e.target.value)}
                className="h-8 border px-2"
              >
                <option value="all">All Categories</option>
                {itemCategories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </CustomSelect>
            </>
          )}
          {reportName === "Item Detail" && (
            <>
              <label>
                Item name{" "}
                <input
                  value={itemNameFilter}
                  onChange={(e) => setItemNameFilter(e.target.value)}
                  className="ml-2 h-7 w-[140px] border px-2"
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={itemDateFilter}
                  onChange={(e) => setItemDateFilter(e.target.checked)}
                />
                Hide inactive dates
              </label>
            </>
          )}
          {reportName === "Stock Detail" && (
            <CustomSelect
              aria-label="Filter by item category"
              value={itemCategoryFilter}
              onChange={(e) => setItemCategoryFilter(e.target.value)}
              className="h-8 border px-2"
            >
              <option value="all">All Categories</option>
              {itemCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </CustomSelect>
          )}
          {["Item Wise Profit And Loss", "Item Category Wise Profit And Loss"].includes(
            reportName,
          ) && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={itemsHavingSale}
                onChange={(e) => setItemsHavingSale(e.target.checked)}
              />
              Items Having Sale
            </label>
          )}
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              title="Export Excel"
              onClick={exportCsv}
              className="text-[#58b8ad]"
            >
              <FileSpreadsheet size={19} />
            </button>
            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              className="text-[#58b8ad]"
            >
              <Printer size={19} />
            </button>
          </div>
        </header>
        <h1
          className={`shrink-0 px-5 pb-2 pt-3 text-[13px] font-semibold uppercase text-[#101820] ${reportName === "Stock summary" ? "hidden" : ""}`}
        >
          {reportName === "Stock summary" ? "Stock Summary" : reportName.toUpperCase()}
        </h1>
        {reportName === "Stock summary" &&
          itemTable(
            [
              "#",
              "Item Name",
              "Sale Price",
              "Purchase Price",
              "Stock Qty",
              "Available Qty For Sale",
              "Reserved Qty",
              "Stock Value",
            ],
            <>
              {(showItemsInStock ? stockReports.filter((r) => r.stock > 0) : stockReports).map(
                (r, i) => (
                  <tr key={r.id} className={rowStyle(i)}>
                    <td className="px-2">{i + 1}</td>
                    <td className="border-r px-2">{r.name}</td>
                    <td className="border-r px-2 text-right">{money(r.salePrice)}</td>
                    <td className="border-r px-2 text-right">{money(r.purchasePrice)}</td>
                    <td
                      className={`border-r px-2 text-right ${r.stock < 0 ? "text-red-500" : r.stock > 0 ? "text-emerald-600" : ""}`}
                    >
                      {r.stock}
                    </td>
                    <td className="border-r px-2 text-right">{r.stock - r.reserved}</td>
                    <td className="border-r px-2 text-right">{r.reserved}</td>
                    <td className="px-2 text-right">{money(r.stockValue)}</td>
                  </tr>
                ),
              )}
              <tr className="h-10 font-medium">
                <td colSpan={4} className="px-5">
                  Total
                </td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.stock, 0)}</td>
                <td className="text-right">
                  {stockReports.reduce((s, r) => s + r.stock - r.reserved, 0)}
                </td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.reserved, 0)}</td>
                <td className="px-2 text-right">
                  {money(stockReports.reduce((s, r) => s + r.stockValue, 0))}
                </td>
              </tr>
            </>,
          )}
        {reportName === "Low Stock Summary" &&
          itemTable(
            ["#", "Item Name", "Minimum Stock Qty", "Stock Qty", "Stock Value"],
            <>
              {stockReports
                .filter((r) => r.stock <= r.minimum && (!showItemsInStock || r.stock > 0))
                .map((r, i) => (
                  <tr key={r.id} className={rowStyle(i)}>
                    <td className="px-2">{i + 1}</td>
                    <td className="border-r px-2">{r.name}</td>
                    <td className="border-r px-2 text-right">{r.minimum}</td>
                    <td className="border-r px-2 text-right">{r.stock}</td>
                    <td className="px-2 text-right">{money(r.stockValue)}</td>
                  </tr>
                ))}
            </>,
          )}
        {reportName === "Stock Summary Report By Item Category" &&
          itemTable(
            ["Item Category", "Stock Quantity", "Stock Value"],
            <>
              {categoryRows.map((r, i) => (
                <tr key={r.category} className={rowStyle(i)}>
                  <td className="border-r px-2">{r.category}</td>
                  <td className="border-r px-2 text-right">{r.stock}</td>
                  <td className="px-2 text-right">{money(r.value)}</td>
                </tr>
              ))}
            </>,
          )}
        {["Item Wise Profit And Loss", "Item Category Wise Profit And Loss"].includes(reportName) &&
          itemTable(
            [
              reportName.startsWith("Item Category") ? "Item Category" : "Item Name",
              "Sale",
              "Cr. Note / Sale Return",
              "Purchase",
              "Dr. Note / Purchase Return",
              "Opening Stock",
              "Closing Stock",
              "Tax Receivable",
              "Tax Payable",
              "Mfg. Cost",
              "Consumption Cost",
              "Net Profit/Loss",
            ],
            <>
              {pnlReportRows
                .filter((r) => !itemsHavingSale || r.sale > 0)
                .map((r, i) => (
                  <tr key={r.key} className={rowStyle(i)}>
                    <td className="border-r px-2">{r.label}</td>
                    <td className="text-right">{money(r.sale)}</td>
                    <td className="text-right">0</td>
                    <td className="text-right">{money(r.purchase)}</td>
                    <td className="text-right">0</td>
                    <td className="text-right">{r.opening}</td>
                    <td className="text-right">{r.closing}</td>
                    <td className="text-right">0</td>
                    <td className="text-right">0</td>
                    <td className="text-right">0</td>
                    <td className="text-right">0</td>
                    <td className="px-2 text-right text-emerald-600">
                      {money(r.sale - r.purchase)}
                    </td>
                  </tr>
                ))}
            </>,
          )}
        {reportName === "Stock Detail" &&
          itemTable(
            [
              "Item Name",
              "Beginning Quantity",
              "Quantity In",
              "Purchase Amount",
              "Quantity Out",
              "Sale Amount",
              "Closing Quantity",
            ],
            <>
              {stockReports.map((r, i) => (
                <tr key={r.id} className={rowStyle(i)}>
                  <td className="border-r px-2">{r.name}</td>
                  <td className="border-r px-2 text-right">{r.opening}</td>
                  <td className="border-r px-2 text-right">{r.bought}</td>
                  <td className="border-r px-2 text-right">{money(r.purchaseAmount)}</td>
                  <td className="border-r px-2 text-right">{r.sold}</td>
                  <td className="border-r px-2 text-right">{money(r.saleAmount)}</td>
                  <td className="px-2 text-right">{r.closing}</td>
                </tr>
              ))}
              <tr className="h-10 font-medium">
                <td className="px-2">Total</td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.opening, 0)}</td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.bought, 0)}</td>
                <td className="text-right">
                  {money(stockReports.reduce((s, r) => s + r.purchaseAmount, 0))}
                </td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.sold, 0)}</td>
                <td className="text-right">
                  {money(stockReports.reduce((s, r) => s + r.saleAmount, 0))}
                </td>
                <td className="text-right">{stockReports.reduce((s, r) => s + r.closing, 0)}</td>
              </tr>
            </>,
          )}
        {reportName === "Item Detail" &&
          itemTable(
            [
              "Date",
              "Sale Quantity",
              "Purchase Quantity",
              "Adjustment Quantity",
              "Closing Quantity",
            ],
            <>
              {itemDetailHistory.map((r, i) => (
                <tr key={r.id} className={rowStyle(i)}>
                  <td className="border-r px-2">{displayDate(r.date)}</td>
                  <td className="border-r px-2 text-right">{r.sale}</td>
                  <td className="border-r px-2 text-right">{r.purchase}</td>
                  <td className="border-r px-2 text-right">{r.adjustment}</td>
                  <td className="px-2 text-right">—</td>
                </tr>
              ))}
            </>,
          )}
        {reportName === "Sale/ Purchase Report By Item Category" &&
          itemTable(
            [
              "Item Category",
              "Sale Quantity",
              "Total Sale Amount",
              "Purchase Quantity",
              "Total Purchase Amount",
            ],
            <>
              {categoryRows
                .filter(
                  (r) =>
                    !itemNameFilter ||
                    itemSales.some(
                      (line) =>
                        line.category === r.category &&
                        line.party.toLowerCase().includes(itemNameFilter.toLowerCase()),
                    ),
                )
                .map((r, i) => (
                  <tr key={r.category} className={rowStyle(i)}>
                    <td className="border-r px-2">{r.category}</td>
                    <td className="border-r px-2 text-right">{r.saleQty}</td>
                    <td className="border-r px-2 text-right">{money(r.sale)}</td>
                    <td className="border-r px-2 text-right">{r.purchaseQty}</td>
                    <td className="px-2 text-right">{money(r.purchase)}</td>
                  </tr>
                ))}
            </>,
          )}
        {reportName === "Item Wise Discount" && (
          <>
            <section className="shrink-0 border-y border-[#e3e3e3] px-3 py-3">
              <div className="mb-3 flex flex-wrap gap-5">
                <label className="text-[10px]">
                  ITEM NAME
                  <input
                    value={itemNameFilter}
                    onChange={(e) => setItemNameFilter(e.target.value)}
                    className="ml-2 h-7 w-[130px] border px-2"
                  />
                </label>
                <CustomSelect
                  aria-label="Category"
                  value={itemCategoryFilter}
                  onChange={(e) => setItemCategoryFilter(e.target.value)}
                  className="h-7 border px-2 text-[11px]"
                >
                  <option value="all">All Categories</option>
                  {itemCategories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </CustomSelect>
                <CustomSelect
                  aria-label="Party"
                  value={selectedParty}
                  onChange={(e) => setSelectedParty(e.target.value)}
                  className="h-7 border px-2 text-[11px]"
                >
                  <option value="all">All Parties</option>
                  {partyOptions.map((party) => (
                    <option key={party}>{party}</option>
                  ))}
                </CustomSelect>
              </div>
            </section>
            {itemTable(
              [
                "#",
                "ITEM NAME",
                "TOTAL QTY SOLD",
                "TOTAL SALE AMOUNT",
                "TOTAL DISC. AMOUNT",
                "AVG. DISC. (%)",
                "Details",
              ],
              <>
                {discountRows
                  .filter((r) => r.name.toLowerCase().includes(itemNameFilter.toLowerCase()))
                  .map((r, i) => (
                    <tr key={r.id} className={`${rowStyle(i)} hover:bg-[#eef3f8]`}>
                      <td className="px-2">{String(i + 1).padStart(2, "0")}</td>
                      <td className="border-r px-2">{r.name}</td>
                      <td className="border-r px-2">{r.qty}</td>
                      <td className="border-r px-2">{money(r.net)}</td>
                      <td className="border-r px-2">{money(r.discount)}</td>
                      <td className="border-r px-2">
                        {r.gross ? `${((r.discount / r.gross) * 100).toFixed(2)} %` : "0 %"}
                      </td>
                      <td className="px-2">
                        <button
                          type="button"
                          onClick={() => setDiscountDetailItem(r.id)}
                          className="text-[#0878d1] underline"
                        >
                          show &gt;&gt;
                        </button>
                      </td>
                    </tr>
                  ))}
              </>,
            )}
            <footer className="flex shrink-0 justify-between border-t px-4 py-3 text-[12px]">
              Total Sale Amount:{" "}
              <b className="text-emerald-600">
                {money(discountRows.reduce((s, r) => s + r.net, 0))}
              </b>
              <span>
                Total Discount amount:{" "}
                <b className="text-emerald-600">
                  {money(discountRows.reduce((s, r) => s + r.discount, 0))}
                </b>
              </span>
            </footer>
          </>
        )}
        {detailItem && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDiscountDetailItem("");
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              className="flex h-[78vh] w-full max-w-[1080px] flex-col rounded-md bg-white p-5 text-[#333] shadow-2xl"
            >
              <header className="flex shrink-0 items-center border-b pb-3">
                <div>
                  <h2 className="font-semibold">{detailItem.name}</h2>
                  <p className="text-[12px] text-[#758198]">Item Code: {detailItem.code}</p>
                </div>
                <div className="ml-auto flex items-center gap-4">
                  <button
                    title="Export Excel"
                    onClick={() =>
                      downloadExcelWorkbook("item-wise-discount-details", {
                        sheetName: "Discount Details",
                        headers: [
                          "Invoice No.",
                          "Quantity",
                          "Price/Unit",
                          "Gross",
                          "Discount",
                          "Discount %",
                          "Net",
                        ],
                        rows: detailItem.saleLines.map((line) => [
                          line.invoice,
                          line.qty,
                          line.rate,
                          line.gross,
                          line.discount,
                          line.discountPercent,
                          line.net,
                        ]),
                      })
                    }
                    className="text-[#10a79d]"
                  >
                    <FileSpreadsheet size={19} />
                  </button>
                  <button title="Print" onClick={() => window.print()} className="text-[#10a79d]">
                    <Printer size={19} />
                  </button>
                  <button
                    aria-label="Close details"
                    onClick={() => setDiscountDetailItem("")}
                    className="text-[28px] text-[#8791a1]"
                  >
                    ×
                  </button>
                </div>
              </header>
              <div className="min-h-0 flex-1 overflow-auto pt-5">
                <table className="w-full min-w-[900px] border-collapse text-[11px]">
                  <thead className="bg-[#f3f5f8] text-[#777]">
                    <tr>
                      {[
                        "#",
                        "INVOICE NO.",
                        "QUANTITY",
                        "PRICE/UNIT",
                        "TOTAL SALE AMT BEFORE DISC.",
                        "DISC. AMT",
                        "DISC. (%)",
                        "TOTAL SALE AMT AFTER DISC.",
                      ].map((h) => (
                        <th key={h} className="border-r px-2 py-2 text-left">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {detailItem.saleLines.map((line, i) => (
                      <tr key={line.id} className="h-9 even:bg-[#f7f7f7]">
                        <td className="border-r px-2">{String(i + 1).padStart(2, "0")}</td>
                        <td className="border-r px-2">{line.invoice}</td>
                        <td className="border-r px-2">{line.qty}</td>
                        <td className="border-r px-2">{money(line.rate)}</td>
                        <td className="border-r px-2">{money(line.gross)}</td>
                        <td className="border-r px-2">{money(line.discount)}</td>
                        <td className="border-r px-2">{line.discountPercent.toFixed(2)} %</td>
                        <td className="px-2">{money(line.net)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="sticky bottom-0 bg-[#f3f5f8] font-medium">
                    <tr>
                      <td colSpan={2} className="px-2 py-3">
                        Total
                      </td>
                      <td>{detailItem.saleLines.reduce((s, line) => s + line.qty, 0)}</td>
                      <td />
                      <td>{money(detailItem.saleLines.reduce((s, line) => s + line.gross, 0))}</td>
                      <td>
                        {money(detailItem.saleLines.reduce((s, line) => s + line.discount, 0))}
                      </td>
                      <td />
                      <td>{money(detailItem.saleLines.reduce((s, line) => s + line.net, 0))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  if (["Expense", "Expense Category Report", "Expense Item Report"].includes(reportName)) {
    const expenseRecords = records.filter(
      (record) =>
        record.resource === "expenses" &&
        (firmId === "all" || record.firmId === firmId) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) >= start) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) <= end) &&
        (userId === "all" || String(record.payload.createdByUserId || "") === userId),
    );
    const expenseGroups = new Map<string, { name: string; type: string; amount: number }>();
    expenseRecords.forEach((record) => {
      const category = String(
        record.payload.category ||
          record.payload.expenseCategory ||
          record.title ||
          "Uncategorized",
      );
      const type = String(record.payload.expenseType || "Direct Expense");
      const key = `${category.toLowerCase()}|${type}`;
      const value = expenseGroups.get(key) || { name: category, type, amount: 0 };
      value.amount += num(
        record.payload.total ?? record.payload.amount ?? record.payload.totalAmount,
      );
      expenseGroups.set(key, value);
    });
    const expenseCategoryRows = [...expenseGroups.values()].filter((row) =>
      `${row.name} ${row.type}`.toLowerCase().includes(query.toLowerCase()),
    );
    const expenseItemRows = new Map<
      string,
      { name: string; rate: number; quantity: number; amount: number }
    >();
    expenseRecords.forEach((record) => {
      const lines = Array.isArray(record.payload.items)
        ? (record.payload.items as Record<string, unknown>[])
        : [];
      lines.forEach((line) => {
        const name = String(line.name || line.itemName || line.expenseItem || "Expense item");
        const key = name.toLowerCase();
        const value = expenseItemRows.get(key) || {
          name,
          rate: num(line.price ?? line.rate),
          quantity: 0,
          amount: 0,
        };
        value.quantity += num(line.qty ?? line.quantity);
        value.amount += num(
          line.total ??
            line.lineTotal ??
            num(line.qty ?? line.quantity) * num(line.price ?? line.rate),
        );
        expenseItemRows.set(key, value);
      });
    });
    const addExpense = () => {
      window.location.assign("/workspace/expenses?expenseEntry=new");
    };
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#18345d]">
        <section className="flex min-h-[64px] shrink-0 flex-wrap items-center gap-3 border-b border-[#dce2e9] bg-white px-4 py-3">
          <CustomSelect
            aria-label="Date period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-9 min-w-[135px] bg-white px-1 text-[15px] font-semibold"
          >
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
            <option>Custom</option>
          </CustomSelect>
          <span className="flex h-8 items-center border text-[12px]">
            <span className="bg-[#aaa] px-2 py-1 text-white">Between</span>
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[106px] px-2"
            />
            <span className="px-2">To</span>
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[106px] px-2"
            />
          </span>
          <CustomSelect
            aria-label="Firm"
            value={firmId}
            onChange={(e) => setFirmId(e.target.value)}
            className="h-8 min-w-[130px] border px-3 text-[12px]"
          >
            <option value="all">ALL FIRMS</option>
            {firms.map((firm) => (
              <option key={firm.id} value={firm.id}>
                {firm.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            aria-label="User"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="h-8 min-w-[130px] border px-3 text-[12px]"
          >
            <option value="all">ALL USERS</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </CustomSelect>
          <div className="ml-auto flex items-center gap-5">
            <button
              type="button"
              onClick={exportCsv}
              className="flex flex-col items-center gap-1 text-[#263445]"
            >
              <FileSpreadsheet size={19} />
              <span className="text-[10px]">Excel Report</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex flex-col items-center gap-1 text-[#263445]"
            >
              <Printer size={19} />
              <span className="text-[10px]">Print</span>
            </button>
          </div>
        </section>
        <section className="m-2 flex min-h-0 flex-1 flex-col border border-[#e3e5e8] bg-white">
          <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b px-3">
            <input
              aria-label="Search expenses"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="⌕"
              className="h-[30px] w-[220px] border px-2 text-[13px]"
            />
            <div className="flex items-center gap-4">
              <h2 className="m-0 text-[13px] font-semibold uppercase">{reportName}</h2>
              <button
                type="button"
                onClick={addExpense}
                className="flex h-9 items-center gap-2 rounded-full bg-[#ed1745] px-4 text-[13px] font-semibold text-white hover:bg-[#d9133c]"
              >
                <span aria-hidden="true">＋</span> Add Expense
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[900px] border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[#f3f5f8] text-left text-[11px] font-semibold text-[#777]">
                <tr>
                  {(reportName === "Expense Category Report"
                    ? ["Expense Category", "Category Type", "Amount"]
                    : reportName === "Expense Item Report"
                      ? ["Expense Item", "Unit Price", "Quantity", "Amount"]
                      : [
                          "Date",
                          "Exp No.",
                          "Party",
                          "Category Name",
                          "Payment Type",
                          "Amount",
                          "Balance Due",
                        ]
                  ).map((heading) => (
                    <th key={heading} className="h-[40px] border-b border-r px-2.5">
                      {heading.toUpperCase()} <Filter size={13} className="ml-1 inline" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reportName === "Expense Category Report" &&
                  expenseCategoryRows.map((row, index) => (
                    <tr
                      key={`${row.name}-${row.type}`}
                      className={`h-[36px] ${index % 2 ? "bg-[#f7f7f7]" : "bg-white"}`}
                    >
                      <td className="border-r px-2.5">{row.name}</td>
                      <td className="border-r px-2.5">{row.type}</td>
                      <td className="px-2.5 text-right">{money(row.amount)}</td>
                    </tr>
                  ))}
                {reportName === "Expense Item Report" &&
                  [...expenseItemRows.values()]
                    .filter((row) => row.name.toLowerCase().includes(query.toLowerCase()))
                    .map((row, index) => (
                      <tr
                        key={row.name}
                        className={`h-[40px] ${index % 2 ? "bg-[#f7f7f7]" : "bg-white"}`}
                      >
                        <td className="border-r px-2.5">{row.name}</td>
                        <td className="border-r px-2.5 text-right">{money(row.rate)}</td>
                        <td className="border-r px-2.5 text-right">{row.quantity}</td>
                        <td className="px-2.5 text-right">{money(row.amount)}</td>
                      </tr>
                    ))}
                {reportName === "Expense" &&
                  visible
                    .filter((row) => row.resource === "expenses")
                    .map((row, index) => (
                      <tr
                        key={row.id}
                        className={`h-[40px] border-b border-[#ececec] ${index % 2 ? "bg-[#f3f5f8]" : "bg-white"}`}
                      >
                        <td className="border-r px-2.5">{displayDate(row.date)}</td>
                        <td className="border-r px-2.5">{row.reference}</td>
                        <td className="border-r px-2.5">{row.fields["Party Name"]}</td>
                        <td className="border-r px-2.5">{row.fields["Category Name"]}</td>
                        <td className="border-r px-2.5">{row.fields["Payment Type"]}</td>
                        <td className="border-r px-2.5 text-right">{money(row.amount)}</td>
                        <td className="px-2.5 text-right">{money(row.balance)}</td>
                      </tr>
                    ))}
                {!loading &&
                  ((reportName === "Expense Category Report" && expenseCategoryRows.length === 0) ||
                    (reportName === "Expense Item Report" && expenseItemRows.size === 0) ||
                    (reportName === "Expense" &&
                      !visible.some((row) => row.resource === "expenses"))) && (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-[13px] text-[#7b8491]">
                        No expenses found for this period.
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
          <footer
            className={`flex min-h-[40px] shrink-0 items-center border-t px-3 text-[13px] font-medium ${reportName === "Expense Item Report" ? "justify-between text-rose-600" : "justify-end text-rose-600"}`}
          >
            {reportName === "Expense Item Report" ? (
              <>
                <span>
                  Total Quantity:{" "}
                  {[...expenseItemRows.values()].reduce((sum, row) => sum + row.quantity, 0)}
                </span>
                <span>
                  Total Amount:{" "}
                  {money([...expenseItemRows.values()].reduce((sum, row) => sum + row.amount, 0))}
                </span>
              </>
            ) : (
              <>
                Total Expense:{" "}
                {money(
                  expenseRecords.reduce(
                    (sum, record) =>
                      sum +
                      num(
                        record.payload.total ?? record.payload.amount ?? record.payload.totalAmount,
                      ),
                    0,
                  ),
                )}
              </>
            )}
          </footer>
        </section>
      </div>
    );
  }

  if (["Discount Report", "GST Report", "GST Rate Report"].includes(reportName)) {
    const periodRecords = records.filter(
      (record) =>
        ["sale-invoices", "purchase-bills", "expenses"].includes(record.resource) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) >= start) &&
        (!record.payload.date || String(record.payload.date).slice(0, 10) <= end) &&
        (firmId === "all" || record.firmId === firmId),
    );
    const partyTotals = new Map<
      string,
      {
        party: string;
        saleDiscount: number;
        purchaseDiscount: number;
        saleTax: number;
        purchaseTax: number;
      }
    >();
    const rateTotals = new Map<
      string,
      { rate: string; saleBase: number; saleTax: number; purchaseBase: number; purchaseTax: number }
    >();
    periodRecords.forEach((record) => {
      const p = record.payload;
      const party = String(p.party || p.partyName || p.name || "—");
      const row = partyTotals.get(party) || {
        party,
        saleDiscount: 0,
        purchaseDiscount: 0,
        saleTax: 0,
        purchaseTax: 0,
      };
      const lines = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : [];
      const tax =
        num(p.taxAmount ?? p.tax ?? p.totalTax) ||
        lines.reduce((sum, line) => sum + num(line.taxAmount ?? line.tax), 0);
      const discount =
        lines.reduce(
          (sum, line) =>
            sum +
            num(line.discountAmount ?? line.discount) +
            (num(
              line.subTotal ??
                line.grossAmount ??
                num(line.qty ?? line.quantity) * num(line.price ?? line.rate),
            ) *
              num(line.discountPercent)) /
              100,
          0,
        ) || num(p.discountAmount ?? p.discount);
      if (record.resource === "sale-invoices") {
        row.saleDiscount += discount;
        row.saleTax += tax;
      } else {
        row.purchaseDiscount += discount;
        row.purchaseTax += tax;
      }
      partyTotals.set(party, row);
      lines.forEach((line) => {
        const rate = String(line.taxRate ?? line.gstRate ?? line.rateOfTax ?? "0");
        const base = num(line.taxableValue ?? line.subTotal ?? line.total);
        const taxValue = num(line.taxAmount ?? line.tax);
        const totals = rateTotals.get(rate) || {
          rate,
          saleBase: 0,
          saleTax: 0,
          purchaseBase: 0,
          purchaseTax: 0,
        };
        if (record.resource === "sale-invoices") {
          totals.saleBase += base;
          totals.saleTax += taxValue;
        } else {
          totals.purchaseBase += base;
          totals.purchaseTax += taxValue;
        }
        rateTotals.set(rate, totals);
      });
    });
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#18345d]">
        <section className="flex min-h-[64px] shrink-0 flex-wrap items-center gap-3 border-b border-[#dce2e9] px-4 py-3">
          <label>
            From{" "}
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <label>
            To{" "}
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <div className="ml-auto flex gap-5">
            <button
              type="button"
              onClick={exportCsv}
              className="flex flex-col items-center text-[#263445]"
            >
              <FileSpreadsheet size={19} />
              <span className="text-[10px]">Excel Report</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex flex-col items-center text-[#263445]"
            >
              <Printer size={19} />
              <span className="text-[10px]">Print</span>
            </button>
          </div>
        </section>
        <h1 className="px-5 pb-2 pt-3 text-[13px] font-semibold uppercase">
          {reportName === "GST Report" ? "GST TAX REPORT" : reportName.toUpperCase()}
        </h1>
        <section className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[850px] border-collapse text-[12px]">
            <thead className="sticky top-0 bg-[#f3f5f8] text-left text-[#66758a]">
              <tr>
                {(reportName === "Discount Report"
                  ? ["Party Name", "Sale Discount", "Purchase / Expense Discount"]
                  : reportName === "GST Report"
                    ? ["Party Name", "Sale Tax", "Purchase /Expense Tax"]
                    : [
                        "Tax Name",
                        "Tax Percent",
                        "Taxable Sale Amount",
                        "Tax In",
                        "Taxable Purchase/Expense Amount",
                        "Tax Out",
                      ]
                ).map((heading) => (
                  <th key={heading} className="border-b border-r px-2 py-2">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportName === "GST Rate Report"
                ? [...rateTotals.values()].map((row, i) => (
                    <tr key={row.rate} className={`h-9 ${i % 2 ? "bg-[#f7f7f7]" : ""}`}>
                      <td className="border-r px-2">GST {row.rate}%</td>
                      <td className="border-r px-2 text-right">{row.rate}%</td>
                      <td className="border-r px-2 text-right">{money(row.saleBase)}</td>
                      <td className="border-r px-2 text-right">{money(row.saleTax)}</td>
                      <td className="border-r px-2 text-right">{money(row.purchaseBase)}</td>
                      <td className="px-2 text-right">{money(row.purchaseTax)}</td>
                    </tr>
                  ))
                : [...partyTotals.values()]
                    .filter((row) => row.party.toLowerCase().includes(query.toLowerCase()))
                    .map((row, i) => (
                      <tr key={row.party} className={`h-9 ${i % 2 ? "bg-[#f7f7f7]" : ""}`}>
                        <td className="border-r px-2">{row.party}</td>
                        <td className="border-r px-2 text-right">
                          {money(reportName === "Discount Report" ? row.saleDiscount : row.saleTax)}
                        </td>
                        <td className="px-2 text-right">
                          {money(
                            reportName === "Discount Report"
                              ? row.purchaseDiscount
                              : row.purchaseTax,
                          )}
                        </td>
                      </tr>
                    ))}
              {!periodRecords.length && (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-[#7b8491]">
                    No data available for this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
        <footer className="flex min-h-[42px] shrink-0 items-center justify-end gap-8 border-t px-4 text-[12px]">
          <span className="text-emerald-600">
            {reportName === "Discount Report"
              ? `Total Sale Discount: ${money([...partyTotals.values()].reduce((s, r) => s + r.saleDiscount, 0))}`
              : `Total Tax In: ${money([...partyTotals.values()].reduce((s, r) => s + r.saleTax, 0))}`}
          </span>
          <span className="text-rose-600">
            {reportName === "Discount Report"
              ? `Total Purchase Discount: ${money([...partyTotals.values()].reduce((s, r) => s + r.purchaseDiscount, 0))}`
              : `Total Tax Out: ${money([...partyTotals.values()].reduce((s, r) => s + r.purchaseTax, 0))}`}
          </span>
        </footer>
      </div>
    );
  }

  if (reportName === "Bank Statement") {
    const accounts = records.filter((r) => r.resource === "bank-accounts");
    const transactions = records
      .filter(
        (r) =>
          r.resource === "bank-transactions" &&
          (selectedBankAccount === "all" ||
            String(
              r.payload.bankAccountId ||
                r.payload.accountId ||
                r.payload.bankName ||
                r.payload.accountName ||
                "",
            ) === selectedBankAccount) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) >= start) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) <= end),
      )
      .sort((a, b) =>
        String(a.payload.date || a.createdAt || "").localeCompare(
          String(b.payload.date || b.createdAt || ""),
        ),
      );
    const account = accounts.find(
      (r) => r.id === selectedBankAccount || r.title === selectedBankAccount,
    );
    let balance = num(account?.payload.openingBalance ?? account?.payload.balance);
    const statementRows = transactions.map((r) => {
      const p = r.payload;
      const type = String(p.transactionType || p.type || p.kind || "").toLowerCase();
      const withdrawal = num(
        p.withdrawalAmount ??
          p.withdrawal ??
          p.debit ??
          p.amountOut ??
          (/(withdraw|payment|expense|debit)/.test(type) ? p.amount : 0),
      );
      const deposit = num(
        p.depositAmount ??
          p.deposit ??
          p.credit ??
          p.amountIn ??
          (/(deposit|receipt|income|credit)/.test(type) ? p.amount : 0),
      );
      balance += deposit - withdrawal;
      return {
        date: String(p.date || r.createdAt || ""),
        description: String(
          p.description ||
            p.particulars ||
            p.narration ||
            p.title ||
            r.title ||
            type ||
            "Transaction",
        ),
        withdrawal,
        deposit,
        balance,
      };
    });
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#18345d]">
        <section className="flex min-h-[66px] shrink-0 flex-wrap items-center gap-4 px-5 py-3">
          <label>
            Bank name
            <CustomSelect
              aria-label="Bank name"
              value={selectedBankAccount}
              onChange={(e) => setSelectedBankAccount(e.target.value)}
              className="ml-3 h-8 min-w-[150px] border px-3"
            >
              <option value="all">All Banks</option>
              {accounts.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title || String(r.payload.name || r.payload.bankName || "Bank")}
                </option>
              ))}
            </CustomSelect>
          </label>
          <label>
            From{" "}
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <div className="ml-auto flex gap-4">
            <button onClick={exportCsv} title="Excel" className="text-[#62b9b3]">
              <FileSpreadsheet size={19} />
            </button>
            <button onClick={() => window.print()} title="Print" className="text-[#62b9b3]">
              <Printer size={19} />
            </button>
          </div>
        </section>
        <h1 className="px-5 py-2 text-[13px] font-semibold">TRANSACTIONS</h1>
        <section className="min-h-0 flex-1 overflow-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead className="sticky top-0 bg-[#f3f5f8] text-left text-[#66758a]">
              <tr>
                {[
                  "Date",
                  "Description",
                  "Withdrawal Amount",
                  "Deposit Amount",
                  "Balance Amount",
                ].map((h) => (
                  <th key={h} className="border-b px-2 py-2 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {statementRows.map((r, i) => (
                <tr key={`${r.date}-${i}`} className={`h-9 ${i % 2 ? "bg-[#f7f7f7]" : ""}`}>
                  <td className="border-r px-2">{displayDate(r.date)}</td>
                  <td className="border-r px-2">{r.description}</td>
                  <td className="border-r px-2 text-right">
                    {r.withdrawal ? money(r.withdrawal) : ""}
                  </td>
                  <td className="border-r px-2 text-right">{r.deposit ? money(r.deposit) : ""}</td>
                  <td className="px-2 text-right">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <footer className="flex h-10 shrink-0 items-center justify-end border-t px-4 text-[12px]">
          Balance <b className="ml-2">{money(statementRows.at(-1)?.balance ?? balance)}</b>
        </footer>
      </div>
    );
  }

  if (reportName === "Loan Statement") {
    const accounts = records.filter((r) => r.resource === "loan-accounts");
    const account = accounts.find(
      (r) => r.id === selectedLoanAccount || r.title === selectedLoanAccount,
    );
    const opening = num(
      account?.payload.openingBalance ??
        account?.payload.currentBalance ??
        account?.payload.outstandingPrincipal ??
        account?.payload.principal ??
        account?.payload.amount,
    );
    const loanRecords = records
      .filter(
        (r) =>
          r.resource === "loan-transactions" &&
          (selectedLoanAccount === "all" ||
            String(
              r.payload.loanAccountId ||
                r.payload.accountId ||
                r.payload.sourceTransactionId ||
                r.payload.accountName ||
                "",
            ) === selectedLoanAccount) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) >= start) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) <= end),
      )
      .sort((a, b) =>
        String(a.payload.date || a.createdAt || "").localeCompare(
          String(b.payload.date || b.createdAt || ""),
        ),
      );
    let outstanding = loanRecords.some((r) =>
      /opening loan/i.test(
        String(r.payload.type || r.payload.transactionType || r.payload.name || ""),
      ),
    )
      ? 0
      : opening;
    const loanRows = loanRecords.map((r) => {
      const p = r.payload;
      const type = String(p.type || p.transactionType || p.name || "Loan Transaction");
      const amount = num(p.amount ?? p.total ?? p.principalAmount ?? p.principal);
      if (/opening loan/i.test(type)) outstanding += amount;
      else if (/emi paid|principal paid|repayment/i.test(type))
        outstanding -= num(p.principalPaid ?? p.principalAmount ?? p.principal ?? amount);
      return { date: String(p.date || r.createdAt || ""), type, amount, outstanding };
    });
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#202b38]">
        <section className="flex min-h-[66px] shrink-0 flex-wrap items-center gap-4 px-3 py-4">
          <label className="text-[11px] font-semibold text-[#4a9ab7]">
            ACCOUNT:
            <CustomSelect
              aria-label="Loan account"
              value={selectedLoanAccount}
              onChange={(e) => setSelectedLoanAccount(e.target.value)}
              className="ml-2 h-8 min-w-[260px] border px-3 text-[#202b38]"
            >
              <option value="all">All Accounts</option>
              {accounts.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title || String(r.payload.accountName || r.payload.name || "Loan")}
                </option>
              ))}
            </CustomSelect>
          </label>
          <input
            aria-label="Start date"
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="h-8 border px-2"
          />
          <span>TO</span>
          <input
            aria-label="End date"
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="h-8 border px-2"
          />
          <div className="ml-auto flex gap-4">
            <button onClick={exportCsv} title="Excel" className="text-[#62b9b3]">
              <FileSpreadsheet size={19} />
            </button>
            <button onClick={() => window.print()} title="Print" className="text-[#62b9b3]">
              <Printer size={19} />
            </button>
          </div>
        </section>
        <div className="flex justify-end px-3 pb-2">
          <button
            className="rounded bg-[#47698c] px-3 py-2 text-[12px] text-white"
            onClick={() => window.location.assign("/workspace/loan-accounts")}
          >
            ＋ Add Loan A/C
          </button>
        </div>
        <section className="min-h-0 flex-1 overflow-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead className="bg-[#f3f5f8] text-left text-[#777]">
              <tr>
                {["Date", "Type", "Amount", "Ending Balance"].map((h) => (
                  <th key={h} className="border-b border-r px-2 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loanRows.map((r, i) => (
                <tr key={`${r.date}-${i}`} className={`h-10 ${i % 2 ? "bg-[#f3f5f8]" : ""}`}>
                  <td className="border-r px-2">{displayDate(r.date)}</td>
                  <td className="border-r px-2">{r.type}</td>
                  <td className="border-r px-2">{money(r.amount)}</td>
                  <td className="px-2">{money(r.outstanding)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <footer className="flex min-h-[60px] shrink-0 items-center justify-between border-t px-3 text-[13px]">
          <span>
            Loan Account Summary
            <br />
            Opening Balance: {money(opening)}
            <br />
            Balance Due: {money(loanRows.at(-1)?.outstanding ?? opening)}
          </span>
          <span>
            Total Principal Paid:{" "}
            {money(
              loanRows
                .filter((r) => /emi paid|principal paid|repayment/i.test(r.type))
                .reduce((s, r) => s + r.amount, 0),
            )}
          </span>
        </footer>
      </div>
    );
  }

  if (["Sale/ Purchase Orders", "Sale/ Purchase Order Item"].includes(reportName)) {
    const orders = records.filter(
      (r) =>
        ["sale-orders", "purchase-orders"].includes(r.resource) &&
        (!r.payload.date || String(r.payload.date).slice(0, 10) >= start) &&
        (!r.payload.date || String(r.payload.date).slice(0, 10) <= end) &&
        (firmId === "all" || r.firmId === firmId),
    );
    const filteredOrders = orders.filter((r) => {
      const p = r.payload;
      const type = r.resource === "sale-orders" ? "Sale Order" : "Purchase Order";
      return (
        (orderTypeFilter === "All Types" || type === orderTypeFilter) &&
        (orderStatusFilter === "All Status" || String(p.status || "") === orderStatusFilter) &&
        `${p.party || p.partyName || p.name || ""} ${p.orderNo || p.orderNumber || ""}`
          .toLowerCase()
          .includes(query.toLowerCase())
      );
    });
    const orderItems = new Map<string, { name: string; quantity: number; amount: number }>();
    filteredOrders.forEach((r) => {
      const lines = Array.isArray(r.payload.items)
        ? (r.payload.items as Record<string, unknown>[])
        : [];
      lines.forEach((line) => {
        const name = String(line.name || line.itemName || "Item");
        const v = orderItems.get(name) || { name, quantity: 0, amount: 0 };
        v.quantity += num(line.qty ?? line.quantity);
        v.amount += num(
          line.total ??
            line.lineTotal ??
            num(line.qty ?? line.quantity) * num(line.price ?? line.rate),
        );
        orderItems.set(name, v);
      });
    });
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#18345d]">
        <section className="flex min-h-[66px] shrink-0 flex-wrap items-center gap-3 px-5 py-3">
          <CustomSelect
            aria-label="Date period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-9 min-w-[135px] text-[15px] font-semibold"
          >
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
            <option>Custom</option>
          </CustomSelect>
          <label>
            From{" "}
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="ml-2 h-8 border px-2"
            />
          </label>
          <CustomSelect
            aria-label="Firm"
            value={firmId}
            onChange={(e) => setFirmId(e.target.value)}
            className="h-8 border px-3"
          >
            <option value="all">ALL FIRMS</option>
            {firms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            aria-label="User"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="h-8 border px-3"
          >
            <option value="all">ALL USERS</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </CustomSelect>
          <div className="ml-auto flex gap-4">
            <button onClick={exportCsv}>
              <FileSpreadsheet size={19} />
            </button>
            <button onClick={() => window.print()}>
              <Printer size={19} />
            </button>
          </div>
        </section>
        <section className="m-2 min-h-0 flex-1 overflow-auto border">
          <div className="flex min-h-[48px] flex-wrap items-center gap-3 border-b px-3">
            <span className="text-[10px]">FILTERS</span>
            <input
              aria-label="Search party or order"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Party filter"
              className="h-7 border px-2 text-[11px]"
            />
            <CustomSelect
              aria-label="Order type"
              value={orderTypeFilter}
              onChange={(e) => setOrderTypeFilter(e.target.value)}
              className="h-7 border px-3 text-[11px]"
            >
              <option>Sale Order</option>
              <option>Purchase Order</option>
              <option>All Types</option>
            </CustomSelect>
            <CustomSelect
              aria-label="Order status"
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="h-7 border px-3 text-[11px]"
            >
              <option>All Status</option>
              {[...new Set(orders.map((r) => String(r.payload.status || "")).filter(Boolean))].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </CustomSelect>
          </div>
          <table className="w-full min-w-[900px] border-collapse text-[12px]">
            <thead className="bg-[#f3f5f8] text-left text-[#66758a]">
              <tr>
                {(reportName === "Sale/ Purchase Order Item"
                  ? ["Item Name", "Quantity", "Amount"]
                  : [
                      "Date",
                      "Order No.",
                      "Name",
                      "Due Date",
                      "Status",
                      "Type",
                      "Total",
                      "Advance",
                      "Balance",
                    ]
                ).map((h) => (
                  <th key={h} className="border-b px-2 py-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportName === "Sale/ Purchase Order Item"
                ? [...orderItems.values()].map((r, i) => (
                    <tr key={r.name} className={`h-9 ${i % 2 ? "bg-[#f7f7f7]" : ""}`}>
                      <td className="border-r px-2">{r.name}</td>
                      <td className="border-r px-2 text-right">{r.quantity}</td>
                      <td className="px-2 text-right">{money(r.amount)}</td>
                    </tr>
                  ))
                : filteredOrders.map((r, i) => {
                    const p = r.payload;
                    const amount = num(p.total ?? p.totalAmount ?? p.amount);
                    const advance = num(p.advance ?? p.advanceAmount ?? p.paid);
                    return (
                      <tr key={r.id} className={`h-9 ${i % 2 ? "bg-[#f7f7f7]" : ""}`}>
                        <td className="border-r px-2">{displayDate(p.date || r.createdAt)}</td>
                        <td className="border-r px-2">
                          {String(p.orderNo || p.orderNumber || r.title)}
                        </td>
                        <td className="border-r px-2">
                          {String(p.party || p.partyName || p.name || "—")}
                        </td>
                        <td className="border-r px-2">{displayDate(p.dueDate)}</td>
                        <td className="border-r px-2">{String(p.status || "—")}</td>
                        <td className="border-r px-2">
                          {r.resource === "sale-orders" ? "Sale" : "Purchase"}
                        </td>
                        <td className="border-r px-2 text-right">{money(amount)}</td>
                        <td className="border-r px-2 text-right">{money(advance)}</td>
                        <td className="px-2 text-right">
                          {money(num(p.balance ?? amount - advance))}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </section>
        <footer className="flex min-h-[42px] shrink-0 items-center justify-end border-t px-4 text-[12px]">
          Total Amount:{" "}
          <b className="ml-2 text-emerald-600">
            {money(
              reportName === "Sale/ Purchase Order Item"
                ? [...orderItems.values()].reduce((s, r) => s + r.amount, 0)
                : filteredOrders.reduce(
                    (s, r) => s + num(r.payload.total ?? r.payload.totalAmount ?? r.payload.amount),
                    0,
                  ),
            )}
          </b>
        </footer>
      </div>
    );
  }

  if (["Form No. 27EQ", "TCS Receivable", "TDS Payable", "TDS Receivable"].includes(reportName)) {
    const taxColumns =
      reportName === "Form No. 27EQ" || reportName === "TCS Receivable"
        ? [
            "#",
            "Party Name",
            "Invoice No.",
            "Total Value",
            "Amount Received",
            "Total Tax Collected",
            "Date of Collection",
            "Tax Name",
            "Tax Section",
            "Collection Code",
            "TCS Rate",
          ]
        : [
            "#",
            "Party Name",
            "Transaction Type",
            "Bill No.",
            "Total Amount",
            "Taxable Amount",
            reportName,
            "Date of Deduction",
            "Tax Name",
            "Tax Section",
            "Collection Code",
            "Rate",
          ];
    const taxResource =
      reportName === "TDS Payable" ? ["expenses", "purchase-bills"] : ["sale-invoices"];
    const taxRows = records
      .filter(
        (r) =>
          taxResource.includes(r.resource) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) >= start) &&
          (!r.payload.date || String(r.payload.date).slice(0, 10) <= end),
      )
      .map((r, i) => ({
        r,
        i,
        p: r.payload,
        amount: num(r.payload.total ?? r.payload.totalAmount ?? r.payload.amount),
        tax: num(r.payload.tcsAmount ?? r.payload.tcs ?? r.payload.tdsAmount ?? r.payload.tds),
      }))
      .filter((x) => x.tax > 0);
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#18345d]">
        <section className="flex min-h-[66px] shrink-0 items-center gap-4 px-5">
          <CustomSelect
            aria-label="Date period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-9 min-w-[140px] text-[15px] font-semibold"
          >
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
            <option>Custom</option>
          </CustomSelect>
          <span className="flex h-8 items-center border text-[12px]">
            <span className="bg-[#aaa] px-2 text-white">Between</span>
            <input
              type="date"
              aria-label="Start date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-[108px] px-2"
            />
            <span className="px-2">To</span>
            <input
              type="date"
              aria-label="End date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="w-[108px] px-2"
            />
          </span>
          <CustomSelect
            aria-label="Firm"
            value={firmId}
            onChange={(e) => setFirmId(e.target.value)}
            className="h-8 border px-3"
          >
            <option value="all">ALL FIRMS</option>
            {firms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </CustomSelect>
          <div className="ml-auto flex gap-5">
            <button onClick={exportCsv}>
              <FileSpreadsheet size={19} />
            </button>
            <button onClick={() => window.print()}>
              <Printer size={19} />
            </button>
          </div>
        </section>
        <section className="m-2 min-h-0 flex-1 overflow-auto border">
          <div className="flex h-[44px] items-center border-b px-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="⌕"
              className="h-8 w-[220px] border px-2"
            />
          </div>
          <table className="w-full min-w-[1300px] border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[#f3f5f8] text-left text-[#777]">
              <tr>
                {taxColumns.map((h) => (
                  <th key={h} className="border-b border-r px-2 py-2">
                    {h.toUpperCase()} <Filter size={12} className="ml-1 inline" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {taxRows
                .filter(({ p }) =>
                  `${p.party || p.partyName || ""}`.toLowerCase().includes(query.toLowerCase()),
                )
                .map(({ r, i, p, amount, tax }) => (
                  <tr key={r.id} className={`h-9 ${i % 2 ? "bg-[#f3f5f8]" : ""}`}>
                    <td className="border-r px-2">{i + 1}</td>
                    <td className="border-r px-2">{String(p.party || p.partyName || "—")}</td>
                    <td className="border-r px-2">
                      {String(p.invoiceNo || p.referenceNo || r.title)}
                    </td>
                    <td className="border-r px-2 text-right">{money(amount)}</td>
                    <td className="border-r px-2 text-right">
                      {money(num(p.paid ?? p.amountReceived))}
                    </td>
                    <td className="border-r px-2 text-right">{money(tax)}</td>
                    <td className="border-r px-2">
                      {displayDate(p.taxDate || p.date || r.createdAt)}
                    </td>
                    <td className="border-r px-2">{String(p.taxName || "—")}</td>
                    <td className="border-r px-2">{String(p.taxSection || "—")}</td>
                    <td className="border-r px-2">{String(p.collectionCode || "—")}</td>
                    <td className="px-2">{String(p.taxRate || p.tcsRate || p.tdsRate || "—")}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!taxRows.length && (
            <div className="flex h-[55vh] flex-col items-center justify-center text-[13px] text-[#758198]">
              <span className="mb-2 text-4xl text-[#e4e6e9]">▤</span>
              <b className="text-[#202b3e]">No Data Available!</b>
              <p>Please try again after making relevant changes.</p>
            </div>
          )}
        </section>
        <footer className="flex h-10 shrink-0 items-center justify-between border-t px-4 text-[12px]">
          <span>
            Total Sale With TCS:{" "}
            <b className="text-emerald-600">{money(taxRows.reduce((s, r) => s + r.amount, 0))}</b>
          </span>
          <span>
            Total Tax:{" "}
            <b className="text-emerald-600">{money(taxRows.reduce((s, r) => s + r.tax, 0))}</b>
          </span>
        </footer>
      </div>
    );
  }

  if (reportName === "All Transactions")
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center justify-between px-1 pb-1">
          <div>
            <h1 className="m-0 text-lg font-semibold">All Transactions</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › All Transactions</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
            >
              <FileSpreadsheet size={16} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
              aria-label="Print report"
            >
              <Printer size={17} />
            </button>
          </div>
        </header>
        <section className="flex min-h-[66px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <CustomSelect
              aria-label="Date period"
              value={period}
              onChange={(e) => setPeriodRange(e.target.value)}
              className="h-9 min-w-[140px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm font-medium text-[#202b38] outline-none focus:border-[#47698c]"
            >
              <option>This Month</option>
              <option>Last Month</option>
              <option>This Year</option>
              <option>All Time</option>
              <option>Custom</option>
            </CustomSelect>
            <span className="flex h-9 items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 text-sm">
              <input
                aria-label="Start date"
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setPeriod("Custom");
                }}
                className="w-[126px] bg-transparent text-sm outline-none"
              />
              <span className="text-[#64748b]">To</span>
              <input
                aria-label="End date"
                type="date"
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setPeriod("Custom");
                }}
                className="w-[126px] bg-transparent text-sm outline-none"
              />
            </span>
          </div>
          <CustomSelect
            aria-label="Firm"
            value={firmId}
            onChange={(e) => setFirmId(e.target.value)}
            className="h-9 w-[145px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
          >
            <option value="all">All Firms</option>
            {firms.map((firm) => (
              <option key={firm.id} value={firm.id}>
                {firm.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            aria-label="User"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="h-9 w-[145px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
          >
            <option value="all">All Users</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </CustomSelect>
          <CustomSelect
            aria-label="Transaction type"
            value={transactionTypeFilter}
            onChange={(e) => setTransactionTypeFilter(e.target.value)}
            className="h-9 w-[185px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
          >
            <option>All Transaction</option>
            {transactionTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </CustomSelect>
        </section>
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
          <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#dce2ea] px-4">
            <h2 className="m-0 text-base font-semibold">Transactions</h2>
            <input
              aria-label="Search all transactions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search all transactions"
              className="h-9 w-[230px] rounded-md border border-[#dce2ea] px-3 text-sm outline-none focus:border-[#47698c]"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[1260px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] font-semibold text-[#707070]">
                <tr>
                  {tableColumns.map((heading) => (
                    <th key={heading} className="h-[40px] border-b border-r border-[#dce2ea] px-2">
                      <span className="flex items-center justify-between gap-2">
                        {heading === "Received/Paid" ? "RECEIVED/PAID" : heading.toUpperCase()}
                        {heading !== "#" && heading !== "Print / Share" && (
                          <Filter size={13} className="shrink-0 text-[#777]" />
                        )}
                      </span>
                    </th>
                  ))}
                  <th className="w-9 border-b border-[#dce2ea]" />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={tableColumns.length + 1}
                      className="py-20 text-center text-sm text-[#7b8491]"
                    >
                      Loading transactions…
                    </td>
                  </tr>
                ) : visible.length ? (
                  visible.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`h-[40px] border-b border-[#ececec] ${index % 2 ? "bg-[#f3f5f8]" : "bg-white"} hover:bg-[#eef3f8]`}
                    >
                      {tableColumns.map((column) => (
                        <td
                          key={column}
                          className={`border-r border-[#e3e3e3] px-2 ${["Total", "Received/Paid", "Balance"].includes(column) ? "text-right" : ""}`}
                        >
                          {column === "Print / Share" ? (
                            <div className="flex items-center justify-center gap-3">
                              <button
                                type="button"
                                title="Print transaction"
                                onClick={() => window.print()}
                                className="text-[#788399] hover:text-[#47698c]"
                              >
                                <Printer size={17} />
                              </button>
                              <button
                                type="button"
                                title="Share transaction"
                                onClick={() =>
                                  void navigator.clipboard?.writeText(
                                    `${row.name} ${row.type}: ${money(row.amount)}`,
                                  )
                                }
                                className="text-[#788399] hover:text-[#47698c]"
                              >
                                <Share2 size={17} />
                              </button>
                            </div>
                          ) : ["Total", "Received/Paid", "Balance"].includes(column) ? (
                            money(Number(cellValue(row, column)))
                          ) : (
                            cellValue(row, column)
                          )}
                        </td>
                      ))}
                      <td className="relative text-center">
                        <button
                          type="button"
                          aria-label={`More actions for ${row.name || row.type}`}
                          aria-expanded={actionMenuId === row.id}
                          onClick={() =>
                            setActionMenuId((current) => (current === row.id ? "" : row.id))
                          }
                          className="grid h-8 w-full place-items-center text-[#788399]"
                        >
                          <EllipsisVertical size={17} />
                        </button>
                        {actionMenuId === row.id && (
                          <div className="absolute right-2 top-8 z-30 w-48 rounded-md bg-white py-1 text-left shadow-xl ring-1 ring-black/10">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(
                                  JSON.stringify({
                                    name: row.name,
                                    type: row.type,
                                    reference: row.reference,
                                    date: row.date,
                                    amount: row.amount,
                                  }),
                                );
                                setActionMenuId("");
                              }}
                              className="block w-full px-3 py-2 text-[13px] hover:bg-slate-50"
                            >
                              Copy transaction details
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={tableColumns.length + 1}
                      className="py-20 text-center text-[13px] text-[#333]"
                    >
                      No transactions to show
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );

  if (reportName === "Trial Balance Report") {
    const branches = (nodes: TrialBalanceNode[]): string[] =>
      nodes.flatMap((node) => (node.children?.length ? [node.id, ...branches(node.children)] : []));
    const branchIds = branches(trialBalanceNodes);
    const expandedAll = branchIds.every((id) => expandedTrialBalance.has(id));
    const setAllExpanded = () =>
      setExpandedTrialBalance(expandedAll ? new Set() : new Set(branchIds));
    const leaves = trialLeaves(trialBalanceNodes);
    const totalDebit = leaves.reduce((s, n) => s + (n.closing > 0 ? n.closing : 0), 0);
    const totalCredit = leaves.reduce((s, n) => s + (n.closing < 0 ? Math.abs(n.closing) : 0), 0);
    const workingTotals = [
      leaves.reduce((s, n) => s + n.debit, 0),
      leaves.reduce((s, n) => s + n.credit, 0),
    ];
    const exportTrialBalance = () => {
      const headings = showWorkingTrialBalance
        ? ["Account", "Opening Balance", "Period Debit", "Period Credit", "Closing Balance"]
        : ["Account", "Closing Debit", "Closing Credit"];
      const rows: string[][] = [headings];
      const append = (nodes: TrialBalanceNode[], indent = "") =>
        nodes.forEach((node) => {
          const fields = showWorkingTrialBalance
            ? [
                `${Math.round(Math.abs(node.opening)).toLocaleString("en-IN")} ${node.opening > 0 ? "Dr." : node.opening < 0 ? "Cr." : "Dr."}`,
                node.debit,
                node.credit,
                `${Math.round(Math.abs(node.closing)).toLocaleString("en-IN")} ${node.closing > 0 ? "Dr." : node.closing < 0 ? "Cr." : "Dr."}`,
              ]
            : [node.closing > 0 ? node.closing : 0, node.closing < 0 ? Math.abs(node.closing) : 0];
          rows.push([
            `${indent}${node.label}`,
            ...fields.map((v) => String(typeof v === "number" ? Math.round(v) : v)),
          ]);
          if (node.children) append(node.children, `${indent}  `);
        });
      append(trialBalanceNodes);
      rows.push([
        "Total",
        ...(showWorkingTrialBalance ? ["", ...workingTotals, ""] : [totalDebit, totalCredit]).map(
          (v) => String(typeof v === "number" ? Math.round(v) : v),
        ),
      ]);
      downloadExcelWorkbook("trial-balance-report", {
        headers: rows[0],
        rows: rows.slice(1),
        sheetName: "Trial Balance",
      });
    };
    const format = (v: number) => (v ? Math.round(v).toLocaleString("en-IN") : "---");
    if (trialAccountSummary) {
      const accountBalance = (value: number) =>
        `${Math.round(Math.abs(value)).toLocaleString("en-IN")} ${value < 0 ? "Cr." : "Dr."}`;
      const periodDebit = trialAccountSummary.months.reduce((sum, month) => sum + month.debit, 0);
      const periodCredit = trialAccountSummary.months.reduce((sum, month) => sum + month.credit, 0);
      const closingBalance =
        trialAccountSummary.months.at(-1)?.closing ?? trialAccountSummary.account.opening;
      const exportSummary = () => {
        const rows = [
          ["Month", "Debit", "Credit", "Closing Balance"],
          ...trialAccountSummary.months.map((month) => [
            month.label,
            String(Math.round(month.debit)),
            String(Math.round(month.credit)),
            accountBalance(month.closing),
          ]),
          [
            "Total",
            String(Math.round(periodDebit)),
            String(Math.round(periodCredit)),
            accountBalance(closingBalance),
          ],
        ];
        downloadExcelWorkbook(
          `${trialAccountSummary.account.label.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}-transaction-summary`,
          { headers: rows[0], rows: rows.slice(1), sheetName: "Transaction Summary" },
        );
      };
      return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#eef2f5] text-[#202b38]">
          <header className="flex h-[58px] shrink-0 items-center justify-between border-b border-[#d9e2eb] bg-white px-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Back to Trial Balance Report"
                onClick={() => setSelectedTrialAccount(null)}
                className="grid h-8 w-8 place-items-center rounded-full hover:bg-slate-100"
              >
                <ArrowLeft size={18} />
              </button>
              <h1 className="m-0 text-lg font-semibold">Transaction Summary</h1>
            </div>
            <div className="flex items-center gap-5">
              <button
                type="button"
                title="PDF"
                onClick={() => window.print()}
                className="text-[#e14242]"
              >
                PDF
              </button>
              <button
                type="button"
                title="Excel Report"
                onClick={exportSummary}
                className="text-[#128348]"
              >
                XLS
              </button>
            </div>
          </header>
          <section className="m-1 flex min-h-[58px] shrink-0 items-center justify-end gap-4 border border-[#dce2ea] bg-white px-4 text-[14px]">
            <span>
              Account Name: <b>{trialAccountSummary.account.label}</b>
            </span>
            <span className="border-l border-[#dce2ea] pl-4">
              Opening Balance: <b>{accountBalance(trialAccountSummary.account.opening)}</b>
            </span>
          </section>
          <section className="m-1 min-h-0 flex-1 overflow-auto border border-[#dce2ea] bg-white">
            <table className="w-full min-w-[760px] border-collapse text-[12px]">
              <colgroup>
                <col className="w-[48%]" />
                <col className="w-[18%]" />
                <col className="w-[18%]" />
                <col className="w-[16%]" />
              </colgroup>
              <thead className="sticky top-0 bg-[#f3f5f8] text-[10px] font-medium text-[#777]">
                <tr>
                  <th rowSpan={2} className="border-b border-r border-[#dce2ea] px-3 text-left">
                    MONTH
                  </th>
                  <th colSpan={2} className="border-b border-r border-[#dce2ea] py-2 text-center">
                    TRANSACTIONS IN THE PERIOD
                  </th>
                  <th rowSpan={2} className="border-b border-r border-[#dce2ea] px-3 text-right">
                    CLOSING BALANCE
                  </th>
                </tr>
                <tr>
                  <th className="border-b border-r border-[#dce2ea] px-3 py-2 text-right">DEBIT</th>
                  <th className="border-b border-r border-[#dce2ea] px-3 py-2 text-right">
                    CREDIT
                  </th>
                </tr>
              </thead>
              <tbody>
                {trialAccountSummary.months.map((month, index) => (
                  <tr
                    key={month.key}
                    className={`h-[32px] ${index % 2 ? "bg-[#f7f7f7]" : "bg-white"}`}
                  >
                    <td className="border-r border-[#dce2ea] px-3">{month.label}</td>
                    <td className="border-r border-[#dce2ea] px-3 text-right tabular-nums">
                      {Math.round(month.debit).toLocaleString("en-IN")}
                    </td>
                    <td className="border-r border-[#dce2ea] px-3 text-right tabular-nums">
                      {Math.round(month.credit).toLocaleString("en-IN")}
                    </td>
                    <td className="px-3 text-right tabular-nums">
                      {accountBalance(month.closing)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-[#e2f1ff] text-[14px] font-semibold text-[#47698c]">
                <tr className="h-[52px]">
                  <td className="px-3">Total</td>
                  <td className="px-3 text-right tabular-nums">
                    {Math.round(periodDebit).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 text-right tabular-nums">
                    {Math.round(periodCredit).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 text-right tabular-nums">{accountBalance(closingBalance)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
        <header className="flex shrink-0 items-center justify-between px-1 pb-3">
          <div>
            <h1 className="m-0 text-lg font-semibold">Trial Balance Report</h1>
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Trial Balance Report</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Export Trial Balance"
              onClick={exportTrialBalance}
              className="rounded-md border border-[#dce2ea] bg-white px-3 py-1.5 text-xs font-semibold text-[#47698c] hover:bg-[#f8fafc]"
            >
              Export
            </button>
            <button
              type="button"
              title="Print Trial Balance"
              onClick={() => window.print()}
              className="grid h-8 w-8 place-items-center rounded-md border border-[#dce2ea] bg-white text-[#47698c] hover:bg-[#f8fafc]"
            >
              <Printer size={15} />
            </button>
          </div>
        </header>
        <section className="mb-3 flex min-h-[46px] shrink-0 flex-wrap items-center gap-3 rounded-md border border-[#dce2ea] bg-white px-3 py-2 text-sm">
          <span className="font-medium">Period :</span>
          <CustomSelect
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-8 rounded border border-[#dce2ea] bg-white px-3"
          >
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
            <option>Custom</option>
          </CustomSelect>
          <span className="flex h-8 items-center gap-2 rounded border border-[#dce2ea] bg-white px-3">
            <CalendarDays size={14} />
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[112px] bg-transparent outline-none"
            />
            <span>To</span>
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setPeriod("Custom");
              }}
              className="w-[112px] bg-transparent outline-none"
            />
          </span>
          <label className="flex items-center gap-2 border-l border-[#dce2ea] pl-4">
            <input
              type="checkbox"
              checked={showWorkingTrialBalance}
              onChange={(e) => setShowWorkingTrialBalance(e.target.checked)}
              className="accent-[#47698c]"
            />
            Show working trial balance
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showZeroBalances}
              onChange={(e) => setShowZeroBalances(e.target.checked)}
              className="accent-[#47698c]"
            />
            Show 0 balances account
          </label>
        </section>
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
          <div className="flex h-[48px] shrink-0 items-center border-b px-4">
            <button
              type="button"
              onClick={setAllExpanded}
              className="flex items-center gap-2 text-[12px] font-medium text-[#47698c]"
            >
              {expandedAll ? <ChevronDown size={15} /> : <ChevronRight size={15} />}{" "}
              {expandedAll ? "Collapse all accounts" : "Expand all accounts"}
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[1050px] border-collapse text-[12px]">
              <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[10px] font-medium text-[#777]">
                <tr>
                  <th rowSpan={2} className="border-b border-r border-[#dce2ea] px-3 text-left">
                    ACCOUNT
                  </th>
                  {showWorkingTrialBalance && (
                    <th rowSpan={2} className="border-b border-r border-[#dce2ea] px-3 text-right">
                      OPENING BALANCE
                    </th>
                  )}
                  {showWorkingTrialBalance ? (
                    <th colSpan={2} className="border-b border-r border-[#dce2ea] py-2 text-center">
                      TRANSACTIONS IN THE PERIOD
                    </th>
                  ) : (
                    <th colSpan={2} className="border-b border-r border-[#dce2ea] py-2 text-center">
                      CLOSING BALANCE
                    </th>
                  )}
                  {showWorkingTrialBalance && (
                    <th rowSpan={2} className="border-b border-r border-[#dce2ea] px-3 text-right">
                      CLOSING BALANCE
                    </th>
                  )}
                </tr>
                <tr>
                  <th className="border-b border-r border-[#dce2ea] px-3 py-2 text-right">DEBIT</th>
                  <th className="border-b border-r border-[#dce2ea] px-3 py-2 text-right">
                    CREDIT
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={showWorkingTrialBalance ? 5 : 3}
                      className="py-16 text-center text-[#6285a8]"
                    >
                      Loading trial balance…
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td
                      colSpan={showWorkingTrialBalance ? 5 : 3}
                      className="py-16 text-center text-rose-700"
                    >
                      {error}
                    </td>
                  </tr>
                ) : (
                  <>
                    {renderTrialBalanceNodes(trialBalanceNodes)}
                    <tr className="h-[44px] border-t-2 border-[#d3dbe6] bg-[#e2f1ff] font-semibold">
                      <td className="px-3">Total</td>
                      {showWorkingTrialBalance ? (
                        <>
                          <td></td>
                          <td className="border-l border-[#dce2ea] px-3 text-right">
                            {format(workingTotals[0])}
                          </td>
                          <td className="border-l border-[#dce2ea] px-3 text-right">
                            {format(workingTotals[1])}
                          </td>
                          <td></td>
                        </>
                      ) : (
                        <>
                          {[totalDebit, totalCredit].map((v, i) => (
                            <td key={i} className="border-l border-[#dce2ea] px-3 text-right">
                              {format(v)}
                            </td>
                          ))}
                        </>
                      )}
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38]">
      <header
        className={`flex shrink-0 items-center justify-between px-1 ${reportName === "Cash flow" ? "pb-1" : "h-8"}`}
      >
        <div>
          <h1
            className={`m-0 font-semibold ${reportName === "Cash flow" ? "text-lg" : "text-base"}`}
          >
            {reportName}
          </h1>
          {reportName === "Cash flow" ? (
            <p className="mt-0.5 text-sm text-[#64748b]">Reports › Cash Flow</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
          >
            <Download size={16} />
          </button>
          <button
            onClick={() => window.print()}
            className="grid h-8 w-8 place-items-center rounded text-[#64748b] hover:bg-white hover:text-[#47698c]"
            aria-label="Print report"
          >
            <Printer size={18} />
          </button>
        </div>
      </header>
      <section
        className={`flex shrink-0 flex-wrap items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-4 py-3 text-sm shadow-sm ${reportName === "Cash flow" ? "min-h-[52px]" : "min-h-[68px]"}`}
      >
        <span className="mr-1 font-medium text-[#4e5b70]">
          {reportName === "Day book"
            ? "Date:"
            : ["Trial Balance Report", "Balance Sheet"].includes(reportName)
              ? "Period :"
              : reportName === "Cash flow"
                ? "Date"
                : "Filter by :"}
        </span>
        {reportName !== "Day book" && reportName !== "Cash flow" && (
          <CustomSelect
            aria-label="Date period"
            value={period}
            onChange={(e) => setPeriodRange(e.target.value)}
            className="h-9 rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
          >
            <option>This Month</option>
            <option>Last Month</option>
            <option>This Year</option>
            <option>All Time</option>
            <option>Custom</option>
          </CustomSelect>
        )}
        <span className="flex h-9 items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3">
          <CalendarDays size={15} className="text-[#66758b]" />
          <input
            aria-label={reportName === "Day book" ? "Date" : "Start date"}
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (reportName === "Day book") setEnd(e.target.value);
              else setPeriod("Custom");
            }}
            className="w-[126px] bg-transparent text-xs outline-none"
          />
          {reportName !== "Day book" && (
            <>
              <span>To</span>
              <input
                aria-label="End date"
                type="date"
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setPeriod("Custom");
                }}
                className="w-[126px] bg-transparent text-xs outline-none"
              />
            </>
          )}
        </span>
        {!["Trial Balance Report", "Balance Sheet"].includes(reportName) && (
          <>
            <CustomSelect
              aria-label="Firm"
              value={firmId}
              onChange={(e) => setFirmId(e.target.value)}
              className="h-9 min-w-[118px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
            >
              <option value="all">All Firms</option>
              {firms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </CustomSelect>
            {reportName !== "Day book" && (
              <CustomSelect
                aria-label="User"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="h-9 min-w-[118px] rounded-md border border-[#dce2ea] bg-white px-3 text-sm outline-none focus:border-[#47698c]"
              >
                <option value="all">All Users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </CustomSelect>
            )}
          </>
        )}
        {reportName === "Trial Balance Report" && (
          <div className="ml-3 flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={showWorkingTrialBalance}
                onChange={(e) => setShowWorkingTrialBalance(e.target.checked)}
              />
              Show working trial balance
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={showZeroBalances}
                onChange={(e) => setShowZeroBalances(e.target.checked)}
              />
              Show 0 balances account
            </label>
          </div>
        )}
        {reportName !== "Cash flow" && (
          <span className="ml-auto text-sm text-[#64748b]">{displayRows.length} records</span>
        )}
      </section>
      {!["Trial Balance Report", "Balance Sheet"].includes(reportName) && (
        <section
          className={`flex shrink-0 items-start overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm ${reportName === "Cash flow" ? "min-h-[58px]" : "min-h-[90px]"}`}
        >
          <div className="grid w-full grid-cols-1 sm:grid-cols-3">
            {["Day book", "Cash flow"].includes(reportName) ? (
              <>
                <div
                  className={`border-b border-[#dce2ea] ${reportName === "Cash flow" ? "p-2" : "p-4"} last:border-b-0 sm:border-b-0 sm:border-r`}
                >
                  <p
                    className={`m-0 ${reportName === "Cash flow" ? "text-[10px]" : "text-sm"} text-[#64748b]`}
                  >
                    Total Money-In
                  </p>
                  <b
                    className={`mt-1 block ${reportName === "Cash flow" ? "text-base" : "text-lg"} text-[#202b38]`}
                  >
                    {money(moneyIn)}
                  </b>
                </div>
                <div
                  className={`border-b border-[#dce2ea] ${reportName === "Cash flow" ? "p-2" : "p-4"} last:border-b-0 sm:border-b-0 sm:border-r`}
                >
                  <p
                    className={`m-0 ${reportName === "Cash flow" ? "text-[10px]" : "text-sm"} text-[#64748b]`}
                  >
                    Total Money-Out
                  </p>
                  <b
                    className={`mt-1 block ${reportName === "Cash flow" ? "text-base" : "text-lg"} text-[#202b38]`}
                  >
                    {money(moneyOut)}
                  </b>
                </div>
                <div className={reportName === "Cash flow" ? "p-2" : "p-4"}>
                  <p
                    className={`m-0 ${reportName === "Cash flow" ? "text-[10px]" : "text-sm"} text-[#64748b]`}
                  >
                    Closing Cash-in Hand
                  </p>
                  <b
                    className={`mt-1 block ${reportName === "Cash flow" ? "text-base" : "text-lg"}`}
                  >
                    {money(runningBalance)}
                  </b>
                </div>
              </>
            ) : (
              <>
                <div className="border-b border-[#dce2ea] p-4 last:border-b-0 sm:border-b-0 sm:border-r">
                  <p className="m-0 text-sm text-[#64748b]">{reportName} Amount</p>
                  <b className="mt-1 block text-lg">{money(total)}</b>
                </div>
                <div className="border-b border-[#dce2ea] p-4 last:border-b-0 sm:border-b-0 sm:border-r">
                  <p className="m-0 text-sm text-[#64748b]">Paid / Received</p>
                  <b className="mt-1 block text-lg">{money(paid)}</b>
                </div>
                <div className="p-4">
                  <p className="m-0 text-sm text-[#64748b]">Outstanding</p>
                  <b className="mt-1 block text-lg">
                    {money(visible.reduce((sum, row) => sum + row.balance, 0))}
                  </b>
                </div>
              </>
            )}
          </div>
        </section>
      )}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
        <div
          className={`flex shrink-0 items-center justify-between border-b px-4 ${reportName === "Cash flow" ? "h-[44px]" : "h-[56px]"}`}
        >
          <h2 className="m-0 text-base font-semibold">
            {reportName === "Day book" || reportName === "All Transactions"
              ? "Transactions"
              : reportName}
          </h2>
          <div className="flex items-center gap-2">
            {searchOpen && (
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search report"
                className="h-8 w-56 rounded border border-slate-200 px-2 text-sm outline-none"
              />
            )}
            <button
              aria-label="Search report"
              onClick={() => {
                setSearchOpen((v) => !v);
                setQuery("");
              }}
              className="grid h-8 w-8 place-items-center rounded text-[#75849a] hover:bg-slate-100"
            >
              <Search size={19} />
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
          <table
            className={`w-full border-collapse text-left ${reportName === "Cash flow" ? "min-w-[900px] text-xs" : "min-w-[980px] text-sm"}`}
          >
            <thead className="sticky top-0 z-10 bg-[#f7f8fa] text-xs text-[#66758a]">
              <tr>
                {tableColumns.map((h) => (
                  <th key={h} className="border-b border-r border-[#e3e5e8] px-3 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={tableColumns.length}
                    className="py-16 text-center text-sm text-[#6285a8]"
                  >
                    Loading {reportName.toLowerCase()}…
                  </td>
                </tr>
              ) : (
                displayRows.map((r, i) => (
                  <tr
                    key={r.id}
                    className={`${reportName === "Cash flow" ? "h-[38px]" : "h-[46px]"} border-b border-slate-100 ${i % 2 ? "bg-[#f3f5f8]" : "bg-white"} hover:bg-[#eef3f8]`}
                  >
                    {tableColumns.map((column) => (
                      <td
                        key={column}
                        className={`border-r px-3 py-2 ${isMoneyColumn(column) || ["Quantity", "In Stock"].includes(column) ? "text-right" : ""} ${reportName === "Cash flow" && column === "Cash In" ? "font-medium text-emerald-700" : ""} ${reportName === "Cash flow" && column === "Cash Out" ? "font-medium text-rose-600" : ""}`}
                      >
                        {column === "Print / Share" && reportName === "Cash flow" ? (
                          <div className="flex justify-center gap-2">
                            <button
                              type="button"
                              title="Print transaction"
                              aria-label="Print transaction"
                              onClick={() => printCashFlowDocument(r)}
                              className="text-[#64748b] hover:text-[#173659]"
                            >
                              <Printer size={14} />
                            </button>
                            <button
                              type="button"
                              title="Share via WhatsApp"
                              aria-label="Share via WhatsApp"
                              onClick={() => void shareCashFlowOnWhatsApp(r)}
                              className="text-[#64748b] hover:text-[#173659]"
                            >
                              <Share2 size={14} />
                            </button>
                          </div>
                        ) : column === "Print / Share" ? (
                          <div className="flex justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => window.print()}
                              className="text-[#47698c] hover:underline"
                            >
                              Print
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void navigator.clipboard?.writeText(
                                  `${reportName}: ${r.name}, ${money(r.amount)}`,
                                )
                              }
                              className="text-[#47698c] hover:underline"
                            >
                              Share
                            </button>
                          </div>
                        ) : isMoneyColumn(column) && typeof cellValue(r, column) === "number" ? (
                          money(Number(cellValue(r, column)))
                        ) : (
                          cellValue(r, column)
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
              {!loading && displayRows.length === 0 && (
                <tr>
                  <td
                    colSpan={tableColumns.length}
                    className="py-16 text-center text-sm text-[#6285a8]"
                  >
                    No records found for this report and date range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
