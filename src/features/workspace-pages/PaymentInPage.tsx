"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import AmountText from "@/components/ui/AmountText";
import FirstUseEmptyState from "@/components/ui/FirstUseEmptyState";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  CirclePlus,
  FileSpreadsheet,
  Eye,
  MoreVertical,
  Plus,
  Printer,
  Search,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import AddPartyModal, { type PartyData } from "@/features/parties/AddPartyModal";
import { useBusinessName } from "@/context/BusinessContext";
import { downloadExcelWorkbook } from "@/lib/excelExport";

type RecordRow = {
  id: string;
  firmId?: string | null;
  title: string;
  status: string;
  payload: Record<string, unknown>;
};
type Party = { id: string; title: string; payload: Record<string, unknown>; status: string };
type Business = {
  id: string;
  name?: string;
  phone?: string;
  firms?: { id: string; name: string }[];
};
type User = { id: string; name: string };
type PaymentReportField =
  | "date"
  | "invoiceNo"
  | "party"
  | "total"
  | "paymentType"
  | "received"
  | "balance"
  | "itemDetails"
  | "description"
  | "paymentStatus";
const paymentReportFields: { key: PaymentReportField; label: string; checked: boolean }[] = [
  { key: "date", label: "Date", checked: true },
  { key: "invoiceNo", label: "Invoice No.", checked: true },
  { key: "party", label: "Party Name", checked: true },
  { key: "total", label: "Total", checked: true },
  { key: "paymentType", label: "Payment Type", checked: true },
  { key: "received", label: "Received/Paid", checked: true },
  { key: "balance", label: "Balance Due", checked: true },
  { key: "itemDetails", label: "Item Details", checked: false },
  { key: "description", label: "Description", checked: false },
  { key: "paymentStatus", label: "Payment Status", checked: false },
];
const money = (value: unknown) => (
  <AmountText
    value={value}
    formatted={`₹ ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
  />
);
const iso = (date: Date) => date.toISOString().slice(0, 10);
const displayDate = (value: unknown) => {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN");
};
const reportMoney = (value: unknown) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] ||
      character,
  );

function Entry({
  business,
  onClose,
  onSaved,
  direction = "in",
}: {
  business: Business;
  onClose: () => void;
  onSaved: (id: string) => void;
  direction?: "in" | "out";
}) {
  const isOut = direction === "out";
  const { settings, firmId: activeFirmId } = useBusinessName();
  const [parties, setParties] = useState<Party[]>([]);
  const [partyId, setPartyId] = useState("");
  const [date, setDate] = useState(iso(new Date()));
  const [paymentType, setPaymentType] = useState("Cash");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [partyQuery, setPartyQuery] = useState("");
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showAddParty, setShowAddParty] = useState(false);
  useEffect(() => {
    const closeDropdowns = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-payment-party-dropdown]")) return;
      setPartyMenuOpen(false);
    };
    document.addEventListener("mousedown", closeDropdowns);
    return () => document.removeEventListener("mousedown", closeDropdowns);
  }, []);
  const [receiptNo] = useState(() => {
    const number = `${isOut ? "PAY" : "RCPT"}-${Date.now().toString().slice(-6)}`;
    if (isOut) return number;
    const firm = business.firms?.find((item) => item.id === activeFirmId) || business.firms?.[0];
    const byFirm = (settings.transactionPrefixes || {}) as Record<string, Record<string, string>>;
    const selected = String(byFirm[activeFirmId || firm?.id || business.id]?.paymentIn || "None");
    const prefix =
      selected === "KN"
        ? (firm?.name || business.name || "")
            .split(/\s+/)
            .filter(Boolean)
            .map((part) => part[0])
            .join("")
            .toUpperCase()
        : selected === "None"
          ? ""
          : selected;
    return prefix ? `${prefix}-${number}` : number;
  });
  const party = parties.find((row) => row.id === partyId);
  useEffect(() => {
    fetch(`/api/v1/parties?businessId=${encodeURIComponent(business.id)}`)
      .then((response) => response.json())
      .then((result) =>
        setParties((result.data || []).filter((row: Party) => row.status === "ACTIVE")),
      )
      .catch(() => setError("Could not load parties."));
  }, [business.id]);
  useEffect(() => {
    if (!partyId) return setBalance(null);
    fetch(`/api/v1/parties/${partyId}/activity?businessId=${encodeURIComponent(business.id)}`)
      .then((response) => response.json())
      .then((result) => setBalance(Number(result.data?.balance || 0)))
      .catch(() => setBalance(null));
  }, [partyId, business.id]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!party) return setError("Select a party.");
    if (Number(amount) <= 0) return setError("Enter an amount greater than zero.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/payment-${direction}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          firmId: activeFirmId || business.firms?.[0]?.id || null,
          partyId,
          party: party.title,
          receiptNo,
          date,
          paymentType,
          amount: Number(amount),
          notes,
          linkToInvoices: Boolean(settings.linkPaymentsToInvoices),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save payment.");
      if (paymentType === "Cheque") {
        const chequeResponse = await fetch("/api/v1/cheque-payment-sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: business.id,
            sourceTransactionId: result.data.id,
            sourceResource: isOut ? "payment-out" : "payment-in",
            isCheque: true,
            referenceNo: receiptNo,
            amount: Number(amount),
            date,
          }),
        });
        const chequeResult = await chequeResponse.json();
        if (!chequeResponse.ok)
          throw new Error(
            chequeResult.error || "Payment saved, but cheque details could not be recorded.",
          );
      }
      onSaved(result.data.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save payment.");
    } finally {
      setBusy(false);
    }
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
    setPartyId(result.data.id);
  };
  return (
    <div
      className="fixed inset-0 z-[12000] grid place-items-center bg-black/45 p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <form
        onSubmit={save}
        className="relative flex w-full max-w-[540px] flex-col overflow-visible rounded-md bg-white shadow-2xl"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#dce2ea] px-5">
          <h2 className="text-base font-semibold text-[#202b38]">
            Add Payment-{isOut ? "Out" : "In"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-lg leading-none text-[#71839a] hover:text-[#202b38]"
          >
            ×
          </button>
        </header>
        <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <div className="relative sm:col-span-2" data-payment-party-dropdown>
            <label className="mb-1.5 block text-sm font-medium text-[#344b68]">Party</label>
            <div className="relative">
              <input
                autoFocus
                value={party ? party.title : partyQuery}
                onFocus={() => setPartyMenuOpen(true)}
                onChange={(event) => {
                  setPartyId("");
                  setPartyQuery(event.target.value);
                  setPartyMenuOpen(true);
                }}
                placeholder="Select party"
                className="h-10 w-full rounded border border-[#dce2ea] bg-white px-3 pr-9 text-sm text-[#202b38] outline-none focus:border-[#47698c]"
              />
              <ChevronDown
                className="pointer-events-none absolute right-3 top-3 text-[#6d7f93]"
                size={16}
              />
            </div>
            {partyMenuOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 w-full max-w-[calc(100vw-48px)] rounded border border-[#dce2ea] bg-white shadow-lg sm:min-w-[420px]">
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
                <div className="max-h-48 overflow-y-auto">
                  {parties
                    .filter(
                      (row) =>
                        !partyQuery.trim() ||
                        row.title.toLowerCase().includes(partyQuery.trim().toLowerCase()) ||
                        String(row.payload?.phone || "").includes(partyQuery.trim()),
                    )
                    .map((row) => {
                      const partyBalance = Number(
                        row.payload?.balance ?? row.payload?.currentBalance ?? row.payload?.openingBalance ?? 0,
                      );
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setPartyId(row.id);
                            setPartyQuery("");
                            setPartyMenuOpen(false);
                          }}
                          className="flex min-h-[42px] w-full items-center justify-between border-t border-slate-100 px-3 text-left text-xs hover:bg-blue-50"
                        >
                          <span>
                            <span className="block font-medium text-[#243653]">{row.title}</span>
                            {Boolean(row.payload?.phone) && (
                              <span className="text-[10px] text-slate-400">
                                {String(row.payload?.phone)}
                              </span>
                            )}
                          </span>
                          <span className="flex items-center gap-1 font-medium text-[#243653]">
                            {money(Math.abs(partyBalance))}
                            {partyBalance < 0 ? (
                              <ArrowUpRight
                                size={15}
                                className="rounded-sm bg-[#ff6b70] text-white"
                              />
                            ) : (
                              <ArrowDownRight
                                size={15}
                                className="rounded-sm bg-[#27bca9] text-white"
                              />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  {!parties.some(
                    (row) =>
                      !partyQuery.trim() ||
                      row.title.toLowerCase().includes(partyQuery.trim().toLowerCase()) ||
                      String(row.payload?.phone || "").includes(partyQuery.trim()),
                  ) && <p className="m-0 px-3 py-3 text-xs text-slate-500">No party found.</p>}
                </div>
              </div>
            )}
          </div>
          {balance !== null && !partyMenuOpen && (
            <p className="-mt-2 text-xs text-[#64748b] sm:col-span-2">
              Party Balance: {money(Math.abs(balance))}
            </p>
          )}
          <label className="block text-sm font-medium text-[#344b68]">
            Receipt No.
            <input
              readOnly
              value={receiptNo}
              className="mt-1.5 h-10 w-full rounded border border-[#e2e8f0] bg-[#f3f5f8] px-3 text-sm font-normal text-[#64748b]"
            />
          </label>
          <label className="block text-sm font-medium text-[#344b68]">
            Date
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1.5 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-sm font-normal text-[#202b38] outline-none focus:border-[#47698c]"
            />
          </label>
          <label className="block text-sm font-medium text-[#344b68]">
            {isOut ? "Paid" : "Received"}
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={isOut ? "Paid" : "Received"}
              className="mt-1.5 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-sm font-normal text-[#202b38] outline-none focus:border-[#47698c]"
            />
          </label>
          <label className="block text-sm font-medium text-[#344b68]">
            Payment Type
            <CustomSelect
              value={paymentType}
              onChange={(event) => setPaymentType(event.target.value)}
              className="mt-1.5 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-sm font-normal text-[#202b38] outline-none focus:border-[#47698c]"
            >
              <option>Cash</option>
              <option>UPI</option>
              <option>Bank Transfer</option>
              <option>Cheque</option>
              <option>Card</option>
            </CustomSelect>
          </label>
          <label className="block text-sm font-medium text-[#344b68] sm:col-span-2">
            Note <span className="font-normal text-[#71839a]">(optional)</span>
            <input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional payment note"
              className="mt-1.5 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-sm font-normal text-[#202b38] outline-none focus:border-[#47698c]"
            />
          </label>
        </div>
        {error && <p className="px-4 pb-3 text-sm text-red-600">{error}</p>}
        <footer className="flex h-14 shrink-0 items-center justify-end gap-2 border-t border-[#dce2ea] px-5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded border border-[#dce2ea] bg-white px-4 text-sm font-medium text-[#344b68] hover:bg-[#f3f5f8]"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className="h-9 rounded bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#385b7e] disabled:opacity-60"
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
    </div>
  );
}

export default function PaymentInPage({ direction = "in" }: { direction?: "in" | "out" }) {
  const isOut = direction === "out";
  const resource = `payment-${direction}`;
  const pageTitle = `Payment-${isOut ? "Out" : "In"}`;
  const actionLabel = `Add Payment-${isOut ? "Out" : "In"}`;
  const router = useRouter();
  const now = new Date();
  const [business, setBusiness] = useState<Business | null>(null);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [endDate, setEndDate] = useState(iso(now));
  const [firmFilter, setFirmFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [showEntry, setShowEntry] = useState(false);
  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [reportOptions, setReportOptions] = useState<Record<PaymentReportField, boolean>>(
    () =>
      Object.fromEntries(paymentReportFields.map(({ key, checked }) => [key, checked])) as Record<
        PaymentReportField,
        boolean
      >,
  );
  const [menu, setMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-payment-row-menu]")) return;
      setMenu(null);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);
  const load = async (current?: Business | null) => {
    const selected = current || business;
    if (!selected) return;
    const response = await fetch(
      `/api/v1/${resource}?businessId=${encodeURIComponent(selected.id)}`,
    );
    const result = await response.json();
    if (response.ok)
      setRecords((result.data || []).filter((row: RecordRow) => row.status === "ACTIVE"));
  };
  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((result) => {
        const current = result.data?.[0] as Business | undefined;
        if (!current) return;
        setBusiness(current);
        void load(current);
        fetch(`/api/v1/businesses/${current.id}/users`)
          .then((response) => response.json())
          .then((usersResult) => setUsers(usersResult.data || []))
          .catch(() => setUsers([]));
      });
  }, []);
  const changePeriod = (value: string) => {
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
          `${record.title} ${p.party || ""} ${p.paymentType || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [records, startDate, endDate, firmFilter, userFilter, query],
  );
  const totals = useMemo(
    () =>
      visible.reduce(
        (total, record) => {
          const amount = Number(record.payload.received ?? record.payload.totalAmount ?? 0);
          total.amount += amount;
          total.received += amount;
          return total;
        },
        { amount: 0, received: 0 },
      ),
    [visible],
  );
  const toggleMenu = (id: string, target: HTMLElement) => {
    if (menu?.id === id) return setMenu(null);
    const rect = target.getBoundingClientRect();
    setMenu({
      id,
      top: Math.min(rect.bottom + 6, window.innerHeight - 150),
      left: Math.max(12, Math.min(rect.right - 176, window.innerWidth - 188)),
    });
  };
  const exportExcel = () => {
    const columns = [
      "Date",
      "Reference No",
      "Party Name",
      "Category Name",
      "Type",
      "Total",
      "Payment Type",
      isOut ? "Paid" : "Received",
      "Balance Due",
      "Description",
    ];
    const bodyRows = visible.map((record) => {
      const payload = record.payload;
      const amount = Number(payload.totalAmount ?? payload.received ?? payload.paid ?? 0);
      const paid = Number(payload.paid ?? payload.received ?? amount);
      const balance = Number(payload.balanceDue ?? payload.balance ?? 0);
      const cells = [
        displayDate(payload.date),
        String(payload.receiptNo || record.title),
        String(payload.party || "—"),
        String(payload.categoryName || payload.category || ""),
        pageTitle,
        amount,
        String(payload.paymentType || "Cash"),
        paid,
        balance,
        String(payload.notes || payload.description || ""),
      ];
      return cells;
    });
    if (bodyRows.length)
      bodyRows.push(["Total", "", "", "", "", totals.amount, "", totals.received, 0, ""]);
    downloadExcelWorkbook(`${resource}-${startDate}-to-${endDate}`, {
      headers: columns,
      rows: bodyRows,
      sheetName: `${pageTitle} Report`,
    });
  };
  const reportHtml = () => {
    const selected = paymentReportFields.filter(({ key }) => reportOptions[key]);
    const headers = selected
      .map(
        ({ key, label }) =>
          `<th>${escapeHtml(key === "received" ? (isOut ? "Paid" : "Received") : label)}</th>`,
      )
      .join("");
    const rows = visible
      .map((record) => {
        const p = record.payload;
        const amount = Number(p.totalAmount ?? p.received ?? p.paid ?? 0);
        const paid = Number(p.received ?? p.paid ?? amount);
        const balance = Number(p.balanceDue ?? p.balance ?? 0);
        const values: Record<PaymentReportField, unknown> = {
          date: displayDate(p.date),
          invoiceNo: p.receiptNo || record.title,
          party: p.party || "—",
          total: reportMoney(amount),
          paymentType: p.paymentType || "Cash",
          received: reportMoney(paid),
          balance: reportMoney(balance),
          itemDetails: p.itemDetails || p.items || "—",
          description: p.notes || p.description || "—",
          paymentStatus:
            p.paymentStatus ||
            (isOut ? (paid > 0 ? "Paid" : "Unpaid") : paid > 0 ? "Received" : "Unpaid"),
        };
        return `<tr>${selected.map(({ key }) => `<td>${escapeHtml(Array.isArray(values[key]) ? JSON.stringify(values[key]) : values[key])}</td>`).join("")}</tr>`;
      })
      .join("");
    const firmName = business?.firms?.find((firm) => firm.id === firmFilter)?.name || "All Firms";
    const userName = users.find((user) => user.id === userFilter)?.name || "All Users";
    return `<div class="report"><header class="business"><h2>${escapeHtml(business?.name || "")}</h2><div>${escapeHtml(business?.phone || "")}</div></header><h1>All Transactions Report</h1><h3>Party name: All Parties</h3><h3>Transaction type: ${escapeHtml(pageTitle)}</h3><h3>Duration: From ${escapeHtml(displayDate(startDate))} to ${escapeHtml(displayDate(endDate))}</h3><h3>Firm: ${escapeHtml(firmName)} &nbsp;&nbsp; User: ${escapeHtml(userName)}</h3><table><thead><tr>${headers}</tr></thead><tbody>${rows || `<tr><td colspan="${Math.max(selected.length, 1)}" class="empty">No transactions to show.</td></tr>`}</tbody></table><h2 class="total">Total: ${escapeHtml(reportMoney(totals.amount))}</h2></div>`;
  };
  const reportStyles = `body{font-family:Inter,Arial,sans-serif;color:#202b38;margin:0;background:#fff}.report{max-width:1200px;margin:0 auto;padding:18px 20px;background:#fff;border:1px solid #dce2ea;border-radius:8px;font-size:13px}.business{text-align:center;margin:0 0 12px}.business h2{margin:0 0 3px;font-size:16px;color:#202b38}h1{text-align:center;text-decoration:none;font-size:17px;margin:0 0 18px;color:#202b38}h3{display:inline-block;margin:0 18px 12px 0;font-size:13px;font-weight:400;color:#475569}table{width:100%;border-collapse:collapse;margin-top:6px;font-size:12px}th,td{border-bottom:1px solid #dce2ea;padding:9px 8px;text-align:left;vertical-align:top}th{background:#f1f3f6;color:#47698c;text-transform:uppercase;font-size:11px;font-weight:600}.total{text-align:right;margin:16px 0 0;font-size:14px}.empty{text-align:center;padding:24px;color:#64748b}@media print{body{margin:12mm}.report{border:0;padding:0}thead{display:table-header-group}tr{break-inside:avoid}}`;
  const openReportWindow = (print: boolean) => {
    const reportWindow = window.open("", "_blank", "width=1100,height=800");
    if (!reportWindow) return;
    reportWindow.document.write(
      `<!doctype html><html><head><title>${escapeHtml(pageTitle)} Report</title><style>${reportStyles}</style></head><body>${reportHtml()}${print ? "<script>window.onload=()=>{window.focus();window.print()}<\\/script>" : ""}</body></html>`,
    );
    reportWindow.document.close();
  };
  const printReport = () => openReportWindow(true);
  const emailReport = () => {
    const subject = encodeURIComponent(`${pageTitle} Report`);
    const body = encodeURIComponent(
      `${pageTitle} report from ${displayDate(startDate)} to ${displayDate(endDate)}. Total: ${reportMoney(totals.amount)}. Please attach the PDF report.`,
    );
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };
  const active = visible.find((record) => record.id === menu?.id);
  return (
    <main className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] p-3 text-[#202b38]">
      <section className="flex shrink-0 items-center px-1 pb-2">
        <div>
          <h1 className="m-0 text-lg font-semibold">{pageTitle}</h1>
          <p className="mt-0.5 text-sm text-[#64748b]">Sale › {pageTitle}</p>
        </div>
      </section>
      <section className="shrink-0 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <b className="text-sm">Filter by</b>
          <CustomSelect
            value={period}
            onChange={(event) => changePeriod(event.target.value)}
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
        <div className="grid grid-cols-1 divide-y divide-[#dce2ea] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <p className="text-sm text-[#64748b]">Total Amount</p>
            <p className="mb-0 mt-1 text-xl font-semibold text-[#202b38]">{money(totals.amount)}</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-sm text-[#64748b]">{isOut ? "Paid" : "Received"}</p>
            <p className="mb-0 mt-1 text-xl font-semibold text-[#202b38]">
              {money(totals.received)}
            </p>
          </div>
        </div>
      </section>
      <section className="mt-3 flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#dce2ea] px-4 py-2.5">
          <h2 className="text-sm font-semibold">Transactions</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center rounded-md border border-[#dce2ea] px-2">
              <Search size={18} className="text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="w-40 border-0 px-2 text-sm outline-none"
              />
            </label>
            <button
              type="button"
              onClick={exportExcel}
              title="Export Excel report"
              aria-label="Export Excel report"
              className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"
            >
              <FileSpreadsheet />
            </button>
            <button
              type="button"
              onClick={() => setShowPrintOptions(true)}
              title="Print report"
              aria-label="Print report"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <Printer />
            </button>
            <button
              onClick={() => setShowEntry(true)}
              className="flex h-9 items-center gap-1 rounded-md bg-[#47698c] px-3 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
            >
              <Plus size={16} /> {actionLabel}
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
                    "Ref. no.",
                    "Party Name",
                    "Total Amount",
                    isOut ? "Paid" : "Received",
                    "Payment Type",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-3 py-2 text-left font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((record) => {
                  const p = record.payload;
                  return (
                    <tr key={record.id} className="border-t border-[#e5eaf0] hover:bg-[#f7faff]">
                      <td className="px-3 py-2.5">{displayDate(p.date)}</td>
                      <td className="px-3 py-2.5 text-left text-[#47698c]">
                        {String(p.receiptNo || record.title)}
                      </td>
                      <td className="px-3 py-2.5 font-medium">{String(p.party || "—")}</td>
                      <td className="px-3 py-2.5 text-right">
                        {money(p.totalAmount ?? p.received)}
                      </td>
                      <td className="px-3 py-2.5 text-right">{money(p.received ?? p.paid)}</td>
                      <td className="px-3 py-2.5">{String(p.paymentType || "Cash")}</td>
                      <td data-payment-row-menu className="px-3 py-2.5">
                        <div className="flex items-center gap-2 text-[#60758e]">
                          <button
                            onClick={() =>
                              router.push(`/workspace/${resource}/${record.id}/preview`)
                            }
                            aria-label="Print receipt"
                          >
                            <Printer size={15} />
                          </button>
                          <button
                            onClick={() =>
                              router.push(`/workspace/${resource}/${record.id}/preview`)
                            }
                            aria-label="Preview receipt"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            onClick={(event) => toggleMenu(record.id, event.currentTarget)}
                            aria-label="Actions"
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <FirstUseEmptyState
            title={`Record your first payment-${isOut ? "out" : "in"}`}
            description="Add a payment to keep party balances and cash flow up to date."
            actionLabel={actionLabel}
            onAction={() => setShowEntry(true)}
          />
        )}
      </section>
      {active && menu && (
        <div
          data-payment-row-menu
          className="fixed z-[120] w-44 rounded-lg bg-white py-2 shadow-xl ring-1 ring-black/10"
          style={{ top: menu.top, left: menu.left }}
        >
          <button
            className="block w-full px-4 py-2 text-left hover:bg-slate-50"
            onClick={() => router.push(`/workspace/${resource}/${active.id}/preview`)}
          >
            View receipt
          </button>
          <button
            className="block w-full px-4 py-2 text-left hover:bg-slate-50"
            onClick={() => {
              setMenu(null);
              window.open(`/workspace/${resource}/${active.id}/preview`, "_blank");
            }}
          >
            Print / Download
          </button>
        </div>
      )}
      {showPrintOptions && (
        <div
          className="fixed inset-0 z-[15000] grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setShowPrintOptions(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-report-options-title"
            className="w-full max-w-xl overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#dce2ea] px-5 py-4">
              <h2
                id="payment-report-options-title"
                className="text-lg font-semibold text-[#202b38]"
              >
                Select Print Options
              </h2>
              <button
                aria-label="Close"
                onClick={() => setShowPrintOptions(false)}
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="grid grid-cols-1 gap-x-6 gap-y-1 p-5 sm:grid-cols-2">
              {paymentReportFields.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-[#334155] hover:bg-[#f1f5f9]"
                >
                  <input
                    type="checkbox"
                    checked={reportOptions[key]}
                    onChange={(event) =>
                      setReportOptions((current) => ({ ...current, [key]: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[#47698c]"
                  />
                  {label}
                </label>
              ))}
            </div>
            <footer className="flex justify-end border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-4">
              <button
                onClick={() => {
                  setShowPrintOptions(false);
                  setShowReportPreview(true);
                }}
                className="rounded-md bg-[#47698c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Generate Report
              </button>
            </footer>
          </section>
        </div>
      )}
      {showReportPreview && (
        <div
          className="fixed inset-0 z-[15000] grid place-items-center bg-slate-950/55 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setShowReportPreview(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-report-preview-title"
            className="flex max-h-[92vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-[#dce2ea] px-5 py-4">
              <h2
                id="payment-report-preview-title"
                className="text-lg font-semibold text-[#202b38]"
              >
                Preview
              </h2>
              <button
                aria-label="Close preview"
                onClick={() => setShowReportPreview(false)}
                className="rounded-md p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={20} />
              </button>
            </header>
            <div
              className="min-h-0 flex-1 overflow-auto bg-[#f8fafc] p-4 sm:p-6"
              dangerouslySetInnerHTML={{ __html: `<style>${reportStyles}</style>${reportHtml()}` }}
            />
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#dce2ea] bg-[#f8fafc] px-5 py-3">
              <button
                onClick={() => openReportWindow(false)}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Open PDF
              </button>
              <button
                onClick={printReport}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Print
              </button>
              <button
                onClick={printReport}
                className="rounded-md border border-[#47698c] bg-white px-5 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
              >
                Save PDF
              </button>

              {/* <button onClick={emailReport} className="rounded-full border border-rose-500 px-4 py-2 text-sm text-rose-600">Email PDF</button> */}

              <button
                onClick={() => setShowReportPreview(false)}
                className="rounded-md bg-[#47698c] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
      {showEntry && business && (
        <Entry
          business={business}
          onClose={() => setShowEntry(false)}
          direction={direction}
          onSaved={(id) => {
            setShowEntry(false);
            void load();
            router.push(`/workspace/${resource}/${id}/preview`);
          }}
        />
      )}
    </main>
  );
}
