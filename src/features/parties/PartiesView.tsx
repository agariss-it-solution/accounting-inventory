"use client";

import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, MoreVertical, Pencil, Plus, Printer, Search } from "lucide-react";
import AddPartyModal from "./AddPartyModal";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import type { PartyData } from "./AddPartyModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useRouter } from "next/navigation";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";
import { downloadExcelWorkbook } from "@/lib/excelExport";

type Party = {
  id: string;
  title: string;
  payload: Record<string, unknown>;
  status: string;
  createdAt: string;
};

type Transaction = {
  id: string;
  resource: string;
  type: string;
  number: string;
  date: string;
  total: number;
  balance: number;
  name: string;
  quantity: string;
  pricePerUnit: number;
  status: string;
};

export default function PartiesView() {
  const router = useRouter();
  const { show: toast, confirm: confirmToast } = useToast();
  const { businessId, firmId, settings } = useBusinessName();
  const [parties, setParties] = useState<Party[]>([]);
  const [partyBalances, setPartyBalances] = useState<Record<string, number>>({});
  const [showDetails, setShowDetails] = useState(false);
  const [selectedParty, setSelectedParty] = useState<Party | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const initialActivityPartyId = useRef("");
  const phoneContactsFileRef = useRef<HTMLInputElement>(null);
  const [partyBalance, setPartyBalance] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [transactionSearchOpen, setTransactionSearchOpen] = useState(false);
  const [transactionQuery, setTransactionQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showAddParty, setShowAddParty] = useState(false);
  const [showPartySale, setShowPartySale] = useState(false);
  const [partyActionsOpen, setPartyActionsOpen] = useState(false);
  const [partyMenuId, setPartyMenuId] = useState("");
  const [partyDeleteTarget, setPartyDeleteTarget] = useState<Party | null>(null);
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [transactionMenuId, setTransactionMenuId] = useState("");
  const [editingTransaction, setEditingTransaction] = useState<{
    id: string;
    resource: string;
    payload: Record<string, unknown>;
  } | null>(null);
  const [returnDraft, setReturnDraft] = useState<{ payload: Record<string, unknown> } | null>(null);
  const [transactionMenuPlacement, setTransactionMenuPlacement] = useState<"up" | "down">("down");

  function exportPartyTransactions() {
    if (!selectedParty) return;
    downloadExcelWorkbook(
      `${selectedParty.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-transactions`,
      {
        sheetName: "Transactions",
        headers: [
          "Type",
          "Invoice / Ref. No",
          "Name",
          "Date",
          "Quantity",
          "Price / Unit",
          "Amount",
          "Balance",
          "Status",
        ],
        rows: transactions.map((tx) => [
          tx.type,
          tx.number,
          tx.name,
          tx.date,
          tx.quantity,
          tx.pricePerUnit,
          tx.total,
          tx.balance,
          tx.status,
        ]),
      },
    );
  }

  function printPartyTransactions() {
    if (!selectedParty) return;
    const printWindow = window.open("", "_blank", "width=1000,height=750");
    if (!printWindow) {
      toast("Allow pop-ups to print this party's transactions.");
      return;
    }
    const escapeHtml = (value: unknown) =>
      String(value ?? "").replace(
        /[&<>\"']/g,
        (char) =>
          ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char,
      );
    const rows = transactions
      .map(
        (tx) =>
          `<tr><td>${escapeHtml(tx.type)}</td><td>${escapeHtml(tx.number)}</td><td>${escapeHtml(tx.name)}</td><td>${escapeHtml(tx.date)}</td><td class="num">${escapeHtml(tx.quantity)}</td><td class="num">${escapeHtml(tx.pricePerUnit)}</td><td class="num">${escapeHtml(tx.total)}</td><td class="num">${escapeHtml(tx.balance)}</td><td>${escapeHtml(tx.status)}</td></tr>`,
      )
      .join("");
    printWindow.document.write(
      `<!doctype html><html><head><title>${escapeHtml(selectedParty.title)} transactions</title><style>body{font:14px Arial,sans-serif;color:#17233b;margin:24px}h1{font-size:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#eef2f7}.num{text-align:right}@page{size:portrait;margin:12mm}</style></head><body><h1>${escapeHtml(selectedParty.title)} — Transactions</h1><table><thead><tr><th>Type</th><th>Invoice / Ref. No</th><th>Name</th><th>Date</th><th>Quantity</th><th>Price / Unit</th><th>Amount</th><th>Balance</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="9">No transactions</td></tr>'}</tbody></table><script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`,
    );
    printWindow.document.close();
  }

  function sendPaymentReminder(party: Party) {
    const rawPhone = String(party.payload.phone || "").replace(/\D/g, "");
    if (!rawPhone) {
      toast("Add a phone number to this party before sending a reminder.");
      return;
    }
    const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const balance = Math.max(0, partyBalances[party.id] ?? partyBalance);
    const template = String(settings.partyReminderMessage || "Dear {party}, your payment is due.");
    const message = template
      .replaceAll("{party}", party.title)
      .replaceAll("{amount}", `₹ ${balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`)
      .replaceAll("{days}", String(Number(settings.reminderDueDays) || 1));
    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function importPhoneContacts(contacts: Array<Partial<PartyData>>) {
    if (!businessId) return toast("Business is not ready. Refresh and try again.");
    const ready = contacts
      .map((contact) => ({
        name: String(contact.name || "").trim(),
        phone: String(contact.phone || "").trim(),
        email: String(contact.email || "").trim(),
        billingAddress: String(contact.billingAddress || "").trim(),
      }))
      .filter((contact) => contact.name);
    if (!ready.length) return toast("No named contacts were found in that selection.");

    const existingNames = new Set(parties.map((party) => party.title.trim().toLocaleLowerCase()));
    const toImport = settings.duplicatePartyAllowed
      ? ready
      : ready.filter((contact) => {
          const normalizedName = contact.name.toLocaleLowerCase();
          if (existingNames.has(normalizedName)) return false;
          existingNames.add(normalizedName);
          return true;
        });
    const skipped = ready.length - toImport.length;
    if (!toImport.length)
      return toast(`No new contacts to import${skipped ? `; ${skipped} already exist` : ""}.`);

    setBusy(true);
    let imported = 0;
    let failed = 0;
    try {
      for (const contact of toImport) {
        const response = await fetch("/api/v1/parties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId,
            firmId: firmId || "",
            title: contact.name,
            payload: {
              phone: contact.phone,
              email: contact.email,
              billingAddress: contact.billingAddress,
              gstType: "Unregistered/Consumer",
              openingBalance: 0,
            },
          }),
        });
        if (response.ok) imported += 1;
        else failed += 1;
      }
      await loadParties();
      toast(
        `Phone contacts imported: ${imported}${skipped ? `, skipped ${skipped} existing` : ""}${failed ? `, failed ${failed}` : ""}.`,
        failed ? "error" : "success",
      );
    } catch {
      toast(`Phone contacts imported: ${imported}; some could not be saved.`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function choosePhoneContacts() {
    setPartyActionsOpen(false);
    type ContactPickerApi = Navigator & {
      contacts?: {
        select: (
          properties: string[],
          options?: { multiple?: boolean },
        ) => Promise<
          Array<{
            name?: string[];
            tel?: string[];
            email?: string[];
            address?: Array<{
              streetAddress?: string;
              locality?: string;
              region?: string;
              postalCode?: string;
              country?: string;
            }>;
          }>
        >;
      };
    };
    const picker = (navigator as ContactPickerApi).contacts;
    if (!picker) {
      phoneContactsFileRef.current?.click();
      return;
    }
    try {
      const contacts = await picker.select(["name", "tel", "email", "address"], { multiple: true });
      await importPhoneContacts(
        contacts.map((contact) => {
          const address = contact.address?.[0];
          return {
            name: contact.name?.[0] || "",
            phone: contact.tel?.[0] || "",
            email: contact.email?.[0] || "",
            billingAddress: address
              ? [
                  address.streetAddress,
                  address.locality,
                  address.region,
                  address.postalCode,
                  address.country,
                ]
                  .filter(Boolean)
                  .join(", ")
              : "",
          };
        }),
      );
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      toast(
        "Could not access phone contacts. You can import a .vcf contact file from this menu.",
        "error",
      );
    }
  }

  async function importPhoneContactsFile(file?: File) {
    if (!file) return;
    try {
      const unfolded = (await file.text()).replace(/\r?\n[ \t]/g, "");
      const cards = [...unfolded.matchAll(/BEGIN:VCARD([\s\S]*?)END:VCARD/gi)].map(
        (match) => match[1],
      );
      const readField = (card: string, field: string) => {
        const line = card
          .split(/\r?\n/)
          .find((entry) => new RegExp(`^(?:item\\d+\\.)?${field}(?:;[^:]*)?:`, "i").test(entry));
        if (!line) return "";
        const raw = line.slice(line.indexOf(":") + 1);
        return raw
          .replace(/\\n/gi, ", ")
          .replace(/\\([,;\\])/g, "$1")
          .trim();
      };
      const contacts = cards.map((card) => {
        const name =
          readField(card, "FN") ||
          readField(card, "N").split(";").filter(Boolean).reverse().join(" ");
        const address = readField(card, "ADR").split(";").filter(Boolean).join(", ");
        return {
          name,
          phone: readField(card, "TEL"),
          email: readField(card, "EMAIL"),
          billingAddress: address,
        };
      });
      await importPhoneContacts(contacts);
    } catch {
      toast("Could not read this contact file. Please choose a valid .vcf file.", "error");
    } finally {
      if (phoneContactsFileRef.current) phoneContactsFileRef.current.value = "";
    }
  }

  function openPartyReport(report: "Party Statement" | "All parties") {
    const params = new URLSearchParams({ report });
    if (report === "Party Statement" && selectedParty) params.set("party", selectedParty.title);
    setPartyActionsOpen(false);
    router.push(`/workspace/reports?${params.toString()}`);
  }

  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if (
        (event.target as Element).closest(
          "[data-party-dropdown], [data-party-actions], [data-party-row-menu]",
        )
      )
        return;
      setTransactionMenuId("");
      setPartyMenuId("");
      setPartyActionsOpen(false);
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);

  // Load parties
  async function loadParties() {
    if (!businessId) return;
    setBusy(true);
    setError("");
    try {
      const q = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
      const r = await fetch(`/api/v1/parties/overview?${q}`);
      const j = await r.json();
      if (!r.ok) {
        const errorMsg = j.error || `Load failed (${r.status})`;
        throw Error(errorMsg);
      }
      const partyList = j.data?.parties || [];
      setParties(partyList);
      setPartyBalances(j.data?.balances || {});
      const activeSelection = partyList.find((party: Party) => party.id === selectedParty?.id);
      const defaultPartyList = [...partyList].sort((left: Party, right: Party) =>
        settings.partyGrouping
          ? String(left.payload.groupName || "").localeCompare(
              String(right.payload.groupName || ""),
            ) || left.title.localeCompare(right.title)
          : left.title.localeCompare(right.title),
      );
      const nextSelection = activeSelection || defaultPartyList[0] || null;
      if (nextSelection?.id !== selectedParty?.id) {
        setSelectedParty(nextSelection);
        const initialActivity = j.data?.initialActivity;
        if (nextSelection && initialActivity?.party?.id === nextSelection.id) {
          initialActivityPartyId.current = nextSelection.id;
          setPartyBalance(Number(initialActivity.balance) || 0);
          setTransactions(
            (initialActivity.transactions || []).map((tx: Transaction) => ({
              ...tx,
              date: tx.date ? new Date(tx.date).toLocaleDateString("en-IN") : "",
            })),
          );
        } else {
          initialActivityPartyId.current = "";
          setTransactions([]);
        }
      }
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Load failed";
      console.error("loadParties error:", errorMsg);
      setError(errorMsg);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadParties();
  }, [businessId, firmId, settings.partyGrouping]);

  async function refreshSelectedActivity() {
    if (!selectedParty || !businessId) {
      setTransactions([]);
      return;
    }
    try {
      const response = await fetch(
        `/api/v1/parties/${selectedParty.id}/activity?businessId=${encodeURIComponent(businessId)}`,
      );
      const result = await response.json();
      if (!result.data) return setTransactions([]);
      const currentBalance = Number(result.data.balance) || 0;
      setPartyBalance(currentBalance);
      setPartyBalances((current) => ({ ...current, [selectedParty.id]: currentBalance }));
      setTransactions(
        (result.data.transactions || []).map((tx: Transaction) => ({
          ...tx,
          date: tx.date ? new Date(tx.date).toLocaleDateString("en-IN") : "",
        })),
      );
    } catch (cause) {
      console.error("Failed to load transactions:", cause);
      setTransactions([]);
    }
  }

  // Load transactions for selected party
  useEffect(() => {
    if (selectedParty && initialActivityPartyId.current === selectedParty.id) return;
    void refreshSelectedActivity();
  }, [selectedParty, businessId]);

  const filteredParties = parties
    .filter((party) => party.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((left, right) =>
      settings.partyGrouping
        ? String(left.payload.groupName || "").localeCompare(
            String(right.payload.groupName || ""),
          ) || left.title.localeCompare(right.title)
        : left.title.localeCompare(right.title),
    );

  async function saveParty(partyData: PartyData, partyId?: string, saveAndNew = false) {
    if (!businessId) {
      const errorMsg = "Business ID not available. Please refresh the page.";
      console.error(errorMsg);
      setError(errorMsg);
      throw new Error(errorMsg);
    }

    if (!partyData.name.trim()) {
      const errorMsg = "Party name is required";
      console.error(errorMsg);
      setError(errorMsg);
      throw new Error(errorMsg);
    }

    if (
      !settings.duplicatePartyAllowed &&
      parties.some(
        (party) =>
          party.id !== partyId &&
          party.title.trim().toLowerCase() === partyData.name.trim().toLowerCase(),
      )
    ) {
      const errorMsg =
        "A party with this name already exists. Enable duplicate party names in Settings to add it again.";
      setError(errorMsg);
      throw new Error(errorMsg);
    }

    setBusy(true);
    setError("");
    try {
      const r = await fetch(partyId ? `/api/v1/parties/${partyId}` : "/api/v1/parties", {
        method: partyId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          ...(partyId ? {} : { firmId: firmId || "" }),
          title: partyData.name,
          payload: {
            phone: partyData.phone,
            gstin: partyData.gstin,
            gstType: partyData.gstType,
            state: partyData.state,
            email: partyData.email,
            billingAddress: partyData.billingAddress,
            shippingAddress: partyData.shippingAddress,
            openingBalance: partyData.openingBalance,
            balanceAsOfDate: partyData.balanceAsOfDate,
            creditLimit: partyData.creditLimit,
            customCreditLimit: partyData.customCreditLimit,
            additionalFields: partyData.additionalFields || {},
            groupName: partyData.groupName || "",
            inactive: Boolean(partyData.inactive),
            loyaltyPoints: Number(partyData.loyaltyPoints) || 0,
          },
        }),
      });
      const j = await r.json();
      if (!r.ok) {
        const errorMsg = j.error || `Save failed (${r.status})`;
        throw Error(errorMsg);
      }
      if (!saveAndNew) setShowAddParty(false);
      setEditingParty(null);
      await loadParties();
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Save failed";
      console.error("Save error:", errorMsg);
      setError(errorMsg);
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function archiveParty(party: Party) {
    if (!businessId) return;
    setPartyMenuId("");
    setPartyDeleteTarget(party);
  }
  async function archivePartyConfirmed(party: Party): Promise<boolean> {
    if (!businessId) return false;
    try {
      const response = await fetch(
        `/api/v1/parties/${party.id}?businessId=${encodeURIComponent(businessId)}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Could not delete party.");
        return false;
      }
      if (selectedParty?.id === party.id) setSelectedParty(null);
      await loadParties();
      toast("Party deleted.", "success");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete party.");
      return false;
    }
  }

  async function archiveTransaction(transaction: Transaction) {
    if (!businessId) return;
    confirmToast(
      "Delete this transaction?",
      "Delete",
      () => void archiveTransactionConfirmed(transaction),
    );
  }
  async function archiveTransactionConfirmed(transaction: Transaction) {
    if (!businessId) return;
    if (!(await verifyTransactionPasscode(settings))) return;
    const response = await fetch(
      `/api/v1/${transaction.resource}/${transaction.id}?businessId=${encodeURIComponent(businessId)}`,
      { method: "DELETE" },
    );
    const result = await response.json();
    if (!response.ok) return setError(result.error || "Could not delete transaction.");
    setTransactionMenuId("");
    await refreshSelectedActivity();
    toast("Transaction deleted.", "success");
  }

  const previewPath = (transaction: Transaction) =>
    `/workspace/${transaction.resource}/${transaction.id}/preview`;

  function printTransaction(transaction: Transaction) {
    setTransactionMenuId("");
    const params = new URLSearchParams({
      autoPrint: "1",
      returnTo: `${window.location.pathname}${window.location.search}`,
    });
    router.push(`${previewPath(transaction)}?${params.toString()}`);
  }

  async function viewOrEditTransaction(transaction: Transaction) {
    if (!businessId) return;
    try {
      const response = await fetch(
        `/api/v1/${transaction.resource}/${transaction.id}?businessId=${encodeURIComponent(businessId)}`,
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not open transaction.");
      if (transaction.resource === "sale-invoices" || transaction.resource === "purchase-bills") {
        setEditingTransaction(result.data);
        setTransactionMenuId("");
      } else router.push(previewPath(transaction));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open transaction.");
    }
  }

  async function runTransactionAction(
    transaction: Transaction,
    action: "duplicate" | "convert-return" | "history",
  ) {
    if (!businessId) return;
    try {
      const response = await fetch(`/api/v1/transactions/${transaction.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, resource: transaction.resource, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete transaction action.");
      setTransactionMenuId("");
      if (action === "history") {
        toast(
          (result.data || [])
            .map(
              (event: { event: string; at: string }) =>
                `${event.event} · ${new Date(event.at).toLocaleString("en-IN")}`,
            )
            .join("\n") || "No history found.",
        );
        return;
      }
      if (action === "convert-return" && transaction.resource === "purchase-bills") {
        setReturnDraft({ payload: result.data.payload });
        return;
      }
      await refreshSelectedActivity();
      if (action === "convert-return")
        router.push(`/workspace/${result.data.resource}/${result.data.id}/preview`);
      else toast("Transaction duplicated.", "success");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not complete transaction action.");
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f3f5f8] p-3 lg:p-4">
      <div className="flex min-h-0 flex-1 gap-3 overflow-hidden flex-col lg:flex-row">
        {/* Left sidebar - Party list */}
        <div className={`lg:flex lg:w-[320px] lg:flex-none flex-col overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm w-full flex-1 ${showDetails && selectedParty ? "hidden" : "flex"}`}>
          <div className="flex shrink-0 items-center justify-between border-b border-[#e6ebf1] px-3 py-2.5">
            <h2 className="m-0 text-xl font-semibold text-[#202b38]">Parties</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setEditingParty(null);
                  setShowAddParty(true);
                }}
                className="rounded-md border border-[#47698c] bg-[#47698c] px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3c5b7b]"
              >
                <Plus className="mr-1 inline" size={15} /> Add Party
              </button>
              <div data-party-actions className="relative">
                <button
                  type="button"
                  aria-label="More party actions"
                  aria-expanded={partyActionsOpen}
                  onClick={() => setPartyActionsOpen((open) => !open)}
                  className="grid h-9 w-8 place-items-center rounded-lg text-[#53645c] hover:bg-[#f1ede3]"
                >
                  <MoreVertical size={19} />
                </button>
                {partyActionsOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-1 w-[224px] overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setPartyActionsOpen(false);
                        router.push("/workspace/import-data?resource=parties");
                      }}
                      className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Import from Excel
                    </button>
                    {/* <button type="button" role="menuitem" onClick={() => void choosePhoneContacts()} className="block w-full px-4 py-2.5 text-left text-[13px] text-slate-700 hover:bg-slate-50">Import from Phone</button> */}
                    {/* <button type="button" role="menuitem" onClick={() => { setPartyActionsOpen(false); router.push("/workspace/import-data?resource=parties&source=google-contacts"); }} className="block w-full px-4 py-2.5 text-left text-[13px] text-slate-700 hover:bg-slate-50">Import Via Google Contacts</button> */}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openPartyReport("Party Statement")}
                      className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Party Statement (Report)
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openPartyReport("All parties")}
                      className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      All Parties (Report)
                    </button>
                  </div>
                )}
                <input
                  ref={phoneContactsFileRef}
                  type="file"
                  accept=".vcf,text/vcard"
                  className="hidden"
                  onChange={(event) => void importPhoneContactsFile(event.target.files?.[0])}
                />
              </div>
            </div>
          </div>
          <div className="shrink-0 border-b border-[#ebe5d9] px-4 py-4">
            <label className="flex items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-2.5 py-2 text-[#64748b] focus-within:border-[#47698c]">
              <Search size={14} />
              <input
                type="text"
                placeholder="Search Party Name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-w-0 flex-1 border-0 bg-transparent text-xs text-[#202b38] outline-none placeholder:text-[#94a3b8]"
              />
            </label>
            <div className="mt-2 flex items-center justify-between gap-2 px-0 text-[13px] font-medium text-[#47698c]">
              <span>Party Name</span>
              <span>Amount</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {filteredParties.length > 0 ? (
              filteredParties.map((party) => (
                <div
                  key={party.id}
                  data-party-row-menu
                  className={`relative flex w-full border-b border-[#e6ebf1] border-l-2 transition-colors ${selectedParty?.id === party.id ? "border-l-[#47698c] bg-[#f1f5f9]" : "border-l-transparent bg-white hover:bg-[#f8fafc]"}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedParty?.id !== party.id) initialActivityPartyId.current = "";
                      setSelectedParty(party);
                      setShowDetails(true);
                    }}
                    className="min-w-0 flex-1 border-0 px-2.5 py-2 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-md font-semibold ${selectedParty?.id === party.id ? "text-[#202b38]" : "text-[#334155]"}`}
                        >
                          {party.title}
                        </div>
                        {party.payload && "phone" in party.payload && party.payload.phone ? (
                          <div className="mt-0.5 text-[13px] text-[#64748b]">
                            {String(party.payload.phone)}
                          </div>
                        ) : null}
                        {Boolean(settings.partyGrouping && party.payload.groupName) && (
                          <div className="text-[13px] text-[#8c6248]">
                            {String(party.payload.groupName)}
                          </div>
                        )}
                        {Boolean(settings.managePartyStatus && party.payload.inactive) && (
                          <div className="text-md font-medium text-rose-600">Inactive</div>
                        )}
                      </div>
                      <div
                        className={`ml-2 shrink-0 text-right text-sm sm:text-base font-semibold ${(partyBalances[party.id] ?? Number(party.payload.openingBalance || 0)) < 0 ? "text-[#c62828]" : "text-[#087f5b]"}`}
                      >
                        ₹{" "}
                        {(
                          partyBalances[party.id] ?? Number(party.payload.openingBalance || 0)
                        ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Actions for ${party.title}`}
                    aria-expanded={partyMenuId === party.id}
                    onClick={() =>
                      setPartyMenuId((current) => (current === party.id ? "" : party.id))
                    }
                    className="mr-1 mt-1 grid h-7 w-7 shrink-0 place-items-center self-start rounded text-[#64748b] hover:bg-[#eef2f7]"
                  >
                    <MoreVertical size={17} />
                  </button>
                  {partyMenuId === party.id && (
                    <div
                      role="menu"
                      className="absolute right-2 top-10 z-50 w-36 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPartyMenuId("");
                          setSelectedParty(party);
                          setEditingParty(party);
                          setShowAddParty(true);
                        }}
                        className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        View / Edit
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => archiveParty(party)}
                        className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-sm text-[#526f8e]">
                {searchQuery ? "No parties found" : "No parties yet"}
              </div>
            )}
          </div>
          {/* <div className="m-2 flex items-center justify-between rounded-lg bg-emerald-50 px-4 py-4 text-sm text-[#202b38]">
            <span>
              Easily convert your <b>Phone contacts</b> into parties
            </span>
            <span className="text-emerald-600">›</span>
          </div> */}
        </div>

        {/* Right panel - Party details */}
        {selectedParty ? (
          <div className={`lg:flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm overflow-y-auto ${showDetails ? "flex" : "hidden"}`}>
            <button type="button" onClick={() => setShowDetails(false)} className="shrink-0 border-b px-4 py-3 text-left text-sm font-semibold text-[#47698c] lg:hidden">← All parties</button>
            {/* Party header */}
            <div className="shrink-0 border-b border-[#dce2ea] px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="mb-1 flex items-center gap-1.5 text-xl font-semibold text-[#202b38]">
                    <span className="min-w-0 [overflow-wrap:anywhere]">{selectedParty.title}</span>
                    <button
                      onClick={() => {
                        setEditingParty(selectedParty);
                        setShowAddParty(true);
                      }}
                      aria-label="Edit party"
                      className="rounded p-1 text-[#47698c] transition hover:bg-[#f1f5f9]"
                    >
                      <Pencil size={18} />
                    </button>
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-[#64748b]">
                    {selectedParty.payload &&
                    "phone" in selectedParty.payload &&
                    selectedParty.payload.phone ? (
                      <>
                        <span>Phone Number</span>
                        <span className="font-medium text-[#202b38]">
                          {String(selectedParty.payload.phone)}
                        </span>
                      </>
                    ) : null}
                    <span>Balance</span>
                    <span className="font-semibold text-[#202b38]">
                      ₹{" "}
                      {Math.abs(partyBalance).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${partyBalance > 0 ? "bg-[#dcfce7] text-[#166534]" : partyBalance < 0 ? "bg-[#fff0e5] text-[#b45309]" : "bg-[#eef2f7] text-[#52647a]"}`}
                    >
                      {partyBalance > 0 ? "To receive" : partyBalance < 0 ? "To give" : "Settled"}
                    </span>
                  </div>
                </div>
                {/* <button
                  type="button"
                  onClick={() => setShowPartySale(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#47698c] bg-white px-3 py-1.5 text-xs font-medium text-[#47698c] transition hover:bg-[#f1f5f9]"
                >
                  <Plus size={14} /> Add Sale
                </button> */}
              </div>
            </div>

            {/* Transactions section */}
            <div className="flex min-h-[320px] flex-1 flex-col overflow-hidden lg:min-h-0">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#dce2ea] px-4 py-2.5">
                <h2 className="m-0 text-xs font-semibold text-[#202b38]">Transactions</h2>
                <div className="flex items-center gap-1 text-[#64748b]">
                  {transactionSearchOpen && (
                    <input
                      autoFocus
                      aria-label="Search party transactions"
                      value={transactionQuery}
                      onChange={(event) => setTransactionQuery(event.target.value)}
                      placeholder="Search activity"
                      className="h-9 w-40 rounded-xl border border-[#e6dfd2] bg-[#f8f5ee] px-3 text-sm text-[#263b35] outline-none focus:border-[#155e52]"
                    />
                  )}
                  <button
                    type="button"
                    aria-label="Search party transactions"
                    title="Search transactions"
                    onClick={() => {
                      setTransactionSearchOpen((open) => !open);
                      setTransactionQuery("");
                    }}
                    className="rounded-xl p-2 hover:bg-[#f1ede3]"
                  >
                    <Search size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Print party transactions"
                    title="Print transactions"
                    onClick={printPartyTransactions}
                    className="rounded-xl p-2 hover:bg-[#f1ede3]"
                  >
                    <Printer size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Export party transactions to Excel"
                    title="Export Excel"
                    onClick={exportPartyTransactions}
                    className="rounded-xl p-2 text-[#155e52] hover:bg-[#e8f3ec]"
                  >
                    <FileSpreadsheet size={18} />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                {transactions.length > 0 ? (
                  <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
                    <thead className="sticky top-0 z-10 bg-[#f1f3f6] text-sm font-semibold text-[#47698c]">
                      <tr className="border-b border-[#dce2ea]">
                        <th className="px-4 py-2 text-left">Type</th>
                        <th className="px-3 py-2 text-left">Number</th>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-right">Balance</th>
                        <th className="px-3 py-2 text-center">Payment Status</th>
                        <th className="w-10 px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {transactions
                        .filter((tx) =>
                          `${tx.type} ${tx.number} ${tx.date} ${tx.status}`
                            .toLowerCase()
                            .includes(transactionQuery.toLowerCase()),
                        )
                        .map((tx) => (
                          <tr key={tx.id} className="transition-colors hover:bg-[#f8fafc]">
                            <td className="border-b border-[#e6ebf1] px-4 py-2.5 text-[#202b38]">
                              {tx.type}
                            </td>
                            <td className="border-b border-[#e6ebf1] px-3 py-2.5 font-medium text-[#47698c]">
                              {tx.number || "—"}
                            </td>
                            <td className="border-b border-[#e6ebf1] px-3 py-2.5 text-[#334155]">
                              {tx.date}
                            </td>
                            <td className="border-b border-[#e6ebf1] px-3 py-2.5 text-right font-medium text-[#202b38]">
                              ₹ {tx.total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td
                              className={`border-b border-[#e6ebf1] px-3 py-2.5 text-right font-medium ${tx.balance > 0 ? "text-[#c62828]" : "text-[#47698c]"}`}
                            >
                              ₹{" "}
                              {Math.abs(tx.balance).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="border-b border-[#e6ebf1] px-3 py-2.5 text-center">
                              <span
                                className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                                  tx.status === "Paid"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : tx.status === "Partially Paid"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {tx.status}
                              </span>
                            </td>
                            <td
                              data-party-dropdown
                              className="relative border-b border-[#e6ebf1] px-2 py-2"
                            >
                              <button
                                onClick={(event) => {
                                  if (transactionMenuId === tx.id) {
                                    setTransactionMenuId("");
                                    return;
                                  }
                                  const triggerBottom =
                                    event.currentTarget.getBoundingClientRect().bottom;
                                  setTransactionMenuPlacement(
                                    window.innerHeight - triggerBottom < 320 ? "up" : "down",
                                  );
                                  setTransactionMenuId(tx.id);
                                }}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                              >
                                <MoreVertical size={17} />
                              </button>
                              {transactionMenuId === tx.id && (
                                <div
                                  className={`absolute right-4 z-50 max-h-[60vh] w-52 overflow-y-auto rounded-xl bg-white py-2 shadow-xl ${transactionMenuPlacement === "up" ? "bottom-9" : "top-9"}`}
                                >
                                  <button
                                    onClick={() => void viewOrEditTransaction(tx)}
                                    className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                  >
                                    View/Edit
                                  </button>
                                  <button
                                    onClick={() => void archiveTransaction(tx)}
                                    className="block w-full px-5 py-2 text-left text-red-600 hover:bg-red-50"
                                  >
                                    Delete
                                  </button>
                                  {!tx.resource.startsWith("payment-") && (
                                    <button
                                      onClick={() => void runTransactionAction(tx, "duplicate")}
                                      className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                    >
                                      Duplicate
                                    </button>
                                  )}
                                  <button
                                    onClick={() =>
                                      window.open(previewPath(tx), "_blank", "noopener,noreferrer")
                                    }
                                    className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                  >
                                    Open PDF
                                  </button>
                                  <button
                                    onClick={() => router.push(previewPath(tx))}
                                    className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                  >
                                    Preview
                                  </button>
                                  <button
                                    onClick={() => printTransaction(tx)}
                                    className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                  >
                                    Print
                                  </button>
                                  {!tx.resource.startsWith("payment-") &&
                                    !tx.resource.endsWith("returns") && (
                                      <button
                                        onClick={() =>
                                          void runTransactionAction(tx, "convert-return")
                                        }
                                        className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                      >
                                        Convert To Return
                                      </button>
                                    )}
                                  <button
                                    onClick={() => void runTransactionAction(tx, "history")}
                                    className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                                  >
                                    View History
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex h-full items-center justify-center text-center">
                    <div>
                      <p className="text-sm text-[#6285a8] mb-2">No transactions yet</p>
                      <p className="text-xs text-[#c0c8d8]">
                        Transactions for this party will appear here
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#e6dfd2] bg-[#fffdf8] text-center text-[#6c7b72] shadow-[0_8px_30px_rgba(52,62,48,.06)]">
            <div>
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl  text-2xl text-[#155e52]">
                ＋
              </div>
              <strong className="block text-base text-[#183d39]">Choose a contact</strong>
              <span className="mt-1 block text-sm">
                Their ledger and recent activity will appear here.
              </span>
            </div>
          </div>
        )}
      </div>

      {partyDeleteTarget && (
        <div
          className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPartyDeleteTarget(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-party-title"
            aria-describedby="delete-party-description"
            className="w-full max-w-[420px] overflow-hidden rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="delete-party-title" className="m-0 text-lg font-semibold text-[#202b38]">
                Delete Party
              </h2>
              <button
                type="button"
                aria-label="Close delete confirmation"
                onClick={() => setPartyDeleteTarget(null)}
                className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <span className="text-2xl leading-none">×</span>
              </button>
            </header>
            <div className="px-5 py-5 text-sm text-slate-600">
              <p id="delete-party-description" className="m-0">
                Are you sure you want to delete{" "}
                <b className="text-[#202b38]">{partyDeleteTarget.title}</b>?
              </p>
              <p className="mb-0 mt-2 text-xs text-slate-500">This action cannot be undone.</p>
            </div>
            <footer className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={() => setPartyDeleteTarget(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = partyDeleteTarget;
                  if (target)
                    void archivePartyConfirmed(target).then((deleted) => {
                      if (deleted) setPartyDeleteTarget(null);
                    });
                }}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Add Party Modal */}
      <AddPartyModal
        isOpen={showAddParty}
        onClose={() => {
          setShowAddParty(false);
          setEditingParty(null);
        }}
        onSave={saveParty}
        isBusy={busy}
        businessReady={!!businessId}
        partyToEdit={editingParty}
      />

      {editingTransaction && (
        <TransactionEntryModal
          kind={editingTransaction.resource === "purchase-bills" ? "purchase" : "sale"}
          existingRecord={editingTransaction}
          onClose={() => {
            setEditingTransaction(null);
            void refreshSelectedActivity();
          }}
        />
      )}
      {returnDraft && (
        <TransactionEntryModal
          kind="purchase-return"
          conversionDraft={returnDraft}
          onClose={() => {
            setReturnDraft(null);
            void refreshSelectedActivity();
          }}
        />
      )}
      {showPartySale && selectedParty && (
        <TransactionEntryModal
          kind="sale"
          preSelectedPartyId={selectedParty.id}
          preSelectedPartyName={selectedParty.title}
          onClose={() => {
            setShowPartySale(false);
            void refreshSelectedActivity();
          }}
        />
      )}
    </div>
  );
}
