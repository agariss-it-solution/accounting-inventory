"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { hash } from "bcryptjs";
import { Check, ChevronDown, CircleHelp, CirclePlus, Pencil, Trash2, X } from "lucide-react";
import { useBusinessName } from "@/context/BusinessContext";
import { useToast } from "@/components/ui/ToastProvider";
import PrintSettingsPanel from "./PrintSettingsPanel";

type Firm = { id: string; name: string; gstin?: string | null; stateCode?: string | null };
type Business = {
  id: string;
  name: string;
  legalName?: string | null;
  gstin?: string | null;
  firms?: Firm[];
};
type SettingRecord = { id: string; title: string; payload: Record<string, unknown> };
type SettingValues = Record<string, unknown>;
type PartyAdditionalField = {
  name: string;
  enabled: boolean;
  showInPrint: boolean;
  dateFormat: string;
};
type ItemCustomField = { name: string; enabled: boolean; showInPrint: boolean };
type TaxRate = { name: string; rate: number; type?: "Other" | "SGST" | "CGST" | "IGST" };
type TaxGroup = { name: string; sgst: number; cgst: number; taxRateNames?: string[] };
type TaxEditor = {
  kind: "rate" | "group";
  index: number | null;
  name: string;
  rate: string;
  type: "Other" | "SGST" | "CGST" | "IGST";
  sgst: string;
  cgst: string;
  selectedTaxNames: string[];
};

const defaults: SettingValues = {
  enablePasscode: false,
  currency: "INR",
  decimalPlaces: 2,
  gstinNumber: true,
  stopSaleOnNegativeStock: false,
  blockNewItems: false,
  blockNewParties: false,
  estimateQuotation: true,
  proformaInvoice: true,
  salePurchaseOrder: true,
  otherIncome: false,
  fixedAssets: false,
  deliveryChallan: true,
  deliveryChallanReturns: true,
  deliveryChallanPrintAmount: false,
  multiFirm: false,
  selectedFirmId: "",
  autoBackup: false,
  auditTrail: true,
  godownManagement: false,
  gstEnabled: true,
  enableHsnSacCode: true,
  reverseCharge: false,
  placeOfSupply: true,
  compositeScheme: false,
  enableTcs: false,
  enableTds: false,
  discountEnabled: true,
  roundOff: true,
  printLogo: true,
  printBankDetails: false,
  taxInclusive: false,
  transactionMessage: "",
  partyBalanceTracking: true,
  duplicatePartyAllowed: false,
  barcodeEnabled: true,
  unitEnabled: true,
  serviceReminders: false,
  reminderDays: 30,
  partyGrouping: false,
  shippingAddress: false,
  managePartyStatus: false,
  enablePaymentReminder: true,
  reminderDueDays: 1,
  enableLoyaltyPoint: true,
  partyAdditionalFields: [],
  partyReminderMessage:
    "Dear {party}, your payment is due. Please make the payment at the earliest.",
  enableItem: true,
  itemType: "Product/Service",
  barcodeScan: false,
  stockMaintenance: true,
  manufacturing: false,
  showLowStockDialog: true,
  itemsUnit: true,
  defaultUnit: false,
  itemCategory: true,
  partyWiseItemRate: false,
  itemDescription: false,
  itemDescriptionText: "Description",
  itemWiseTax: true,
  itemWiseDiscount: true,
  updateSalePriceFromTransaction: false,
  quantityDecimalPlaces: 2,
  wholesalePrice: false,
  itemMrp: false,
  itemMrpName: "MRP",
  calculateTaxBasedOnMrp: false,
  serialNumberTracking: false,
  serialNumberFieldName: "Serial No.",
  batchNumber: false,
  batchNumberFieldName: "Batch No.",
  expiryDate: false,
  expiryDateFormat: "mm/yy",
  expiryDateFieldName: "Exp. Date",
  manufacturingDate: false,
  manufacturingDateFormat: "dd/mm/yy",
  manufacturingDateFieldName: "Mfg. Date",
  modelNumber: false,
  modelNumberFieldName: "Model No.",
  itemSize: false,
  itemSizeFieldName: "Size",
  itemCustomFields: [],
  enableAccountingModule: true,
  allowJournalEntries: true,
  showGstr1Errors: true,
  accountingAuditTrail: true,
  multiCurrencyEnabled: false,
  transactionBillNumber: true,
  addTimeOnTransactions: false,
  cashSaleByDefault: false,
  billingNameOfParties: false,
  customersPoDetails: false,
  inclusiveExclusiveTaxOnRate: true,
  displayPurchasePrice: true,
  showLastFiveSalePrice: false,
  showLastFivePurchasePrice: false,
  freeItemQuantity: false,
  showCount: false,
  countChangeText: "Count",
  transactionWiseTax: false,
  transactionWiseDiscount: false,
  roundOffTotal: true,
  roundOffMethod: "Nearest",
  roundOffTo: "1",
  eWayBillNumber: false,
  quickEntry: false,
  doNotShowInvoicePreview: false,
  repeatInvoices: false,
  passcodeTransactionEditDelete: false,
  discountDuringPayments: false,
  linkPaymentsToInvoices: false,
  dueDatesAndPaymentTerms: false,
  showProfitWhileMakingSaleInvoice: false,
  termsAndConditionsEnabled: true,
  termsAndConditions: "",
  transactionPrefixes: {},
  transactionPrefixOptions: {},
  billingType: "Full Sale",
  additionalFields: [],
  transactionEditPasscodeHash: "",
  transportationDetails: false,
  transportVehicleDetails: false,
};

const sections = ["GENERAL", "TRANSACTION", "PRINT", "TAXES & GST", "PARTY", "ITEM", "ACCOUNTING"];
const navSettings: Record<string, [string, string, boolean?][]> = {
  PRINT: [
    ["printLogo", "Print Business Logo"],
    ["printBankDetails", "Print Bank Details on Invoices"],
    ["printTaxSummary", "Print Tax Summary"],
    ["printDescription", "Print Item Description"],
  ],
  "TAXES & GST": [
    ["gstEnabled", "Enable GST"],
    ["gstinNumber", "Show GSTIN Number"],
    ["taxInclusive", "Prices Include Tax"],
    ["placeOfSupply", "Use Place of Supply"],
  ],
  "TRANSACTION MESSAGE": [
    ["messageOnSale", "Show Message on Sale Invoice"],
    ["messageOnPurchase", "Show Message on Purchase Bill"],
  ],
  PARTY: [
    ["partyBalanceTracking", "Track Party Balance"],
    ["duplicatePartyAllowed", "Allow Duplicate Party Names"],
    ["partyCreditLimit", "Enable Party Credit Limit"],
  ],
  ITEM: [
    ["barcodeEnabled", "Enable Barcode"],
    ["unitEnabled", "Enable Item Units"],
    ["blockNewItems", "Block New Items from Transaction Form"],
    ["stopSaleOnNegativeStock", "Stop Sale on Negative Stock"],
  ],
  ACCOUNTING: [
    ["accountingAuditTrail", "Keep Audit Trail"],
    ["roundOff", "Round Off Total Amount"],
    ["autoCashbook", "Update Cashbook Automatically"],
  ],
};

const defaultTaxRates = [
  ["IGST@0%", 0],
  ["SGST@0%", 0],
  ["CGST@0%", 0],
  ["IGST@0.25%", 0.25],
  ["SGST@0.125%", 0.125],
  ["CGST@0.125%", 0.125],
  ["IGST@3%", 3],
  ["SGST@1.5%", 1.5],
  ["CGST@1.5%", 1.5],
  ["IGST@5%", 5],
  ["SGST@2.5%", 2.5],
  ["CGST@2.5%", 2.5],
  ["IGST@12%", 12],
  ["SGST@6%", 6],
  ["CGST@6%", 6],
  ["IGST@18%", 18],
  ["SGST@9%", 9],
  ["CGST@9%", 9],
  ["IGST@28%", 28],
  ["SGST@14%", 14],
  ["CGST@14%", 14],
  ["IGST@40%", 40],
  ["SGST@20%", 20],
  ["CGST@20%", 20],
  ["Exempt", 0],
].map(([name, rate]) => ({ name: String(name), rate: Number(rate) }));
const defaultTaxGroups = [0, 0.25, 3, 5, 12, 18, 28, 40].map((rate) => ({
  name: `GST@${rate}%`,
  sgst: rate / 2,
  cgst: rate / 2,
}));

function Toggle({
  checked,
  onChange,
  label,
  detail,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  detail?: string;
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[14px] text-[#1d2939]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-[18px] w-[18px] shrink-0 accent-[#47698c]"
      />
      <span>{label}</span>
      {detail && (
        <span title={detail} className="text-[#b2b7bd]">
          <CircleHelp size={13} fill="currentColor" className="text-[#b2b7bd]" />
        </span>
      )}
    </label>
  );
}

function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold text-[#171717]">
        {title}
      </h2>
      {children}
    </section>
  );
}

type PrefixOption = { value: string; description?: string; badge?: string; custom?: boolean };

function PrefixDropdown({
  label,
  value,
  options,
  open,
  onToggle,
  onClose,
  onSelect,
  onDelete,
  newValue,
  onNewValueChange,
  onAdd,
}: {
  label: string;
  value: string;
  options: PrefixOption[];
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (value: string) => void;
  onDelete: (value: string) => void;
  newValue: string;
  onNewValueChange: (value: string) => void;
  onAdd: () => void;
}) {
  return (
    <div
      className="relative block text-[12px] text-[#64748b]"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      {label}
      <button
        type="button"
        aria-label={`${label} prefix`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={onToggle}
        className="mt-1 flex h-10 w-full items-center justify-between rounded border border-[#dce2ea] bg-white px-3 text-left text-[13px] text-[#202b38] outline-none focus:border-[#47698c]"
      >
        <span className="truncate">{value}</span>
        <ChevronDown size={16} className="shrink-0 text-[#aeb5bf]" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={`${label} prefix options`}
          className="absolute left-0 top-full z-30 mt-1 w-full min-w-[220px] rounded bg-white p-2 shadow-lg ring-1 ring-black/15"
        >
          {options.map((option) => (
            <div
              key={option.value}
              className={`flex min-h-8 items-center rounded px-1 ${value === option.value ? "bg-[#e9edf2]" : "hover:bg-[#f0f2f5]"}`}
            >
              <button
                type="button"
                role="option"
                aria-selected={value === option.value}
                onClick={() => onSelect(option.value)}
                className="flex min-w-0 flex-1 items-center gap-2 px-1.5 text-left text-[13px] text-[#1d2939]"
              >
                <span className="truncate">{option.value}</span>
                {option.badge && (
                  <span className="shrink-0 rounded-full bg-[#f3f5f8] px-2 py-0.5 text-[9px] font-semibold text-[#47698c]">
                    {option.badge}
                  </span>
                )}
                {option.description && (
                  <span className="truncate text-[11px] text-[#8a95a5]">{option.description}</span>
                )}
              </button>
              {option.custom && (
                <button
                  type="button"
                  aria-label={`Delete ${option.value} prefix`}
                  title={`Delete ${option.value}`}
                  onClick={() => onDelete(option.value)}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded text-[#8792a2] hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
          <div className="mt-2 flex items-center gap-2 border-t border-[#e5e7eb] pt-2">
            <input
              aria-label={`New ${label.toLowerCase()} prefix`}
              value={newValue}
              onChange={(event) => onNewValueChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onAdd();
                }
              }}
              className="h-8 min-w-0 flex-1 rounded border border-[#4354d8] px-2 text-[13px] text-[#202b38] outline-none"
            />
            <button
              type="button"
              onClick={onAdd}
              className="h-8 rounded bg-[#47698c] px-3 text-[12px] font-semibold text-white hover:bg-[#0876d8]"
            >
              ADD
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { confirm } = useToast();
  const { setBusinessName, updateSettings } = useBusinessName();
  const [business, setBusiness] = useState<Business | null>(null);
  const [settings, setSettings] = useState<SettingValues>(defaults);
  const [settingsId, setSettingsId] = useState("");
  const settingsIdRef = useRef("");
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [activeSection, setActiveSection] = useState("GENERAL");
  const [sectionRestored, setSectionRestored] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [firmModal, setFirmModal] = useState(false);
  const [confirmCloseSettings, setConfirmCloseSettings] = useState(false);
  const [editingFirm, setEditingFirm] = useState<Firm | null>(null);
  const [firmSaving, setFirmSaving] = useState(false);
  const [lastBackup, setLastBackup] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [transactionDialog, setTransactionDialog] = useState<
    "terms" | "fields" | "transport" | "charges" | "partyReminder" | null
  >(null);
  const [openPrefixDropdown, setOpenPrefixDropdown] = useState("");
  const [newPrefixValue, setNewPrefixValue] = useState("");

  useEffect(() => {
    const savedSection = window.localStorage.getItem("vyaparflow.settings.activeSection");
    if (savedSection && sections.includes(savedSection)) setActiveSection(savedSection);
    setSectionRestored(true);
  }, []);

  useEffect(() => {
    if (sectionRestored)
      window.localStorage.setItem("vyaparflow.settings.activeSection", activeSection);
  }, [activeSection, sectionRestored]);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [taxListOpen, setTaxListOpen] = useState(false);
  const [taxEditor, setTaxEditor] = useState<TaxEditor | null>(null);
  const [itemCustomFieldsOpen, setItemCustomFieldsOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const businessResponse = await fetch("/api/v1/businesses");
      const businessResult = await businessResponse.json();
      if (!businessResponse.ok)
        throw new Error(businessResult.error || "Could not load business settings.");
      const activeBusiness = (
        Array.isArray(businessResult.data) ? businessResult.data[0] : null
      ) as Business | null;
      setBusiness(activeBusiness);
      if (!activeBusiness) return;
      const response = await fetch(
        `/api/v1/settings?businessId=${encodeURIComponent(activeBusiness.id)}`,
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load settings.");
      const record = (Array.isArray(result.data) ? result.data : []).find(
        (item: SettingRecord) => item.title === "Business Settings",
      ) as SettingRecord | undefined;
      if (record) {
        setSettingsId(record.id);
        settingsIdRef.current = record.id;
        const singleFirmSettings = {
          ...defaults,
          ...record.payload,
          multiFirm: false,
          selectedFirmId: activeBusiness.firms?.[0]?.id || activeBusiness.id,
        };
        setSettings(singleFirmSettings);
        updateSettings(singleFirmSettings);
        if (record.payload.lastBackupAt) setLastBackup(String(record.payload.lastBackupAt));
      }
    } catch (cause) {
      setSaveState("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  const persist = useCallback(
    (next: SettingValues) => {
      const singleFirmSettings = {
        ...next,
        multiFirm: false,
        selectedFirmId: business?.firms?.[0]?.id || business?.id || "",
      };
      setSettings(singleFirmSettings);
      updateSettings(singleFirmSettings);
      if (!business) return;
      setSaveState("saving");
      saveQueue.current = saveQueue.current
        .then(async () => {
          const body = {
            businessId: business.id,
            title: "Business Settings",
            payload: singleFirmSettings,
          };
          const response = settingsIdRef.current
            ? await fetch(`/api/v1/settings/${encodeURIComponent(settingsIdRef.current)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              })
            : await fetch("/api/v1/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...body, firmId: null }),
              });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save settings.");
          if (result.data?.id) {
            settingsIdRef.current = result.data.id;
            setSettingsId(result.data.id);
          }
          setSaveState("saved");
        })
        .catch(() => setSaveState("error"));
    },
    [business, updateSettings],
  );

  function setValue(key: string, value: unknown) {
    persist({ ...settings, [key]: value });
  }
  async function saveTransactionPasscode() {
    if (passcodeInput.length < 4) {
      window.alert("Passcode must be at least 4 characters.");
      return;
    }
    const hashedPasscode = await hash(passcodeInput, 10);
    setValue("transactionEditPasscodeHash", hashedPasscode);
    setPasscodeInput("");
  }
  function toggle(key: string, label: string, detail?: string) {
    return (
      <Toggle
        key={key}
        label={label}
        detail={detail}
        checked={Boolean(settings[key] ?? defaults[key])}
        onChange={(value) => setValue(key, value)}
      />
    );
  }
  const partyAdditionalFields = (
    Array.isArray(settings.partyAdditionalFields) ? settings.partyAdditionalFields : []
  ) as PartyAdditionalField[];
  function updatePartyAdditionalField(index: number, patch: Partial<PartyAdditionalField>) {
    const next = Array.from({ length: 4 }, (_, fieldIndex) => ({
      name: partyAdditionalFields[fieldIndex]?.name || "",
      enabled: partyAdditionalFields[fieldIndex]?.enabled || false,
      showInPrint: partyAdditionalFields[fieldIndex]?.showInPrint || false,
      dateFormat: partyAdditionalFields[fieldIndex]?.dateFormat || "dd/mm/yy",
    }));
    next[index] = { ...next[index], ...patch };
    setValue("partyAdditionalFields", next);
  }
  const itemCustomFields = (
    Array.isArray(settings.itemCustomFields) ? settings.itemCustomFields : []
  ) as ItemCustomField[];
  function updateItemCustomField(index: number, patch: Partial<ItemCustomField>) {
    const next = Array.from({ length: 6 }, (_, fieldIndex) => ({
      name: itemCustomFields[fieldIndex]?.name || "",
      enabled: itemCustomFields[fieldIndex]?.enabled || false,
      showInPrint: itemCustomFields[fieldIndex]?.showInPrint || false,
    }));
    next[index] = { ...next[index], ...patch };
    setValue("itemCustomFields", next);
  }

  async function saveFirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    const form = new FormData(event.currentTarget);
    setFirmSaving(true);
    try {
      const firm = {
        ...(editingFirm?.id ? { id: editingFirm.id } : {}),
        name: String(form.get("name") || "").trim(),
        gstin: String(form.get("gstin") || "").trim(),
        stateCode: String(form.get("stateCode") || "").trim(),
      };
      const companyName = editingFirm ? firm.name : business.name;
      const response = await fetch("/api/v1/businesses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          name: companyName,
          ...(editingFirm ? { legalName: firm.name } : {}),
          firms: [firm],
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save firm.");
      setBusiness(result.data);
      if (editingFirm) await setBusinessName(firm.name);
      setFirmModal(false);
      setEditingFirm(null);
    } catch {
      setSaveState("error");
    } finally {
      setFirmSaving(false);
    }
  }

  async function createBackup() {
    if (!business || backupBusy) return;
    setBackupBusy(true);
    try {
      const resources = [
        "parties",
        "items",
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "loan-accounts",
        "loan-transactions",
        "cashbook",
        "bank-accounts",
        "cheques",
        "settings",
      ];
      const params = new URLSearchParams({ businessId: business.id });
      const values = await Promise.all(
        resources.map(async (resource) => {
          const response = await fetch(`/api/v1/${resource}?${params}`);
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || `Could not back up ${resource}.`);
          return { resource, data: result.data || [] };
        }),
      );
      const timestamp = new Date().toISOString();
      const blob = new Blob(
        [
          JSON.stringify(
            {
              business: { id: business.id, name: business.name },
              createdAt: timestamp,
              data: values,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `agariss-bill-desk-backup-${timestamp.slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setLastBackup(timestamp);
      setValue("lastBackupAt", timestamp);
    } catch {
      setSaveState("error");
    } finally {
      setBackupBusy(false);
    }
  }

  const visibleSections = sections;
  const currentFirm = business?.firms?.[0];
  const activePrefixFirmId = currentFirm?.id || business?.id || "default";
  const prefixFirms = business?.firms?.length
    ? business.firms.slice(0, 1)
    : business
      ? [{ id: business.id, name: business.legalName || business.name }]
      : [];
  const transactionPrefixes = (settings.transactionPrefixes || {}) as Record<
    string,
    Record<string, string>
  >;
  const activePrefixes = transactionPrefixes[activePrefixFirmId] || {};
  const customPrefixOptions =
    ((settings.transactionPrefixOptions || {}) as Record<string, string[]>)[activePrefixFirmId] ||
    [];
  const currentDate = new Date();
  const fiscalStartYear =
    currentDate.getMonth() >= 3 ? currentDate.getFullYear() : currentDate.getFullYear() - 1;
  const fiscalEndYear = String(fiscalStartYear + 1).slice(-2);
  const prefixOptions: PrefixOption[] = [
    { value: "None" },
    { value: `${fiscalStartYear}-${fiscalEndYear}`, badge: "MOST USED" },
    {
      value: `FY${String(fiscalStartYear).slice(-2)}-${fiscalEndYear}`,
      description: "Financial Year",
    },
    { value: "INV", description: "INV- for Invoice, EST- for Estimate" },
    { value: "KN", description: "Firm name initials" },
    ...customPrefixOptions
      .filter(
        (value) =>
          ![
            "None",
            `${fiscalStartYear}-${fiscalEndYear}`,
            `FY${String(fiscalStartYear).slice(-2)}-${fiscalEndYear}`,
            "INV",
            "KN",
          ].includes(value),
      )
      .map((value) => ({ value, custom: true })),
  ];
  const renderedOptions = navSettings[activeSection];

  function setTransactionPrefix(documentType: string, value: string) {
    const next = {
      ...transactionPrefixes,
      [activePrefixFirmId]: { ...activePrefixes, [documentType]: value },
    };
    setValue("transactionPrefixes", next);
  }

  function addPrefixOption() {
    const value = newPrefixValue.trim();
    if (!value || !openPrefixDropdown) return;
    const prefixOptionsByFirm = (settings.transactionPrefixOptions || {}) as Record<
      string,
      string[]
    >;
    const nextOptions = [...(prefixOptionsByFirm[activePrefixFirmId] || [])];
    if (!prefixOptions.some((option) => option.value.toLowerCase() === value.toLowerCase()))
      nextOptions.push(value);
    persist({
      ...settings,
      transactionPrefixOptions: { ...prefixOptionsByFirm, [activePrefixFirmId]: nextOptions },
      transactionPrefixes: {
        ...transactionPrefixes,
        [activePrefixFirmId]: { ...activePrefixes, [openPrefixDropdown]: value },
      },
    });
    setNewPrefixValue("");
    setOpenPrefixDropdown("");
  }

  function deletePrefixOption(value: string) {
    const prefixOptionsByFirm = (settings.transactionPrefixOptions || {}) as Record<
      string,
      string[]
    >;
    const nextCustomOptions = (prefixOptionsByFirm[activePrefixFirmId] || []).filter(
      (option) => option !== value,
    );
    const nextPrefixes = { ...activePrefixes };
    for (const [documentType, selectedValue] of Object.entries(nextPrefixes)) {
      if (selectedValue === value) nextPrefixes[documentType] = "None";
    }
    persist({
      ...settings,
      transactionPrefixOptions: { ...prefixOptionsByFirm, [activePrefixFirmId]: nextCustomOptions },
      transactionPrefixes: { ...transactionPrefixes, [activePrefixFirmId]: nextPrefixes },
    });
  }

  function displayPrefixValue(value: string) {
    if (value === "Year") return `${fiscalStartYear}-${fiscalEndYear}`;
    if (value === "Financial Year")
      return `FY${String(fiscalStartYear).slice(-2)}-${fiscalEndYear}`;
    if (value === "Custom") return "Custom";
    return value;
  }

  const additionalFields = (
    Array.isArray(settings.additionalFields) ? settings.additionalFields : []
  ) as { name: string; enabled: boolean }[];
  const additionalCharges = (
    Array.isArray(settings.additionalCharges) ? settings.additionalCharges : []
  ) as { name: string; enabled: boolean; type: string }[];
  function updateAdditionalField(
    index: number,
    patch: Partial<{ name: string; enabled: boolean }>,
  ) {
    const next = Array.from({ length: 4 }, (_, fieldIndex) => ({
      ...(additionalFields[fieldIndex] || {}),
      name: additionalFields[fieldIndex]?.name || "",
      enabled: additionalFields[fieldIndex]?.enabled || false,
    }));
    next[index] = { ...next[index], ...patch };
    setValue("additionalFields", next);
  }
  function updateAdditionalCharge(
    index: number,
    patch: Partial<{ name: string; enabled: boolean; type: string }>,
  ) {
    const next = Array.from({ length: 4 }, (_, chargeIndex) => ({
      ...(additionalCharges[chargeIndex] || {}),
      name: additionalCharges[chargeIndex]?.name || "",
      enabled: additionalCharges[chargeIndex]?.enabled || false,
      type: additionalCharges[chargeIndex]?.type || "Amount",
    }));
    next[index] = { ...next[index], ...patch };
    setValue("additionalCharges", next);
  }
  const taxRates = (
    Array.isArray(settings.taxRates) ? settings.taxRates : defaultTaxRates
  ) as TaxRate[];
  const taxGroups = (
    Array.isArray(settings.taxGroups) ? settings.taxGroups : defaultTaxGroups
  ) as TaxGroup[];
  function openTaxEditor(kind: TaxEditor["kind"], index: number | null) {
    const item = index === null ? null : kind === "rate" ? taxRates[index] : taxGroups[index];
    const rateItem = kind === "rate" ? (item as TaxRate | null) : null;
    const inferredType =
      rateItem?.type ||
      (["SGST", "CGST", "IGST"].find((type) => rateItem?.name.startsWith(`${type}@`)) as
        TaxEditor["type"] | undefined) ||
      "Other";
    const groupItem = kind === "group" ? (item as TaxGroup | null) : null;
    const selectedTaxNames =
      groupItem?.taxRateNames ||
      (groupItem
        ? taxRates
            .filter((rate) => {
              const type =
                rate.type ||
                (["SGST", "CGST", "IGST"].find((candidate) =>
                  rate.name.startsWith(`${candidate}@`),
                ) as TaxRate["type"] | undefined) ||
                "Other";
              return (
                (type === "SGST" && Number(rate.rate) === Number(groupItem.sgst)) ||
                (type === "CGST" && Number(rate.rate) === Number(groupItem.cgst))
              );
            })
            .map((rate) => rate.name)
        : []);
    setTaxEditor({
      kind,
      index,
      name: item?.name || "",
      rate: kind === "rate" ? String(rateItem?.rate ?? "") : "0",
      type: inferredType,
      sgst: kind === "group" ? String(groupItem?.sgst ?? "0") : "0",
      cgst: kind === "group" ? String(groupItem?.cgst ?? "0") : "0",
      selectedTaxNames,
    });
  }
  function saveTaxEditor() {
    if (!taxEditor?.name.trim()) return;
    if (taxEditor.kind === "rate") {
      const next = [...taxRates];
      const value = {
        name: taxEditor.name.trim(),
        rate: Math.max(0, Number(taxEditor.rate) || 0),
        type: taxEditor.type,
      };
      if (taxEditor.index === null) next.push(value);
      else next[taxEditor.index] = value;
      setValue("taxRates", next);
    } else {
      const next = [...taxGroups];
      const selectedRates = taxRates.filter((rate) =>
        taxEditor.selectedTaxNames.includes(rate.name),
      );
      const value = {
        name: taxEditor.name.trim(),
        taxRateNames: taxEditor.selectedTaxNames,
        sgst: selectedRates
          .filter((rate) => (rate.type || rate.name.split("@")[0]) === "SGST")
          .reduce((sum, rate) => sum + Number(rate.rate || 0), 0),
        cgst: selectedRates
          .filter((rate) => (rate.type || rate.name.split("@")[0]) === "CGST")
          .reduce((sum, rate) => sum + Number(rate.rate || 0), 0),
      };
      if (taxEditor.index === null) next.push(value);
      else next[taxEditor.index] = value;
      setValue("taxGroups", next);
    }
    setTaxEditor(null);
  }
  function deleteTaxItem(kind: TaxEditor["kind"], index: number) {
    confirm(`Delete this tax ${kind === "rate" ? "rate" : "group"}?`, "Delete", () => {
      setValue(
        kind === "rate" ? "taxRates" : "taxGroups",
        kind === "rate"
          ? taxRates.filter((_, itemIndex) => itemIndex !== index)
          : taxGroups.filter((_, itemIndex) => itemIndex !== index),
      );
    });
  }

  return (
    <main className="flex h-full min-h-0 bg-[#f8f8f8] text-[#101828] flex-col lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col bg-[#202b38] text-white lg:w-[320px]">
        <div className="flex h-[58px] items-center px-4">
          <h1 className="m-0 text-[21px] font-semibold">Settings</h1>
        </div>
        <nav className="min-h-0 flex-1 overflow-auto p-1 flex gap-1 lg:block">
          {visibleSections.map((section) => (
            <button
              type="button"
              key={section}
              onClick={() => setActiveSection(section)}
              className={`mb-1 h-12 lg:w-full rounded px-4 text-left text-[12px] font-semibold transition-colors shrink-0 ${activeSection === section ? "bg-[#3b5875] text-white" : "text-[#dce2ea] hover:bg-[#34465c]"}`}
            >
              {section}
            </button>
          ))}
        </nav>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col min-h-0">
        <header className="flex h-[52px] shrink-0 items-center justify-end border-b border-[#e2e2e2] bg-[#f3f5f8] px-6">
          <span
            aria-live="polite"
            className={`mr-4 text-xs ${saveState === "error" ? "text-rose-600" : "text-slate-500"}`}
          >
            {loading
              ? "Loading settings…"
              : saveState === "saving"
                ? "Saving…"
                : saveState === "error"
                  ? "Could not save. Try again."
                  : "Saved"}
          </span>
          <button
            type="button"
            aria-label="Close settings"
            onClick={() => setConfirmCloseSettings(true)}
            className="grid h-8 w-8 place-items-center rounded-full bg-[#9ba0a6] text-white shadow"
          >
            <X size={19} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto px-3 py-4 md:px-6 md:py-5">
          {activeSection === "GENERAL" ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-7 xl:grid-cols-3">
              <Card title="Application">
                <div className="space-y-3">
                  {toggle(
                    "enablePasscode",
                    "Enable Passcode",
                    "Require a passcode to open the workspace.",
                  )}
                  <label className="flex items-center gap-3 py-1 text-[14px]">
                    <span className="flex-1">
                      Business Currency{" "}
                      <CircleHelp size={13} className="ml-1 inline text-[#b2b7bd]" />
                    </span>
                    <span className="text-lg">
                      {settings.currency === "INR"
                        ? "₹"
                        : settings.currency === "USD"
                          ? "$"
                          : settings.currency === "EUR"
                            ? "€"
                            : "£"}
                    </span>
                    <CustomSelect
                      aria-label="Business currency"
                      value={String(settings.currency || "INR")}
                      onChange={(event) => setValue("currency", event.target.value)}
                      className="h-8 min-w-28 bg-transparent px-2 text-sm outline-none"
                    >
                      <option value="INR">INR - Indian Rupee</option>
                      <option value="USD">USD - US Dollar</option>
                      <option value="EUR">EUR - Euro</option>
                      <option value="GBP">GBP - Pound Sterling</option>
                      <option value="AED">AED - UAE Dirham</option>
                    </CustomSelect>
                  </label>
                  <label className="grid grid-cols-[auto_42px_1fr] items-center gap-2 text-[14px]">
                    <span>
                      Amount <small className="block text-[10px]">(upto Decimal Places)</small>
                    </span>
                    <input
                      aria-label="Amount decimal places"
                      type="number"
                      min="0"
                      max="4"
                      value={Number(settings.decimalPlaces ?? 2)}
                      onChange={(event) => setValue("decimalPlaces", Number(event.target.value))}
                      className="w-10 border-b bg-transparent text-center outline-none"
                    />
                    <span className="text-xs text-[#7a8595]">
                      e.g. {Number(0).toFixed(Number(settings.decimalPlaces ?? 2))}
                    </span>
                  </label>
                  {toggle("gstinNumber", "GSTIN Number", "Show GSTIN on business transactions.")}
                  {toggle(
                    "stopSaleOnNegativeStock",
                    "Stop Sale on Negative Stock",
                    "Block sales when item stock is zero.",
                  )}
                  {toggle("blockNewItems", "Block New Items from Txn Form")}
                  {toggle("blockNewParties", "Block New Parties from Txn Form")}
                </div>
              </Card>
              <Card title="Firm Details">
                <div className="flex min-h-11 items-center gap-3 rounded-lg border border-[#dce2ea] bg-white px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {currentFirm?.name || business?.legalName || business?.name || "Firm details"}
                  </span>
                  <button
                    type="button"
                    aria-label={currentFirm ? `Edit ${currentFirm.name}` : "Set up firm details"}
                    onClick={() => {
                      setEditingFirm(currentFirm || null);
                      setFirmModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#47698c] hover:text-[#334f6e]"
                  >
                    <Pencil size={15} /> {currentFirm ? "Edit" : "Set up"}
                  </button>
                </div>
                <p className="mb-0 mt-2 text-xs text-[#64748b]">One firm is used for this business.</p>
              </Card>              <Card title="Backup & History">
                <div className="space-y-4">
                  {toggle("autoBackup", "Auto Backup", "Automatically back up business data.")}
                  <div className="flex items-center gap-2 pl-7 text-[13px] text-[#202b38]">
                    Last Backup{" "}
                    <span>
                      {lastBackup ? new Date(lastBackup).toLocaleString() : "No backup yet"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void createBackup()}
                      disabled={backupBusy}
                      className="ml-auto rounded-full bg-[#e7f2ff] px-3 py-1.5 text-xs font-semibold text-[#47698c] disabled:opacity-50"
                    >
                      {backupBusy ? "Preparing…" : "Back Up Now"}
                    </button>
                  </div>
                  {toggle(
                    "auditTrail",
                    "Audit Trail",
                    "Keep a record of changes to transactions and settings.",
                  )}
                </div>
              </Card>
              <Card title="More Transactions">
                <div className="space-y-2">
                  {toggle("estimateQuotation", "Estimate/Quotation")}
                  {toggle("proformaInvoice", "Proforma Invoice")}
                  {toggle("salePurchaseOrder", "Sale/Purchase Order")}
                  {toggle("otherIncome", "Other Income")}
                  {toggle("fixedAssets", "Fixed Assets (FA)")}
                  {toggle("deliveryChallan", "Delivery Challan")}
                  {Boolean(settings.deliveryChallan) && (
                    <div className="ml-5 space-y-1 border-l border-[#dce2e8] pl-3">
                      {toggle("deliveryChallanReturns", "Goods return on Delivery Challan")}
                      {toggle("deliveryChallanPrintAmount", "Print amount in Delivery Challan")}
                    </div>
                  )}
                </div>
              </Card>
              <Card title="Stock Transfer Between Godowns">
                <p className="mb-3 text-[13px] leading-5 text-[#758198]">
                  Manage your stores/godowns and transfer stock between them. Using this feature,
                  you can transfer stock between stores/godowns and manage your inventory more
                  efficiently.
                </p>
                {toggle("godownManagement", "Godown management & Stock transfer")}
              </Card>
            </div>
          ) : activeSection === "TRANSACTION" ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-7 xl:grid-cols-3">
              <Card title="Transaction Header">
                <div className="space-y-2">
                  {toggle("transactionBillNumber", "Invoice/Bill No.")}
                  {toggle("addTimeOnTransactions", "Add Time on Transactions")}
                  {toggle("cashSaleByDefault", "Cash Sale by default")}
                  {toggle("billingNameOfParties", "Billing Name of Parties")}
                  {toggle("customersPoDetails", "Customers P.O. Details on Transactions")}
                </div>
              </Card>
              <Card title="Items Table">
                <div className="space-y-2">
                  {toggle(
                    "inclusiveExclusiveTaxOnRate",
                    "Inclusive/Exclusive Tax on Rate(Price/Unit)",
                  )}
                  {toggle("displayPurchasePrice", "Display Purchase Price of Items")}
                  {toggle("showLastFiveSalePrice", "Show last 5 Sale Price of Items")}
                  {toggle("showLastFivePurchasePrice", "Show last 5 Purchase Price of Items")}
                  {toggle("freeItemQuantity", "Free Item Quantity")}
                  {toggle("showCount", "Count")}
                  <label className="ml-7 block text-xs text-[#8a95a5]">
                    Change Text
                    <input
                      value={String(settings.countChangeText || "")}
                      disabled={!settings.showCount}
                      onChange={(event) => setValue("countChangeText", event.target.value)}
                      className="mt-1 h-8 w-full rounded border border-[#d4d9e0] px-2 disabled:bg-slate-100"
                    />
                  </label>
                </div>
              </Card>
              <Card title="Taxes, Discount & Totals">
                <div className="space-y-2">
                  {toggle("transactionWiseTax", "Transaction wise Tax")}
                  {toggle("transactionWiseDiscount", "Transaction wise Discount")}
                  {toggle("roundOffTotal", "Round Off Total")}
                  <div className="flex items-center gap-4 pl-2 pt-1">
                    <CustomSelect
                      aria-label="Round-off method"
                      value={String(settings.roundOffMethod || "Nearest")}
                      disabled={!settings.roundOffTotal}
                      onChange={(event) => setValue("roundOffMethod", event.target.value)}
                      className="h-8 border-b bg-transparent px-2 text-sm disabled:opacity-50"
                    >
                      <option>Nearest</option>
                      <option>Up</option>
                      <option>Down</option>
                    </CustomSelect>
                    <span className="text-sm">To</span>
                    <CustomSelect
                      aria-label="Round-off step"
                      value={String(settings.roundOffTo || "1")}
                      disabled={!settings.roundOffTotal}
                      onChange={(event) => setValue("roundOffTo", event.target.value)}
                      className="h-8 min-w-20 border-b bg-transparent px-2 text-sm disabled:opacity-50"
                    >
                      <option value="1">1</option>
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="0.5">0.5</option>
                      <option value="0.1">0.1</option>
                    </CustomSelect>
                  </div>
                </div>
              </Card>
              <Card title="More Transaction Features">
                <div className="space-y-2">
                  {toggle("eWayBillNumber", "E-way bill no")}
                  {toggle("quickEntry", "Quick Entry")}
                  {toggle("doNotShowInvoicePreview", "Do not Show Invoice Preview")}
                  {toggle("repeatInvoices", "Repeat Invoices")}
                  {toggle(
                    "passcodeTransactionEditDelete",
                    "Enable Passcode for transaction edit/delete",
                  )}
                  {Boolean(settings.passcodeTransactionEditDelete) && (
                    <div className="ml-7 flex max-w-sm gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        value={passcodeInput}
                        onChange={(event) => setPasscodeInput(event.target.value)}
                        placeholder={
                          settings.transactionEditPasscodeHash
                            ? "Enter new passcode"
                            : "Create a 4+ character passcode"
                        }
                        className="h-9 min-w-0 flex-1 rounded border px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => void saveTransactionPasscode()}
                        className="rounded bg-[#e7f2ff] px-3 text-xs font-semibold text-[#47698c]"
                      >
                        Save passcode
                      </button>
                    </div>
                  )}
                  {toggle("discountDuringPayments", "Discount During Payments")}
                  {toggle("linkPaymentsToInvoices", "Link Payments to Invoices")}
                  {toggle("dueDatesAndPaymentTerms", "Due Dates and Payment Terms")}
                  {toggle(
                    "showProfitWhileMakingSaleInvoice",
                    "Show Profit while making Sale Invoice",
                  )}
                  {toggle("termsAndConditionsEnabled", "Terms and Conditions")}
                  <button
                    type="button"
                    disabled={!settings.termsAndConditionsEnabled}
                    onClick={() => setTransactionDialog("terms")}
                    className="ml-7 text-left text-[13px] text-[#47698c] disabled:text-slate-400"
                  >
                    Set Terms and Conditions
                  </button>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setTransactionDialog("fields")}
                      className="rounded bg-[#f3f5f8] px-3 py-2 text-[12px] text-[#47698c]"
                    >
                      Additional Fields &gt;
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransactionDialog("transport")}
                      className="rounded bg-[#f3f5f8] px-3 py-2 text-[12px] text-[#47698c]"
                    >
                      Transportation Details &gt;
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransactionDialog("charges")}
                      className="rounded bg-[#f3f5f8] px-3 py-2 text-[12px] text-[#47698c]"
                    >
                      Additional Charges &gt;
                    </button>
                  </div>
                </div>
              </Card>
              <Card title="Transaction Prefixes">
                <label className="mb-5 block text-[12px] text-[#64748b]">
                  Firm
                  <input
                    aria-label="Firm for transaction prefixes"
                    type="text"
                    value={prefixFirms.find((firm) => firm.id === activePrefixFirmId)?.name || ""}
                    readOnly
                    className="mt-1 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-[13px] text-[#202b38]"
                  />
                </label>
                <fieldset className="rounded border border-[#dce2ea] p-2">
                  <legend className="px-1 text-[12px] text-[#64748b]">Prefixes</legend>
                  <div className="grid grid-cols-1 gap-x-2 gap-y-3 sm:grid-cols-2">
                    {[
                      ["sale", "Sale"],
                      ["creditNote", "Credit Note"],
                      ["saleOrder", "Sale Order"],
                      ["purchaseOrder", "Purchase Order"],
                      ["estimate", "Estimate"],
                      ["proformaInvoice", "Proforma Invoice"],
                      ["deliveryChallan", "Delivery Challan"],
                      ["paymentIn", "Payment In"],
                    ].map(([key, label]) => (
                      <PrefixDropdown
                        key={key}
                        label={label}
                        value={displayPrefixValue(String(activePrefixes[key] || "None"))}
                        options={prefixOptions}
                        open={openPrefixDropdown === key}
                        onToggle={() => {
                          setOpenPrefixDropdown(openPrefixDropdown === key ? "" : key);
                          setNewPrefixValue("");
                        }}
                        onClose={() => setOpenPrefixDropdown("")}
                        onSelect={(value) => {
                          setTransactionPrefix(key, value);
                          setOpenPrefixDropdown("");
                        }}
                        onDelete={deletePrefixOption}
                        newValue={newPrefixValue}
                        onNewValueChange={setNewPrefixValue}
                        onAdd={addPrefixOption}
                      />
                    ))}
                  </div>
                </fieldset>
              </Card>
              <Card title="Billing Type">
                <div className="space-y-3">
                  {["Lite Sale", "Full Sale"].map((type) => (
                    <label
                      key={type}
                      className="flex cursor-pointer items-center gap-2 text-[14px]"
                    >
                      <input
                        type="radio"
                        name="billingType"
                        checked={String(settings.billingType || "Full Sale") === type}
                        onChange={() => setValue("billingType", type)}
                        className="h-4 w-4 accent-[#47698c]"
                      />
                      {type}
                    </label>
                  ))}
                </div>
              </Card>
            </div>
          ) : activeSection === "TAXES & GST" ? (
            taxListOpen ? (
              <div className="relative grid grid-cols-1 gap-6 xl:grid-cols-3 xl:gap-7">
                <button
                  type="button"
                  aria-label="Close tax list"
                  onClick={() => setTaxListOpen(false)}
                  className="absolute -right-3 -top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-[#9ba0a6] text-white shadow"
                >
                  <X size={17} />
                </button>
                <section className="min-w-0">
                  <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                    GST Settings
                  </h2>
                  <div className="space-y-3">
                    {toggle("gstEnabled", "Enable GST")}
                    {toggle("enableHsnSacCode", "Enable HSN/SAC Code")}
                    {toggle("reverseCharge", "Reverse Charge")}
                    {toggle("placeOfSupply", "Enable Place of Supply")}
                    {toggle("compositeScheme", "Composite Scheme")}
                    {toggle("enableTcs", "Enable TCS")}
                    {toggle("enableTds", "Enable TDS")}
                    <button
                      type="button"
                      onClick={() => setTaxListOpen(true)}
                      className="mt-1 rounded-md bg-[#f1f1f1] px-3 py-2 text-[12px] text-[#47698c]"
                    >
                      Tax List &gt;
                    </button>
                  </div>
                </section>
                <section className="min-w-0">
                  <h2 className="mb-2 flex items-center gap-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                    Tax Rates
                    <button
                      type="button"
                      aria-label="Add tax rate"
                      onClick={() => openTaxEditor("rate", null)}
                      className="text-[#a4a7aa] hover:text-[#47698c]"
                    >
                      <CirclePlus size={24} />
                    </button>
                  </h2>
                  <div className="max-h-[calc(100vh-155px)] overflow-y-auto pr-2">
                    {taxRates.map((rate, index) => (
                      <div
                        key={`${rate.name}-${index}`}
                        className="flex min-h-[43px] items-center border-b border-[#dce2ea] px-2 text-[12px] text-[#17345a]"
                      >
                        <span className="min-w-0 flex-1 truncate">{rate.name}</span>
                        <span className="mr-3">{rate.rate}</span>
                        <button
                          type="button"
                          aria-label={`Edit ${rate.name}`}
                          onClick={() => openTaxEditor("rate", index)}
                          className="mr-2 text-[#aeb1b4] hover:text-[#47698c]"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${rate.name}`}
                          onClick={() => deleteTaxItem("rate", index)}
                          className="text-[#b8babc] hover:text-rose-600"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="min-w-0">
                  <h2 className="mb-2 flex items-center gap-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                    Tax Group
                    <button
                      type="button"
                      aria-label="Add tax group"
                      onClick={() => openTaxEditor("group", null)}
                      className="text-[#a4a7aa] hover:text-[#47698c]"
                    >
                      <CirclePlus size={24} />
                    </button>
                  </h2>
                  <div className="max-h-[calc(100vh-155px)] overflow-y-auto pr-2">
                    {taxGroups.map((group, index) => (
                      <div
                        key={`${group.name}-${index}`}
                        className="min-h-[80px] border-b border-[#dce2ea] px-2 py-3 text-[12px] text-[#17345a]"
                      >
                        <div className="flex items-center">
                          <span className="min-w-0 flex-1 truncate">{group.name}</span>
                          <button
                            type="button"
                            aria-label={`Edit ${group.name}`}
                            onClick={() => openTaxEditor("group", index)}
                            className="mr-3 text-[#aeb1b4] hover:text-[#47698c]"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${group.name}`}
                            onClick={() => deleteTaxItem("group", index)}
                            className="text-[#b8babc] hover:text-rose-600"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-3 pl-2 text-[11px] text-[#234267]">
                          {(group.taxRateNames?.length
                            ? group.taxRateNames
                                .map((name) => taxRates.find((rate) => rate.name === name))
                                .filter((rate): rate is TaxRate => Boolean(rate))
                                .map((rate) => rate.name)
                            : [`SGST@${group.sgst}%`, `CGST@${group.cgst}%`]
                          ).map((taxName) => (
                            <span key={taxName}>{taxName}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            ) : (
              <div className="max-w-[490px]">
                <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  GST Settings
                </h2>
                <div className="space-y-3">
                  {toggle("gstEnabled", "Enable GST")}
                  {toggle("enableHsnSacCode", "Enable HSN/SAC Code")}
                  {toggle("reverseCharge", "Reverse Charge")}
                  {toggle("placeOfSupply", "Enable Place of Supply")}
                  {toggle("compositeScheme", "Composite Scheme")}
                  {toggle("enableTcs", "Enable TCS")}
                  {toggle("enableTds", "Enable TDS")}
                  <button
                    type="button"
                    onClick={() => setTaxListOpen(true)}
                    className="mt-1 rounded-md bg-[#f1f1f1] px-3 py-2 text-[12px] text-[#47698c]"
                  >
                    Tax List &gt;
                  </button>
                </div>
              </div>
            )
          ) : activeSection === "PARTY" ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 xl:gap-7">
              <section className="min-w-0">
                <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Party Settings
                </h2>
                <div className="space-y-3">
                  {toggle("partyGrouping", "Party Grouping", "Group parties into categories.")}
                  {toggle(
                    "shippingAddress",
                    "Shipping Address",
                    "Allow a separate shipping address for parties.",
                  )}
                  {toggle(
                    "managePartyStatus",
                    "Manage Party Status",
                    "Track active and inactive party status.",
                  )}
                  {toggle(
                    "enablePaymentReminder",
                    "Enable Payment Reminder",
                    "Send reminders when party payments are due.",
                  )}
                  <div className="flex items-center gap-2 text-[13px]">
                    <span>Remind me for payment due in</span>
                    <CircleHelp size={13} className="text-[#b2b7bd]" />
                    <input
                      aria-label="Payment reminder due days"
                      type="number"
                      min="1"
                      value={Number(settings.reminderDueDays ?? 1)}
                      onChange={(event) =>
                        setValue("reminderDueDays", Math.max(1, Number(event.target.value) || 1))
                      }
                      disabled={!settings.enablePaymentReminder}
                      className="h-8 w-12 border-b bg-transparent text-center disabled:opacity-50"
                    />
                    <span>(days)</span>
                  </div>
                  <button
                    type="button"
                    disabled={!settings.enablePaymentReminder}
                    onClick={() => setTransactionDialog("partyReminder")}
                    className="rounded-md bg-[#f1f1f1] px-3 py-2 text-[12px] text-[#47698c] disabled:opacity-50"
                  >
                    Reminder Message &gt;
                  </button>
                </div>
              </section>
              <section className="min-w-0">
                <h2 className="mb-2 flex items-center gap-1 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Additional fields
                  <CircleHelp size={13} className="text-[#b2b7bd]" />
                </h2>
                <div className="space-y-5">
                  {Array.from({ length: 4 }, (_, index) => {
                    const field = partyAdditionalFields[index] || {
                      name: "",
                      enabled: false,
                      showInPrint: false,
                      dateFormat: "dd/mm/yy",
                    };
                    return (
                      <div
                        key={index}
                        className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-2 gap-y-2"
                      >
                        <input
                          aria-label={`Enable party additional field ${index + 1}`}
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(event) =>
                            updatePartyAdditionalField(index, { enabled: event.target.checked })
                          }
                          className="mt-2 h-[18px] w-[18px] accent-[#47698c]"
                        />
                        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2">
                          <div className="flex gap-2">
                            <input
                              aria-label={`Party additional field ${index + 1} name`}
                              value={field.name}
                              onChange={(event) =>
                                updatePartyAdditionalField(index, { name: event.target.value })
                              }
                              placeholder={`Additional Field ${index + 1}`}
                              className="h-10 min-w-0 flex-1 rounded border border-[#c8c8c8] px-3 text-[13px] outline-none focus:border-[#47698c]"
                            />
                            {index === 3 && (
                              <CustomSelect
                                aria-label="Party date field format"
                                value={field.dateFormat}
                                onChange={(event) =>
                                  updatePartyAdditionalField(index, {
                                    dateFormat: event.target.value,
                                  })
                                }
                                className="h-10 w-[115px] rounded border border-[#c8c8c8] bg-white px-2 text-[13px]"
                              >
                                <option>dd/mm/yy</option>
                                <option>dd/mm/yyyy</option>
                                <option>mm/dd/yyyy</option>
                                <option>yyyy-mm-dd</option>
                              </CustomSelect>
                            )}
                          </div>
                          <label className="col-span-2 ml-auto flex items-center gap-2 text-[13px]">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={field.showInPrint}
                              aria-label={`Show party field ${index + 1} in print`}
                              onClick={() =>
                                updatePartyAdditionalField(index, {
                                  showInPrint: !field.showInPrint,
                                })
                              }
                              className={`relative h-[16px] w-[36px] rounded-full ${field.showInPrint ? "bg-[#47698c]" : "bg-[#dce2ea]"}`}
                            >
                              <span
                                className={`absolute top-[-2px] h-5 w-5 rounded-full bg-[#bdbdbd] shadow ${field.showInPrint ? "left-[16px] bg-[#47698c]" : "left-0"}`}
                              />
                            </button>
                            Show In Print
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="min-w-0">
                <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Enable Loyalty Point
                </h2>
                {toggle(
                  "enableLoyaltyPoint",
                  "Enable Loyalty Point",
                  "Track loyalty points for parties.",
                )}
              </section>
            </div>
          ) : activeSection === "ITEM" ? (
            <div className="grid max-w-[1150px] grid-cols-1 gap-6 xl:grid-cols-3 xl:gap-7">
              <section className="min-w-0">
                <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Item Settings
                </h2>
                <div className="space-y-3">
                  {toggle("enableItem", "Enable Item")}
                  <label className="flex min-h-9 items-center gap-2 text-[14px]">
                    <span>What do you sell?</span>
                    <CircleHelp size={13} className="text-[#b2b7bd]" />
                    <CustomSelect
                      aria-label="What do you sell"
                      value={String(settings.itemType || "Product/Service")}
                      onChange={(event) => setValue("itemType", event.target.value)}
                      className="h-8 border-b border-[#dce2ea] bg-transparent px-1"
                    >
                      <option>Product/Service</option>
                      <option>Product</option>
                      <option>Service</option>
                    </CustomSelect>
                  </label>
                  {toggle("barcodeScan", "Barcode Scan")}
                  {toggle("stockMaintenance", "Stock Maintenance")}
                  {toggle("manufacturing", "Manufacturing")}
                  {toggle("showLowStockDialog", "Show Low Stock Dialog")}
                  {toggle("itemsUnit", "Items Unit")}
                  {toggle("defaultUnit", "Default Unit")}
                  {toggle("itemCategory", "Item Category")}
                  {toggle("partyWiseItemRate", "Party Wise Item Rate")}
                  <label className="flex min-h-9 items-center gap-2 text-[14px]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.itemDescription)}
                      onChange={(event) => setValue("itemDescription", event.target.checked)}
                      className="h-[18px] w-[18px] accent-[#47698c]"
                    />
                    <span>Description</span>
                    <input
                      aria-label="Description change text"
                      value={String(settings.itemDescriptionText || "")}
                      onChange={(event) => setValue("itemDescriptionText", event.target.value)}
                      placeholder="Change Text"
                      className="w-[88px] border-b border-transparent bg-transparent text-[12px] text-[#a3a3a3] outline-none focus:border-[#47698c]"
                    />
                    <CircleHelp size={13} className="text-[#b2b7bd]" />
                  </label>
                  {toggle("itemWiseTax", "Item wise Tax")}
                  {toggle("itemWiseDiscount", "Item wise Discount")}
                  {toggle("updateSalePriceFromTransaction", "Update Sale Price from Transaction")}
                  <div className="flex items-center gap-2 pt-1 text-[13px]">
                    <span>Quantity</span>
                    <CircleHelp size={13} className="text-[#b2b7bd]" />
                    <small className="text-[9px]">(upto Decimal Places)</small>
                    <input
                      aria-label="Quantity decimal places"
                      type="number"
                      min="0"
                      max="4"
                      value={Number(settings.quantityDecimalPlaces ?? 2)}
                      onChange={(event) =>
                        setValue(
                          "quantityDecimalPlaces",
                          Math.max(0, Math.min(4, Number(event.target.value) || 0)),
                        )
                      }
                      className="w-8 border-b bg-transparent text-center"
                    />
                    <span className="text-[11px] text-[#8a95a5]">
                      e.g. {Number(0).toFixed(Number(settings.quantityDecimalPlaces ?? 2))}
                    </span>
                  </div>
                  {toggle("wholesalePrice", "Wholesale Price")}
                </div>
              </section>
              <section className="min-w-0">
                <h2 className="mb-5 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Additional Item Fields
                </h2>
                <div className="space-y-4">
                  <h3 className="m-0 text-[15px] font-semibold text-[#53647f]">MRP/Price</h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label="Enable MRP"
                      checked={Boolean(settings.itemMrp)}
                      onChange={(event) => setValue("itemMrp", event.target.checked)}
                      className="h-[18px] w-[18px] accent-[#47698c]"
                    />
                    <span className="min-w-0 flex-1 text-[14px]">
                      MRP <CircleHelp size={13} className="inline text-[#b2b7bd]" />
                    </span>
                    <input
                      aria-label="MRP field name"
                      value={String(settings.itemMrpName || "MRP")}
                      onChange={(event) => setValue("itemMrpName", event.target.value)}
                      placeholder="MRP"
                      className="h-10 w-[100px] rounded border border-[#c8c8c8] px-3 text-[13px]"
                    />
                  </div>
                  <Toggle
                    checked={Boolean(settings.calculateTaxBasedOnMrp)}
                    onChange={(value) => setValue("calculateTaxBasedOnMrp", value)}
                    label="Calculate Tax based on MRP"
                    detail="Calculate item tax from MRP."
                  />
                  <h3 className="m-0 pt-2 text-[15px] font-semibold text-[#53647f]">
                    Serial No. Tracking <CircleHelp size={13} className="inline text-[#b2b7bd]" />
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.serialNumberTracking)}
                      onChange={(event) => setValue("serialNumberTracking", event.target.checked)}
                      aria-label="Enable serial number tracking"
                      className="h-[18px] w-[18px] accent-[#47698c]"
                    />
                    <span className="min-w-0 flex-1 text-[14px]">Serial No./ IMEI No. etc</span>
                    <input
                      aria-label="Serial number field name"
                      value={String(settings.serialNumberFieldName || "Serial No.")}
                      onChange={(event) => setValue("serialNumberFieldName", event.target.value)}
                      placeholder="Serial No."
                      className="h-10 w-[100px] rounded border border-[#c8c8c8] px-3 text-[13px]"
                    />
                  </div>
                  <h3 className="m-0 pt-2 text-[15px] font-semibold text-[#53647f]">
                    Batch Tracking <CircleHelp size={13} className="inline text-[#b2b7bd]" />
                  </h3>
                  {(
                    [
                      ["batchNumber", "Batch No.", "batchNumberFieldName"],
                      ["expiryDate", "Exp Date", "expiryDateFieldName"],
                      ["manufacturingDate", "Mfg Date", "manufacturingDateFieldName"],
                      ["modelNumber", "Model No.", "modelNumberFieldName"],
                      ["itemSize", "Size", "itemSizeFieldName"],
                    ] as const
                  ).map(([key, label, nameKey]) => (
                    <div key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Enable ${label}`}
                        checked={Boolean(settings[key])}
                        onChange={(event) => setValue(key, event.target.checked)}
                        className="h-[18px] w-[18px] accent-[#47698c]"
                      />
                      <span className="min-w-0 flex-1 text-[14px]">{label}</span>
                      {key === "expiryDate" || key === "manufacturingDate" ? (
                        <CustomSelect
                          aria-label={`${label} format`}
                          value={String(
                            settings[
                              key === "expiryDate" ? "expiryDateFormat" : "manufacturingDateFormat"
                            ] || (key === "expiryDate" ? "mm/yy" : "dd/mm/yy"),
                          )}
                          onChange={(event) =>
                            setValue(
                              key === "expiryDate" ? "expiryDateFormat" : "manufacturingDateFormat",
                              event.target.value,
                            )
                          }
                          className="h-10 w-[100px] rounded border border-[#c8c8c8] bg-white px-2 text-[13px]"
                        >
                          <option>mm/yy</option>
                          <option>dd/mm/yy</option>
                          <option>dd/mm/yyyy</option>
                          <option>mm/yyyy</option>
                        </CustomSelect>
                      ) : null}
                      <input
                        aria-label={`${label} field name`}
                        value={String(settings[nameKey] || label)}
                        onChange={(event) => setValue(nameKey, event.target.value)}
                        placeholder={label}
                        className="h-10 w-[100px] rounded border border-[#c8c8c8] px-3 text-[13px]"
                      />
                    </div>
                  ))}
                </div>
              </section>
              <section className="min-w-0">
                <h2 className="mb-2 flex items-center gap-1 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                  Item Custom Fields <CircleHelp size={14} className="text-[#75819a]" />
                </h2>
                <button
                  type="button"
                  onClick={() => setItemCustomFieldsOpen(true)}
                  className="rounded-md bg-[#f1f1f1] px-3 py-2 text-[13px] text-[#47698c]"
                >
                  Add Custom Fields &gt;
                </button>
              </section>
            </div>
          ) : activeSection === "ACCOUNTING" ? (
            <div className="max-w-[490px]">
              <h2 className="mb-2 border-b border-[#dce2ea] pb-3 text-[16px] font-semibold">
                Accounting
              </h2>
              <div className="space-y-3">
                {toggle("enableAccountingModule", "Enable Accounting module")}
                {Boolean(settings.enableAccountingModule) && (
                  <div className="ml-5">
                    {toggle("allowJournalEntries", "Allow Journal entries")}
                  </div>
                )}
                {toggle("showGstr1Errors", "Show GSTR-1 Errors")}
              </div>
            </div>
          ) : activeSection === "PRINT" ? (
            <PrintSettingsPanel business={business} settings={settings} setValue={setValue} />
          ) : (
            <div className="max-w-4xl">
              <h2 className="mb-7 border-b border-[#dce2ea] pb-3 text-lg font-semibold">
                {activeSection}
              </h2>
              {activeSection === "TRANSACTION MESSAGE" && (
                <label className="mb-6 block max-w-2xl text-sm">
                  Default Transaction Message
                  <textarea
                    value={String(settings.transactionMessage || "")}
                    onChange={(event) => setValue("transactionMessage", event.target.value)}
                    placeholder="Enter the message to print on transactions"
                    className="mt-2 h-28 w-full rounded border border-[#dce2ea] bg-white p-3 outline-none focus:border-[#47698c]"
                  />
                </label>
              )}
              {activeSection === "MULTI CURRENCY" && (
                <label className="mb-6 block max-w-md text-sm">
                  Default Currency
                  <CustomSelect
                    value={String(settings.currency || "INR")}
                    onChange={(event) => setValue("currency", event.target.value)}
                    className="mt-2 h-10 w-full rounded border border-[#dce2ea] bg-white px-3"
                  >
                    <option value="INR">INR - Indian Rupee</option>
                    <option value="USD">USD - US Dollar</option>
                    <option value="EUR">EUR - Euro</option>
                    <option value="GBP">GBP - Pound Sterling</option>
                  </CustomSelect>
                </label>
              )}
              {renderedOptions ? (
                <div className="grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
                  {renderedOptions.map(([key, label, detail]) =>
                    toggle(
                      key,
                      label,
                      detail ? "Configure this option for business transactions." : undefined,
                    ),
                  )}
                </div>
              ) : (
                activeSection !== "TRANSACTION MESSAGE" &&
                activeSection !== "MULTI CURRENCY" && (
                  <p className="text-sm text-[#64748b]">
                    These options are saved automatically when changed.
                  </p>
                )
              )}
            </div>
          )}
        </div>
      </section>
      {transactionDialog && (
        <div
          className="fixed inset-0 z-[30000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTransactionDialog(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[560px] rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#e2e5ea] px-5 py-4">
              <h2 className="m-0 text-lg font-semibold">
                {transactionDialog === "terms"
                  ? "Terms and Conditions"
                  : transactionDialog === "fields"
                    ? "Additional Fields"
                    : transactionDialog === "charges"
                      ? "Additional Charges"
                      : transactionDialog === "partyReminder"
                        ? "Reminder Message"
                        : "Transportation Details"}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTransactionDialog(null)}
                className="text-[#667085]"
              >
                <X size={20} />
              </button>
            </header>
            <div className="space-y-4 p-5">
              {transactionDialog === "partyReminder" && (
                <label className="block text-sm">
                  Reminder Message
                  <textarea
                    autoFocus
                    value={String(settings.partyReminderMessage || "")}
                    onChange={(event) => setValue("partyReminderMessage", event.target.value)}
                    placeholder="Enter payment reminder message"
                    className="mt-2 h-36 w-full rounded border border-[#dce2ea] bg-white p-3 outline-none focus:border-[#47698c]"
                  />
                </label>
              )}
              {transactionDialog === "terms" && (
                <label className="block text-sm">
                  Terms and Conditions
                  <textarea
                    autoFocus
                    value={String(settings.termsAndConditions || "")}
                    onChange={(event) => setValue("termsAndConditions", event.target.value)}
                    placeholder="Enter terms and conditions to show on invoices"
                    className="mt-2 h-40 w-full rounded border border-[#dce2ea] p-3 outline-none focus:border-[#47698c]"
                  />
                </label>
              )}
              {transactionDialog === "fields" && (
                <div className="space-y-3">
                  <p className="m-0 text-sm text-[#667085]">
                    Configure up to four extra fields for transaction forms.
                  </p>
                  {Array.from({ length: 4 }, (_, index) => {
                    const field = additionalFields[index] || { name: "", enabled: false };
                    return (
                      <div key={index} className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          aria-label={`Enable additional field ${index + 1}`}
                          checked={field.enabled}
                          onChange={(event) =>
                            updateAdditionalField(index, { enabled: event.target.checked })
                          }
                          className="h-4 w-4 accent-[#47698c]"
                        />
                        <input
                          aria-label={`Additional field ${index + 1} name`}
                          value={field.name}
                          onChange={(event) =>
                            updateAdditionalField(index, { name: event.target.value })
                          }
                          placeholder={`Field ${index + 1} name`}
                          className="h-10 flex-1 rounded border border-[#dce2ea] px-3 outline-none focus:border-[#47698c]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              {transactionDialog === "charges" && (
                <div className="space-y-3">
                  <p className="m-0 text-sm text-[#667085]">
                    Set up to four extra charges for transaction forms.
                  </p>
                  {Array.from({ length: 4 }, (_, index) => {
                    const charge = additionalCharges[index] || {
                      name: "",
                      enabled: false,
                      type: "Amount",
                    };
                    return (
                      <div
                        key={index}
                        className="grid grid-cols-[auto_1fr_120px] items-center gap-3"
                      >
                        <input
                          type="checkbox"
                          aria-label={`Enable additional charge ${index + 1}`}
                          checked={charge.enabled}
                          onChange={(event) =>
                            updateAdditionalCharge(index, { enabled: event.target.checked })
                          }
                          className="h-4 w-4 accent-[#47698c]"
                        />
                        <input
                          aria-label={`Additional charge ${index + 1} name`}
                          value={charge.name}
                          onChange={(event) =>
                            updateAdditionalCharge(index, { name: event.target.value })
                          }
                          placeholder={`Charge ${index + 1} name`}
                          className="h-10 min-w-0 rounded border border-[#dce2ea] px-3 outline-none focus:border-[#47698c]"
                        />
                        <CustomSelect
                          aria-label={`Additional charge ${index + 1} calculation`}
                          value={charge.type}
                          onChange={(event) =>
                            updateAdditionalCharge(index, { type: event.target.value })
                          }
                          className="h-10 rounded border border-[#dce2ea] bg-white px-2 text-sm"
                        >
                          <option>Amount</option>
                          <option>Percentage</option>
                        </CustomSelect>
                      </div>
                    );
                  })}
                </div>
              )}
              {transactionDialog === "transport" && (
                <div className="space-y-3">
                  <Toggle
                    checked={Boolean(settings.transportationDetails)}
                    onChange={(value) => setValue("transportationDetails", value)}
                    label="Enable transportation details"
                  />
                  <Toggle
                    checked={Boolean(settings.transportVehicleDetails)}
                    onChange={(value) => setValue("transportVehicleDetails", value)}
                    label="Show vehicle details"
                  />
                  <label className="block text-sm">
                    Default vehicle number
                    <input
                      value={String(settings.transportVehicleNumber || "")}
                      onChange={(event) => setValue("transportVehicleNumber", event.target.value)}
                      placeholder="e.g. GJ01AB1234"
                      className="mt-2 h-10 w-full rounded border border-[#dce2ea] px-3 outline-none focus:border-[#47698c]"
                    />
                  </label>
                </div>
              )}
            </div>
            <footer className="flex justify-end border-t border-[#e2e5ea] p-4">
              <button
                type="button"
                onClick={() => setTransactionDialog(null)}
                className="rounded bg-[#47698c] px-6 py-2 text-sm font-semibold text-white"
              >
                Done
              </button>
            </footer>
          </section>
        </div>
      )}
      {itemCustomFieldsOpen && (
        <div
          className="fixed inset-0 z-[30000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setItemCustomFieldsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="item-custom-fields-title"
            className="w-full max-w-[730px] overflow-hidden rounded-lg bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#e2e5ea] px-5 py-4">
              <h2 id="item-custom-fields-title" className="m-0 text-lg font-semibold">
                Add Custom Fields
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setItemCustomFieldsOpen(false)}
                className="text-[#667085]"
              >
                <X size={21} />
              </button>
            </header>
            <div className="grid grid-cols-1 gap-x-5 gap-y-5 p-5 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, index) => {
                const field = itemCustomFields[index] || {
                  name: "",
                  enabled: false,
                  showInPrint: false,
                };
                const examples = ["Colour", "Material", "Mfg. Date", "Exp. Date", "Size", "Brand"];
                return (
                  <div key={index} className="min-w-0">
                    <label className="mb-1 block pl-6 text-[12px] text-[#64748b]">
                      Custom Field {index + 1}
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Enable custom field ${index + 1}`}
                        checked={field.enabled}
                        onChange={(event) =>
                          updateItemCustomField(index, { enabled: event.target.checked })
                        }
                        className="h-4 w-4 shrink-0 accent-[#47698c]"
                      />
                      <input
                        aria-label={`Custom field ${index + 1} name`}
                        value={field.name}
                        onChange={(event) =>
                          updateItemCustomField(index, { name: event.target.value })
                        }
                        placeholder={`E.g: ${examples[index]}`}
                        className="h-10 min-w-0 flex-1 rounded border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#47698c]"
                      />
                    </div>
                    <label className="ml-6 mt-2 flex items-center gap-2 text-[12px] text-[#8892a2]">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={field.showInPrint}
                        aria-label={`Show custom field ${index + 1} in print`}
                        onClick={() =>
                          updateItemCustomField(index, { showInPrint: !field.showInPrint })
                        }
                        className={`relative h-[14px] w-[28px] rounded-full ${field.showInPrint ? "bg-[#47698c]" : "bg-[#e3e6ee]"}`}
                      >
                        <span
                          className={`absolute top-[-2px] h-[18px] w-[18px] rounded-full bg-white shadow ${field.showInPrint ? "left-[12px]" : "left-0"}`}
                        />
                      </button>
                      Show in print
                    </label>
                  </div>
                );
              })}
            </div>
            <footer className="flex justify-end gap-3 border-t border-[#e2e5ea] px-5 py-3">
              <button
                type="button"
                onClick={() => setItemCustomFieldsOpen(false)}
                className="rounded-full bg-[#f3f4f6] px-5 py-2 text-sm text-[#53647f]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setItemCustomFieldsOpen(false)}
                className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white"
              >
                Save
              </button>
            </footer>
          </section>
        </div>
      )}
      {taxEditor && (
        <div
          className="fixed inset-0 z-[30000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTaxEditor(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="tax-editor-title"
            className="w-full max-w-[350px] rounded-[4px] bg-white px-5 pb-4 pt-4 shadow-2xl"
          >
            <header className="mb-3 flex items-center justify-between">
              <h2 id="tax-editor-title" className="m-0 text-[16px] font-semibold text-[#293953]">
                {taxEditor.index === null ? "Add" : "Edit"} Tax{" "}
                {taxEditor.kind === "rate" ? "Rate" : "Group"}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTaxEditor(null)}
                className="grid h-7 w-7 place-items-center rounded-full bg-[#c5c5c5] text-white"
              >
                <X size={18} />
              </button>
            </header>
            <div className="space-y-3">
              {taxEditor.kind === "rate" ? (
                <>
                  <input
                    autoFocus
                    aria-label="Tax Name"
                    value={taxEditor.name}
                    onChange={(event) => setTaxEditor({ ...taxEditor, name: event.target.value })}
                    placeholder="Tax Name"
                    className="h-10 w-full rounded border border-[#c8c8c8] px-3 text-[14px] outline-none focus:border-[#47698c]"
                  />
                  <div className="grid grid-cols-[1fr_108px] gap-2">
                    <input
                      aria-label="Rate"
                      type="number"
                      min="0"
                      step="0.001"
                      value={taxEditor.rate}
                      onChange={(event) => setTaxEditor({ ...taxEditor, rate: event.target.value })}
                      placeholder="Rate"
                      className="h-10 w-full rounded border border-[#c8c8c8] px-3 text-[14px] outline-none focus:border-[#47698c]"
                    />
                    <CustomSelect
                      aria-label="Tax type"
                      value={taxEditor.type}
                      onChange={(event) =>
                        setTaxEditor({
                          ...taxEditor,
                          type: event.target.value as TaxEditor["type"],
                        })
                      }
                      className="h-10 rounded border border-[#c8c8c8] bg-white px-3 text-[14px] outline-none focus:border-[#47698c]"
                    >
                      <option>Other</option>
                      <option>SGST</option>
                      <option>CGST</option>
                      <option>IGST</option>
                    </CustomSelect>
                  </div>
                </>
              ) : (
                <>
                  <input
                    autoFocus
                    aria-label="Enter Group Name"
                    value={taxEditor.name}
                    onChange={(event) => setTaxEditor({ ...taxEditor, name: event.target.value })}
                    placeholder="Enter Group Name"
                    className="h-10 w-full rounded border border-[#c8c8c8] px-3 text-[14px] outline-none focus:border-[#47698c]"
                  />
                  <h3 className="m-0 text-[14px] font-semibold text-[#293953]">Select Taxes</h3>
                  <div className="max-h-[310px] overflow-y-auto pr-1">
                    {taxRates.map((rate, index) => {
                      const checked = taxEditor.selectedTaxNames.includes(rate.name);
                      return (
                        <label
                          key={`${rate.name}-${index}`}
                          className="flex min-h-[28px] cursor-pointer items-center gap-2 text-[13px] text-[#293953]"
                        >
                          <span className="min-w-0 flex-1 truncate">{rate.name}</span>
                          <span className="w-12 text-right">{rate.rate}%</span>
                          <input
                            type="checkbox"
                            aria-label={`Select ${rate.name}`}
                            checked={checked}
                            onChange={(event) =>
                              setTaxEditor((current) =>
                                current
                                  ? {
                                      ...current,
                                      selectedTaxNames: event.target.checked
                                        ? [...current.selectedTaxNames, rate.name]
                                        : current.selectedTaxNames.filter(
                                            (name) => name !== rate.name,
                                          ),
                                    }
                                  : current,
                              )
                            }
                            className="h-[18px] w-[18px] accent-[#47698c]"
                          />
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <footer className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaxEditor(null)}
                className="h-9 rounded bg-[#47698c] px-4 text-[13px] font-semibold text-white shadow"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={
                  !taxEditor.name.trim() ||
                  (taxEditor.kind === "group" && taxEditor.selectedTaxNames.length === 0)
                }
                onClick={saveTaxEditor}
                className="h-9 rounded bg-[#47698c] px-4 text-[13px] font-semibold text-white shadow disabled:opacity-50"
              >
                SAVE
              </button>
            </footer>
          </section>
        </div>
      )}
      {confirmCloseSettings && (
        <div
          className="fixed inset-0 z-[31000] grid place-items-center bg-black/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmCloseSettings(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-close-settings-title"
            className="w-full max-w-[430px] overflow-hidden rounded-xl border border-[#dce2ea] bg-white shadow-[0_20px_50px_rgba(15,23,42,.28)]"
          >
            <header className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div className="flex items-center gap-2">
                <h2
                  id="confirm-close-settings-title"
                  className="m-0 text-base font-semibold text-[#202b38]"
                >
                  Leave Settings?
                </h2>
                <span className="rounded bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309]">
                  Unsaved changes
                </span>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setConfirmCloseSettings(false)}
                className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9]"
              >
                <X size={16} />
              </button>
            </header>
            <p className="m-0 px-5 py-4 text-sm leading-6 text-[#64748b]">
              Do you want to return to the home screen?
            </p>
            <footer className="flex justify-end gap-2 border-t border-[#e2e8f0] px-5 py-3">
              <button
                type="button"
                onClick={() => setConfirmCloseSettings(false)}
                className="rounded-md border border-[#dce2ea] bg-white px-3.5 py-2 text-sm font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="rounded-md bg-[#47698c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Exit
              </button>
            </footer>
          </section>
        </div>
      )}
      {firmModal && (
        <div
          className="fixed inset-0 z-[30000] grid place-items-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !firmSaving) setFirmModal(false);
          }}
        >
          <form
            onSubmit={saveFirm}
            className="w-full max-w-[520px] rounded-lg bg-white p-5 shadow-2xl"
          >
            <header className="mb-5 flex items-center justify-between">
              <h2 className="m-0 text-lg font-semibold">
                {editingFirm ? "Edit Firm" : "Set Up Firm Details"}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setFirmModal(false)}>
                <X size={20} />
              </button>
            </header>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">
                Firm Name
                <input
                  required
                  name="name"
                  defaultValue={editingFirm?.name || ""}
                  className="mt-1 h-10 w-full rounded border px-3 outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="text-sm">
                GSTIN
                <input
                  name="gstin"
                  defaultValue={editingFirm?.gstin || ""}
                  className="mt-1 h-10 w-full rounded border px-3 outline-none focus:border-[#47698c]"
                />
              </label>
              <label className="text-sm">
                State Code
                <input
                  name="stateCode"
                  defaultValue={editingFirm?.stateCode || ""}
                  className="mt-1 h-10 w-full rounded border px-3 outline-none focus:border-[#47698c]"
                />
              </label>
            </div>
            <footer className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFirmModal(false)}
                className="rounded-full bg-slate-100 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={firmSaving}
                className="rounded-full bg-[#47698c] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {firmSaving ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
