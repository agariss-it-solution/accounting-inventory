"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useState } from "react";
import { MoreVertical, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import AddItemModal from "@/features/transactions/AddItemModal";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useBusinessName } from "@/context/BusinessContext";
import { verifyTransactionPasscode } from "@/lib/transactionPasscode";

type Item = { id: string; title: string; payload: Record<string, unknown>; status: string };
type PendingDelete = Item & { resource: string };
type Transaction = {
  id: string;
  recordId: string;
  resource: string;
  type: string;
  invoiceNo: string;
  name: string;
  date: string;
  quantity: number;
  price: number;
  status: string;
};
type Activity = {
  item: Item;
  stockQuantity: number;
  stockValue: number;
  transactions: Transaction[];
};
type TransactionRecord = { id: string; resource: string; payload: Record<string, unknown> };
type Tab = "products" | "services" | "categories" | "units";
type UnitConversion = { unitId: string; unitName: string; shortName: string; factor: number };
const UNCATEGORIZED_CATEGORY_ID = "__items_without_category__";
const money = (value: unknown) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const moneyText = (value: unknown) => (
  <span className={Number(value || 0) < 0 ? "text-red-600" : ""}>{money(value)}</span>
);
const dateText = (value: string) => new Date(value).toLocaleDateString("en-IN");

export default function ItemsWorkspace() {
  const { show: toast, confirm: confirmToast } = useToast();
  const { settings } = useBusinessName();
  const [businessId, setBusinessId] = useState("");
  const [firmId, setFirmId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [stockQuantities, setStockQuantities] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState(UNCATEGORIZED_CATEGORY_ID);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [query, setQuery] = useState("");
  const [transactionQuery, setTransactionQuery] = useState("");
  const [showAddItem, setShowAddItem] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [direction, setDirection] = useState<"add" | "reduce">("add");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [details, setDetails] = useState("");
  const [adjustmentDate, setAdjustmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [itemMenuOpen, setItemMenuOpen] = useState(false);
  const [pendingItemDelete, setPendingItemDelete] = useState<PendingDelete | null>(null);
  const [transactionMenuId, setTransactionMenuId] = useState("");
  const [referenceMenuId, setReferenceMenuId] = useState("");
  const [referenceMenuPosition, setReferenceMenuPosition] = useState({ top: 0, left: 0 });
  const [transactionMenuPosition, setTransactionMenuPosition] = useState({ top: 0, left: 0 });
  const [editingTransaction, setEditingTransaction] = useState<TransactionRecord | null>(null);
  const [returnDraft, setReturnDraft] = useState<{ payload: Record<string, unknown> } | null>(null);
  const [previewTransaction, setPreviewTransaction] = useState<TransactionRecord | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("products");
  const [tabPreferenceLoaded, setTabPreferenceLoaded] = useState(false);
  const [categories, setCategories] = useState<Item[]>([]);
  const [units, setUnits] = useState<Item[]>([]);
  const [newReferenceName, setNewReferenceName] = useState("");
  const [newReferenceShortName, setNewReferenceShortName] = useState("");
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [editingReference, setEditingReference] = useState<Item | null>(null);
  const [showConversionModal, setShowConversionModal] = useState(false);
  const [conversionUnitId, setConversionUnitId] = useState("");
  const [conversionFactor, setConversionFactor] = useState("1");
  const [unitQuery, setUnitQuery] = useState("");
  const [categoryItemQuery, setCategoryItemQuery] = useState("");
  const [showMoveItems, setShowMoveItems] = useState(false);
  const [moveTargetCategoryId, setMoveTargetCategoryId] = useState("");
  const [moveItemIds, setMoveItemIds] = useState<string[]>([]);
  const visibleItemTabs = [
    "products",
    "services",
    ...(settings.itemCategory === false ? [] : ["categories"]),
    ...(settings.itemsUnit === false ? [] : ["units"]),
  ] as Tab[];

  useEffect(() => {
    const savedTab = window.localStorage.getItem("vyaparflow-items-active-tab");
    if (
      savedTab === "products" ||
      savedTab === "services" ||
      savedTab === "categories" ||
      savedTab === "units"
    ) {
      setActiveTab(savedTab);
    }
    setTabPreferenceLoaded(true);
  }, []);

  useEffect(() => {
    if (!tabPreferenceLoaded) return;
    window.localStorage.setItem("vyaparflow-items-active-tab", activeTab);
  }, [activeTab, tabPreferenceLoaded]);

  useEffect(() => {
    if (
      (activeTab === "categories" && settings.itemCategory === false) ||
      (activeTab === "units" && settings.itemsUnit === false)
    )
      setActiveTab("products");
  }, [activeTab, settings.itemCategory, settings.itemsUnit]);

  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if ((event.target as Element).closest("[data-item-dropdown], [data-reference-dropdown]"))
        return;
      setItemMenuOpen(false);
      setTransactionMenuId("");
      setReferenceMenuId("");
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);

  async function loadItems(id = businessId, firm = firmId, preferredTitle = "") {
    if (!id) return;
    const search = new URLSearchParams({ businessId: id, ...(firm ? { firmId: firm } : {}) });
    const response = await fetch(`/api/v1/items?${search}`);
    const result = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(
        response.status >= 500
          ? "Database/server is unavailable while loading items. Start PostgreSQL or Docker Desktop, then retry."
          : result?.error || "Could not load items.",
      );
    const saved = (result.data || []).filter((item: Item) => item.status === "ACTIVE");
    setItems(saved);
    setSelectedId((current) => {
      const preferred = preferredTitle.trim().toLowerCase();
      if (preferred) {
        const matching = saved.find((item: Item) => item.title.trim().toLowerCase() === preferred);
        if (matching) return matching.id;
      }
      return saved.some((item: Item) => item.id === current) ? current : saved[0]?.id || "";
    });
    const stockResponse = await fetch(`/api/v1/items/stocks?${search}`);
    const stockResult = await stockResponse.json();
    if (stockResponse.ok) setStockQuantities(stockResult.data || {});
  }

  async function loadActivity(itemId = selectedId) {
    if (!businessId || !itemId) return setActivity(null);
    const response = await fetch(
      `/api/v1/items/${itemId}/activity?businessId=${encodeURIComponent(businessId)}`,
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load item activity.");
    if (itemId !== selectedId || (activeTab !== "products" && activeTab !== "services")) return;
    setActivity(result.data);
    setStockQuantities((current) => ({
      ...current,
      [itemId]: Number(result.data.stockQuantity) || 0,
    }));
  }

  async function loadReferences(id = businessId, firm = firmId) {
    if (!id) return;
    const query = new URLSearchParams({ businessId: id, ...(firm ? { firmId: firm } : {}) });
    const [categoryResponse, unitResponse] = await Promise.all([
      fetch(`/api/v1/item-categories?${query}`),
      fetch(`/api/v1/units?${query}`),
    ]);
    const [categoryResult, unitResult] = await Promise.all([
      categoryResponse.json(),
      unitResponse.json(),
    ]);
    if (categoryResponse.ok)
      setCategories((categoryResult.data || []).filter((row: Item) => row.status === "ACTIVE"));
    if (unitResponse.ok)
      setUnits((unitResult.data || []).filter((row: Item) => row.status === "ACTIVE"));
  }

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok)
          throw new Error(
            response.status >= 500
              ? "Database/server is unavailable while loading your business. Start PostgreSQL or Docker Desktop, then retry."
              : result?.error || "Could not load your business.",
          );
        return result;
      })
      .then((result) => {
        const business = result.data?.[0];
        if (!business) throw new Error("No business is linked to this account.");
        setBusinessId(business.id);
        setFirmId(business.firms?.[0]?.id || "");
        void loadReferences(business.id, business.firms?.[0]?.id || "");
        return loadItems(business.id, business.firms?.[0]?.id || "");
      })
      .catch((cause) => {
        console.error("Failed to initialize the Items page:", cause);
        setError(cause instanceof Error ? cause.message : "Could not load the Items page.");
      });
  }, []);
  useEffect(() => {
    if (activeTab !== "products" && activeTab !== "services") {
      setActivity(null);
      setError("");
      return;
    }
    let cancelled = false;
    void loadActivity().catch((cause) => {
      if (!cancelled) setError(cause.message);
    });
    return () => {
      cancelled = true;
    };
  }, [businessId, selectedId, activeTab]);

  const filteredItems = items.filter((item) => {
    const itemType = String(item.payload.itemType || "product");
    return (
      item.title.toLowerCase().includes(query.toLowerCase()) &&
      (activeTab === "products"
        ? itemType !== "service"
        : activeTab === "services"
          ? itemType === "service"
          : true)
    );
  });
  // Keep the normal workspace visible for an empty Services tab. This preserves the
  // Products / Services / Categories / Units navigation instead of trapping users
  // on an add-service empty state.
  const showServiceEmpty = false;
  const transactions = (activity?.transactions || []).filter((row) =>
    `${row.type} ${row.invoiceNo} ${row.name} ${row.status}`
      .toLowerCase()
      .includes(transactionQuery.toLowerCase()),
  );
  const selected = activity?.item || items.find((item) => item.id === selectedId);
  const selectedIsService = String(selected?.payload.itemType || "product") === "service";
  const activeTransaction = transactions.find((row) => row.id === transactionMenuId);
  const pendingDeleteLabel =
    pendingItemDelete?.resource === "units"
      ? "Unit"
      : pendingItemDelete?.resource === "item-categories"
        ? "Category"
        : pendingItemDelete && pendingItemDelete.resource !== "items"
          ? "Transaction"
          : "Item";
  const isItemTab = activeTab === "products" || activeTab === "services";
  const referenceRows = (activeTab === "categories" ? categories : units).filter((row) =>
    row.title.toLowerCase().includes(query.toLowerCase()),
  );
  const categoryRows: Item[] = [
    {
      id: UNCATEGORIZED_CATEGORY_ID,
      title: "Items not in any Category",
      payload: {},
      status: "ACTIVE",
    },
    ...categories,
  ].filter((row) => row.title.toLowerCase().includes(query.toLowerCase()));
  const selectedCategory = categoryRows.find((row) => row.id === selectedCategoryId) ||
    categories.find((row) => row.id === selectedCategoryId) || {
      id: UNCATEGORIZED_CATEGORY_ID,
      title: "Items not in any Category",
      payload: {},
      status: "ACTIVE",
    };
  const activeCategoryNames = new Set(categories.map((row) => row.title.trim().toLowerCase()));
  const allCategoryItems = items.filter((item) => {
    const itemCategory = String(item.payload.category || "")
      .trim()
      .toLowerCase();
    const unassigned = !itemCategory || !activeCategoryNames.has(itemCategory);
    return selectedCategoryId === UNCATEGORIZED_CATEGORY_ID
      ? unassigned
      : itemCategory === selectedCategory.title.trim().toLowerCase();
  });
  const categoryItems = allCategoryItems.filter((item) =>
    item.title.toLowerCase().includes(categoryItemQuery.toLowerCase()),
  );
  const categoryInventoryItems = allCategoryItems.filter(
    (item) => String(item.payload.itemType || "product").toLowerCase() !== "service",
  );
  const categoryHasOnlyServices =
    allCategoryItems.length > 0 && categoryInventoryItems.length === 0;
  const categoryInventoryCount = (category: Item) => {
    const records = items.filter((item) => {
      const itemCategory = String(item.payload.category || "")
        .trim()
        .toLowerCase();
      const unassigned = !itemCategory || !activeCategoryNames.has(itemCategory);
      return category.id === UNCATEGORIZED_CATEGORY_ID
        ? unassigned
        : itemCategory === category.title.trim().toLowerCase();
    });
    return records.length;
  };
  const selectedUnit = units.find((row) => row.id === selectedUnitId) || units[0];
  const unitConversions = (
    Array.isArray(selectedUnit?.payload.conversions) ? selectedUnit.payload.conversions : []
  ) as UnitConversion[];
  const filteredConversions = unitConversions.filter((row) =>
    `${row.unitName} ${row.shortName}`.toLowerCase().includes(unitQuery.toLowerCase()),
  );
  const listRows = activeTab === "categories" ? categoryRows : referenceRows;
  const transactionMenuActions =
    activeTransaction?.resource === "stock-adjustments"
      ? ["View Details", "Delete", "View History"]
      : activeTransaction?.resource === "sale-returns" ||
          activeTransaction?.resource === "purchase-returns"
        ? ["View/Edit", "Delete", "Open PDF", "Preview", "Print", "View History"]
        : [
            "View/Edit",
            "Delete",
            "Duplicate",
            "Open PDF",
            "Preview",
            "Print",
            "Convert To Return",
            "View History",
          ];

  async function saveAdjustment(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !businessId || !(Number(quantity) > 0))
      return setError("Enter a quantity greater than zero.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/stock-adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          firmId: firmId || null,
          title: `${selected.title} stock adjustment`,
          payload: {
            itemId: selected.id,
            itemName: selected.title,
            direction,
            quantity: Number(quantity),
            price: Number(price) || Number(selected.payload.purchasePrice) || 0,
            details: details.trim(),
            date: adjustmentDate,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save stock adjustment.");
      setShowAdjustment(false);
      setQuantity("");
      setPrice("");
      setDetails("");
      await loadActivity(selected.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save stock adjustment.");
    } finally {
      setBusy(false);
    }
  }

  async function archiveRecord(resource: string, recordId: string) {
    if (!businessId) return;
    if (resource === "items") {
      const item = items.find((row) => row.id === recordId);
      if (item) setPendingItemDelete({ ...item, resource });
      return;
    }
    if (resource === "units" || resource === "item-categories") {
      const collection = resource === "units" ? units : categories;
      const record = collection.find((row) => row.id === recordId);
      if (record && resource === "item-categories") {
        const categoryName = record.title.trim().toLowerCase();
        const assignedItems = items.filter(
          (item) =>
            String(item.payload.category || "")
              .trim()
              .toLowerCase() === categoryName,
        );
        if (assignedItems.length) {
          toast(
            "This category cannot be deleted because it has items under it. Please move them to another category and try again.",
            "error",
          );
          return;
        }
      }
      if (record) setPendingItemDelete({ ...record, resource });
      return;
    }
    const transaction = activity?.transactions.find(
      (row) => row.recordId === recordId && row.resource === resource,
    );
    if (transaction) {
      setPendingItemDelete({
        id: transaction.recordId,
        title: transaction.invoiceNo || transaction.type,
        status: "ACTIVE",
        resource,
        payload: {
          transactionType: transaction.type,
          party: transaction.name,
          date: transaction.date,
          quantity: transaction.quantity,
          price: transaction.price,
          paymentStatus: transaction.status,
        },
      });
      return;
    }
    confirmToast(
      "Delete this record?",
      "Delete",
      () => void archiveRecordConfirmed(resource, recordId),
    );
  }
  async function archiveRecordConfirmed(resource: string, recordId: string) {
    if (!businessId) return;
    if (
      [
        "sale-invoices",
        "purchase-bills",
        "sale-returns",
        "purchase-returns",
        "sale-orders",
        "purchase-orders",
        "delivery-challans",
        "estimates",
        "proforma-invoices",
        "expenses",
      ].includes(resource) &&
      !(await verifyTransactionPasscode(settings))
    )
      return;
    setError("");
    try {
      const response = await fetch(
        `/api/v1/${resource}/${recordId}?businessId=${encodeURIComponent(businessId)}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete record.");
      setItemMenuOpen(false);
      setTransactionMenuId("");
      await loadItems();
      if (resource === "items") setActivity(null);
      else await loadActivity();
      toast(resource === "items" ? "Item deleted." : "Record deleted.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not delete record.";
      if (resource === "items" || resource === "item-categories") toast(message, "error");
      else setError(message);
    }
  }

  async function confirmItemDelete() {
    if (!pendingItemDelete) return;
    const { id, resource } = pendingItemDelete;
    setPendingItemDelete(null);
    await archiveRecordConfirmed(resource, id);
  }

  async function transactionAction(
    row: Transaction,
    action: "duplicate" | "convert-return" | "history",
  ) {
    if (!businessId) return;
    setError("");
    try {
      const response = await fetch(`/api/v1/transactions/${row.recordId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, resource: row.resource, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete transaction action.");
      setTransactionMenuId("");
      if (action === "history")
        toast(
          result.data
            .map(
              (event: { event: string; at: string }) =>
                `${event.event}: ${new Date(event.at).toLocaleString("en-IN")}`,
            )
            .join(" · "),
        );
      else if (action === "convert-return" && row.resource === "purchase-bills") {
        setReturnDraft({ payload: result.data.payload });
      } else await loadActivity();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not complete transaction action.");
    }
  }

  async function loadTransactionRecord(row: Transaction) {
    if (!businessId) return null;
    const response = await fetch(`/api/v1/transactions/${row.recordId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId, resource: row.resource, action: "details" }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load transaction.");
    return result.data as TransactionRecord;
  }

  async function openTransaction(row: Transaction, mode: "edit" | "preview") {
    try {
      const record = await loadTransactionRecord(row);
      if (!record) return;
      setTransactionMenuId("");
      if (mode === "edit" && record.resource !== "stock-adjustments") setEditingTransaction(record);
      else setPreviewTransaction(record);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load transaction.");
    }
  }

  async function openPrintView(row: Transaction) {
    try {
      const record = await loadTransactionRecord(row);
      if (!record) return;
      const payload = record.payload;
      const escapeHtml = (value: unknown) =>
        String(value ?? "").replace(
          /[&<>"']/g,
          (character) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] ||
            character,
        );
      const lines = Array.isArray(payload.items)
        ? (payload.items as { name?: unknown; qty?: unknown; price?: unknown }[])
        : [];
      const invoiceWindow = window.open("", "_blank");
      if (!invoiceWindow)
        throw new Error("Your browser blocked the invoice window. Allow pop-ups and try again.");
      invoiceWindow.opener = null;
      const rows = lines
        .map(
          (line) =>
            `<tr><td>${escapeHtml(line.name)}</td><td style="text-align:right">${Number(line.qty || 0)}</td><td style="text-align:right">${money(line.price)}</td><td style="text-align:right">${money(Number(line.qty || 0) * Number(line.price || 0))}</td></tr>`,
        )
        .join("");
      invoiceWindow.document.write(
        `<!doctype html><html><head><title>${escapeHtml(payload.invoiceNo || record.id)}</title><style>body{font-family:Arial,sans-serif;color:#17233b;margin:48px}h1{margin:0}table{width:100%;border-collapse:collapse;margin-top:28px}th,td{padding:11px;border-bottom:1px solid #d8dee8;text-align:left}.total{text-align:right;font-size:18px;font-weight:700;margin-top:24px}@media print{body{margin:24px}}</style></head><body><h1>${record.resource.includes("sale") ? "Sale Invoice" : "Purchase Bill"}</h1><p><b>Invoice:</b> ${escapeHtml(payload.invoiceNo || "—")}<br><b>Date:</b> ${escapeHtml(payload.date || "—")}<br><b>Party:</b> ${escapeHtml(payload.party || "—")}</p><table><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table><p class="total">Total: ${money(payload.total)}</p><script>window.onload=()=>window.print()<\/script></body></html>`,
      );
      invoiceWindow.document.close();
      setTransactionMenuId("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the invoice.");
    }
  }

  async function saveReference(event: React.FormEvent) {
    event.preventDefault();
    const resource = activeTab === "categories" ? "item-categories" : "units";
    if (!businessId || !newReferenceName.trim()) return;
    setBusy(true);
    setError("");
    try {
      const referenceBeingEdited = editingReference;
      const isEditingReference = Boolean(referenceBeingEdited);
      const response = await fetch(
        referenceBeingEdited
          ? `/api/v1/${resource}/${referenceBeingEdited.id}`
          : `/api/v1/${resource}`,
        {
          method: isEditingReference ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId,
            ...(!isEditingReference ? { firmId: firmId || null } : {}),
            title: newReferenceName.trim(),
            payload:
              resource === "units"
                ? {
                    ...(referenceBeingEdited?.payload || {}),
                    shortName: newReferenceShortName.trim() || newReferenceName.trim(),
                  }
                : {},
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save record.");
      if (
        resource === "item-categories" &&
        referenceBeingEdited &&
        referenceBeingEdited.title !== newReferenceName.trim()
      ) {
        const assignedItems = items.filter(
          (item) =>
            String(item.payload.category || "")
              .trim()
              .toLowerCase() === referenceBeingEdited.title.trim().toLowerCase(),
        );
        await Promise.all(
          assignedItems.map((item) =>
            fetch(`/api/v1/items/${item.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                businessId,
                title: item.title,
                payload: { ...item.payload, category: newReferenceName.trim() },
              }),
            }).then(async (itemResponse) => {
              const itemResult = await itemResponse.json();
              if (!itemResponse.ok)
                throw new Error(itemResult.error || `Could not update ${item.title}.`);
            }),
          ),
        );
        await loadItems();
      }
      setNewReferenceName("");
      setNewReferenceShortName("");
      setEditingReference(null);
      setShowReferenceModal(false);
      await loadReferences();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save record.");
    } finally {
      setBusy(false);
    }
  }

  async function saveUnitConversion(event: React.FormEvent) {
    event.preventDefault();
    if (!businessId || !selectedUnit) return;
    const target = units.find((row) => row.id === conversionUnitId);
    const factor = Number(conversionFactor);
    if (!target || target.id === selectedUnit.id || !(factor > 0)) {
      setError("Choose another unit and enter a conversion amount greater than zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const conversions = [
        ...unitConversions.filter((row) => row.unitId !== target.id),
        {
          unitId: target.id,
          unitName: target.title,
          shortName: String(target.payload.shortName || target.title),
          factor,
        },
      ];
      const response = await fetch(`/api/v1/units/${selectedUnit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          payload: { ...selectedUnit.payload, conversions },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save unit conversion.");
      await loadReferences();
      setShowConversionModal(false);
      setConversionUnitId("");
      setConversionFactor("1");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save unit conversion.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCategoryMove(event: React.FormEvent) {
    event.preventDefault();
    const target = categories.find((row) => row.id === moveTargetCategoryId);
    const selectedItems = items.filter((item) => moveItemIds.includes(item.id));
    if (!businessId || !target || !selectedItems.length) {
      setError("Choose a category and at least one item to move.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await Promise.all(
        selectedItems.map((item) =>
          fetch(`/api/v1/items/${item.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              businessId,
              title: item.title,
              payload: { ...item.payload, category: target.title },
            }),
          }).then(async (response) => {
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || `Could not move ${item.title}.`);
          }),
        ),
      );
      await loadItems();
      setShowMoveItems(false);
      setMoveItemIds([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not move items.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-y-auto bg-[#f3f5f8] p-4 text-[#202b38] sm:p-5 lg:overflow-hidden">
      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            onClick={() => window.location.reload()}
            className="shrink-0 rounded border border-red-200 bg-white px-3 py-1 font-semibold hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}
      {pendingItemDelete && (
        <div
          className="fixed inset-0 z-[16000] grid place-items-center bg-slate-950/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPendingItemDelete(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-item-title"
            className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close delete confirmation"
              onClick={() => setPendingItemDelete(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-500 hover:bg-slate-100"
            >
              <X size={20} />
            </button>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-rose-100 text-rose-600">
              <Trash2 size={30} strokeWidth={2.5} />
            </div>
            <h2
              id="delete-item-title"
              className="mt-3 text-center text-2xl font-bold text-slate-900"
            >
              Delete {pendingDeleteLabel}?
            </h2>
            <p className="mt-1 text-center text-sm text-slate-600">
              Are you sure you want to delete this {pendingDeleteLabel.toLowerCase()}?
            </p>
            <div className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-center text-sm font-semibold text-rose-600">
              This action cannot be undone.
            </div>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="m-0 font-semibold text-slate-900">{pendingItemDelete.title}</p>
              {pendingItemDelete.resource === "items" ? (
                <>
                  <p className="mb-0 mt-2 text-sm text-slate-600">
                    Purchase Price:{" "}
                    <span className="font-semibold">
                      <span
                        className={
                          Number(pendingItemDelete.payload.purchasePrice || 0) < 0
                            ? "text-red-600"
                            : "text-emerald-600"
                        }
                      >
                        {money(pendingItemDelete.payload.purchasePrice)}
                      </span>
                    </span>{" "}
                    (excl)
                  </p>
                  <p className="mb-0 mt-1 text-sm text-slate-600">
                    Sale Price:{" "}
                    <span className="font-semibold">
                      <span
                        className={
                          Number(pendingItemDelete.payload.salePrice || 0) < 0
                            ? "text-red-600"
                            : "text-emerald-600"
                        }
                      >
                        {money(pendingItemDelete.payload.salePrice)}
                      </span>
                    </span>{" "}
                    (excl)
                  </p>
                </>
              ) : pendingItemDelete.resource === "units" && pendingItemDelete.payload.shortName ? (
                <p className="mb-0 mt-2 text-sm text-slate-600">
                  Short Name:{" "}
                  <span className="font-semibold text-slate-700">
                    {String(pendingItemDelete.payload.shortName)}
                  </span>
                </p>
              ) : pendingItemDelete.resource !== "item-categories" ? (
                <div className="mt-2 space-y-1 text-sm text-slate-600">
                  <p>
                    Type:{" "}
                    <span className="font-semibold text-slate-700">
                      {String(pendingItemDelete.payload.transactionType || "")}
                    </span>
                  </p>
                  <p>
                    Party:{" "}
                    <span className="font-semibold text-slate-700">
                      {String(pendingItemDelete.payload.party || "")}
                    </span>
                  </p>
                  <p>
                    Date:{" "}
                    <span className="font-semibold text-slate-700">
                      {String(pendingItemDelete.payload.date || "")}
                    </span>
                  </p>
                </div>
              ) : null}
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingItemDelete(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmItemDelete()}
                className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 font-semibold text-white shadow hover:bg-rose-700"
              >
                <Trash2 size={17} /> Delete {pendingDeleteLabel}
              </button>
            </div>
          </section>
        </div>
      )}
      <div
        className={`grid min-h-[560px] shrink-0 grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:overflow-hidden ${showServiceEmpty ? "" : "lg:grid-cols-[minmax(280px,28%)_1fr]"}`}
      >
        {showServiceEmpty ? (
          <section className="grid min-h-[calc(100vh-180px)] place-items-center rounded bg-white shadow lg:h-full lg:min-h-0">
            <div className="px-6 text-center">
              <svg
                viewBox="0 0 220 150"
                role="img"
                aria-label="Service tools illustration"
                className="mx-auto mb-5 h-36 w-52"
              >
                <path
                  d="M18 76c4-35 37-56 82-59 50-4 101 11 104 45 3 38-8 68-30 74-36 10-123 6-145-7C14 119 14 99 18 76Z"
                  fill="#eaf4ff"
                />
                <path d="M91 30h31l-3 22H94z" fill="#49b7dc" />
                <path d="M96 24h21l7 8H89z" fill="#74c9e4" />
                <path d="M95 40h23m-20 5h18" stroke="#1686c9" strokeWidth="2" />
                <path d="M47 72h28v22H47z" fill="#7db8ff" />
                <path d="M52 67h18v8H52z" fill="#3d8ff0" />
                <path d="M54 80h14m-14 5h10" stroke="#fff" strokeWidth="2" />
                <path d="M143 73h29v22h-29z" fill="#aab5c3" />
                <path d="M149 67h17v8h-17z" fill="#66778b" />
                <circle cx="150" cy="98" r="4" fill="#536477" />
                <circle cx="165" cy="98" r="4" fill="#536477" />
                <path d="M97 81h25v31H97z" fill="#fff" stroke="#52647b" strokeWidth="2" />
                <path d="M102 89h15m-15 5h15m-15 5h11" stroke="#7b8da3" strokeWidth="2" />
                <path d="M124 83v19" stroke="#f5a623" strokeWidth="4" />
                <path d="M124 83l4-5 3 2-3 5" fill="#f5a623" />
                <path d="M127 118h27v14h-27z" fill="#68aaff" />
                <circle cx="140" cy="111" r="6" fill="#ffbd75" />
                <path d="M135 123h11" stroke="#fff" strokeWidth="2" />
              </svg>
              <p className="text-sm text-slate-500">
                Add services you provide to your customers and create Sale invoices for them faster.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowAddItem(true);
                }}
                className="mt-6 rounded-md border border-[#47698c] bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
              >
                Add Your First Service
              </button>
            </div>
          </section>
        ) : (
          <>
            <aside className="flex h-[360px] flex-col overflow-hidden rounded-lg border border-[#dce2ea] bg-white lg:h-full lg:min-h-0">
              <div
                className="sticky top-0 z-20 grid shrink-0 border-b border-slate-100 bg-white text-sm font-bold tracking-wide text-slate-500"
                style={{ gridTemplateColumns: `repeat(${visibleItemTabs.length}, minmax(0, 1fr))` }}
              >
                {visibleItemTabs.map((tab) => (
                  <button
                    key={tab}
                    onClick={() => {
                      setActiveTab(tab);
                      setError("");
                      if (tab === "products" || tab === "services") setActivity(null);
                      if (tab === "products")
                        setSelectedId(
                          items.find(
                            (item) => String(item.payload.itemType || "product") !== "service",
                          )?.id || "",
                        );
                      if (tab === "services")
                        setSelectedId(
                          items.find(
                            (item) => String(item.payload.itemType || "product") === "service",
                          )?.id || "",
                        );
                      if (tab === "units") setSelectedUnitId(units[0]?.id || "");
                      if (tab === "categories") setSelectedCategoryId(UNCATEGORIZED_CATEGORY_ID);
                    }}
                    className={`border-b-2 px-2 py-4 uppercase transition-colors ${activeTab === tab ? "border-[#47698c] text-[#47698c]" : "border-transparent hover:text-slate-800"}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 border-b border-slate-100 p-3">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-slate-500 focus-within:border-[#47698c] focus-within:bg-white">
                  <Search size={16} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Search ${activeTab}`}
                    className="min-w-0 w-full border-0 bg-transparent text-sm outline-none"
                  />
                </label>
                <button
                  onClick={() => {
                    if (isItemTab) setShowAddItem(true);
                    else {
                      setEditingReference(null);
                      setNewReferenceName("");
                      setNewReferenceShortName("");
                      setShowReferenceModal(true);
                    }
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-[#47698c] bg-[#47698c] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3c5b7b]"
                >
                  <Plus size={18} /> Add{" "}
                  {isItemTab
                    ? activeTab === "services"
                      ? "Service"
                      : "Item"
                    : activeTab === "categories"
                      ? "Category"
                      : "Unit"}
                </button>
              </div>
              <div
                className={`grid border-y border-slate-200 bg-slate-50 px-3 py-3 text-xs font-bold text-slate-500 ${isItemTab ? "grid-cols-[1fr_auto_auto]" : "grid-cols-[1fr_auto_auto]"}`}
              >
                <span>{isItemTab ? "ITEM" : activeTab === "units" ? "FULL NAME" : "CATEGORY"}</span>
                {isItemTab ? (
                  <span>{activeTab === "services" ? "COUNT" : "QUANTITY"}</span>
                ) : activeTab === "units" ? (
                  <span>SHORT NAME</span>
                ) : activeTab === "categories" ? (
                  <span>ITEM</span>
                ) : null}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {isItemTab ? (
                  <>
                    {filteredItems.map((item) => (
                      <div
                        key={item.id}
                        className={`relative grid grid-cols-[1fr_auto_auto] items-center border-b border-l-2 px-3 py-3 text-left text-sm ${item.id === selectedId ? "border-l-[#6285a8] bg-[#f3f5f8]" : "border-l-transparent hover:bg-slate-50"}`}
                      >
                        <button
                          data-item-dropdown
                          onClick={() => {
                            setSelectedId(item.id);
                            setItemMenuOpen(false);
                          }}
                          className="min-w-0 text-left"
                        >
                          <span className="block truncate font-medium">{item.title}</span>
                        </button>
                        {activeTab === "services" ? (
                          <span className="px-3 text-right font-medium text-emerald-600">1</span>
                        ) : (
                          <span
                            className={`pr-3 font-medium ${(stockQuantities[item.id] ?? Number(item.payload.openingQuantity || 0)) < 0 ? "text-red-600" : "text-emerald-600"}`}
                          >
                            {stockQuantities[item.id] ?? Number(item.payload.openingQuantity || 0)}
                          </span>
                        )}
                        <button
                          data-item-dropdown
                          aria-label={`Actions for ${item.title}`}
                          onClick={() => {
                            setSelectedId(item.id);
                            setItemMenuOpen(item.id !== selectedId || !itemMenuOpen);
                          }}
                          className="rounded p-1 text-slate-600 hover:bg-white"
                        >
                          <MoreVertical size={18} />
                        </button>
                        {itemMenuOpen && item.id === selectedId && (
                          <div
                            data-item-dropdown
                            className="absolute right-4 top-10 z-30 w-52 rounded-xl bg-white py-2 shadow-xl"
                          >
                            <button
                              onClick={() => {
                                setEditingItem(item);
                                setShowAddItem(true);
                                setItemMenuOpen(false);
                              }}
                              className="block w-full px-5 py-2 text-left hover:bg-slate-50"
                            >
                              View/Edit
                            </button>
                            <button
                              onClick={() => void archiveRecord("items", item.id)}
                              className="block w-full px-5 py-2 text-left text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {!filteredItems.length && (
                      <p className="p-5 text-center text-sm text-slate-400">
                        No saved {activeTab} yet.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    {listRows.map((row) => (
                      <div
                        key={row.id}
                        className={`relative grid grid-cols-[1fr_auto_auto] items-center border-b border-l-2 px-4 py-3 text-sm ${(activeTab === "units" && selectedUnit?.id === row.id) || (activeTab === "categories" && selectedCategoryId === row.id) ? "border-l-[#6285a8] bg-[#f3f5f8]" : "border-l-transparent hover:bg-slate-50"}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (activeTab === "units") setSelectedUnitId(row.id);
                            if (activeTab === "categories") setSelectedCategoryId(row.id);
                          }}
                          className="truncate text-left"
                        >
                          {row.title}
                        </button>
                        {activeTab === "units" && (
                          <span className="px-3">{String(row.payload.shortName || row.title)}</span>
                        )}
                        {activeTab === "categories" && (
                          <span className="px-3">{categoryInventoryCount(row)}</span>
                        )}
                        {activeTab === "units" || activeTab === "categories" ? (
                          <button
                            type="button"
                            data-reference-dropdown
                            aria-label={`Actions for ${row.title}`}
                            onClick={(event) => {
                              if (referenceMenuId === row.id) return setReferenceMenuId("");
                              const rect = event.currentTarget.getBoundingClientRect();
                              setReferenceMenuPosition({
                                top: rect.top,
                                left: Math.max(
                                  8,
                                  Math.min(window.innerWidth - 184, rect.right + 8),
                                ),
                              });
                              setReferenceMenuId(row.id);
                            }}
                            className="rounded p-1 text-slate-600 hover:bg-white"
                          >
                            <MoreVertical size={18} />
                          </button>
                        ) : (
                          <button
                            onClick={() => void archiveRecord("item-categories", row.id)}
                            className="text-red-600"
                          >
                            Delete
                          </button>
                        )}
                        {(activeTab === "units" || activeTab === "categories") &&
                          referenceMenuId === row.id && (
                            <div
                              data-reference-dropdown
                              className="fixed z-[14000] w-44 rounded-lg bg-white py-1 shadow-xl ring-1 ring-black/5"
                              style={{
                                top: referenceMenuPosition.top,
                                left: referenceMenuPosition.left,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setReferenceMenuId("");
                                  if (row.id === UNCATEGORIZED_CATEGORY_ID) {
                                    setMoveTargetCategoryId(categories[0]?.id || "");
                                    setMoveItemIds(
                                      items
                                        .filter((item) => {
                                          const itemCategory = String(item.payload.category || "")
                                            .trim()
                                            .toLowerCase();
                                          return (
                                            !itemCategory || !activeCategoryNames.has(itemCategory)
                                          );
                                        })
                                        .map((item) => item.id),
                                    );
                                    setShowMoveItems(true);
                                  } else {
                                    setEditingReference(row);
                                    setNewReferenceName(row.title);
                                    setNewReferenceShortName(
                                      String(row.payload.shortName || row.title),
                                    );
                                    setShowReferenceModal(true);
                                  }
                                }}
                                className="block w-full px-4 py-2 text-left text-sm text-[#47698c] hover:bg-slate-50"
                              >
                                View/Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReferenceMenuId("");
                                  if (row.id !== UNCATEGORIZED_CATEGORY_ID) {
                                    void archiveRecord(
                                      activeTab === "categories" ? "item-categories" : "units",
                                      row.id,
                                    );
                                  }
                                }}
                                disabled={row.id === UNCATEGORIZED_CATEGORY_ID}
                                className="block w-full px-4 py-2 text-left text-sm text-[#47698c] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                      </div>
                    ))}
                    {!listRows.length && activeTab === "units" && (
                      <p className="p-5 text-center text-sm text-slate-400">
                        No saved {activeTab} yet.
                      </p>
                    )}
                  </>
                )}
              </div>
            </aside>
            <main className="flex min-h-[480px] lg:min-h-0 min-w-0 flex-col gap-3 overflow-hidden rounded-lg border border-[#dce2ea] bg-white">
              {activeTab === "categories" ? (
                <>
                  <section className="flex items-center justify-between bg-white p-4 shadow">
                    <div>
                      <h1 className="text-sm font-semibold uppercase">{selectedCategory.title}</h1>
                      {!categoryHasOnlyServices && (
                        <p className="mt-2 text-sm">{categoryItems.length}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMoveTargetCategoryId(
                          selectedCategoryId === UNCATEGORIZED_CATEGORY_ID
                            ? categories[0]?.id || ""
                            : selectedCategoryId,
                        );
                        setMoveItemIds(
                          items
                            .filter((item) => {
                              const itemCategory = String(item.payload.category || "")
                                .trim()
                                .toLowerCase();
                              return !itemCategory || !activeCategoryNames.has(itemCategory);
                            })
                            .map((item) => item.id),
                        );
                        setShowMoveItems(true);
                      }}
                      disabled={!categories.length || !items.length}
                      className="rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006fd6] disabled:opacity-50"
                    >
                      Move To This Category
                    </button>
                  </section>
                  <section className="min-h-[570px] flex-1 bg-white shadow">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                      <h2 className="font-semibold">ITEMS</h2>
                      <label className="flex items-center gap-2 rounded border border-slate-300 px-2 py-2">
                        <Search size={17} className="text-slate-400" />
                        <input
                          value={categoryItemQuery}
                          onChange={(event) => setCategoryItemQuery(event.target.value)}
                          placeholder="Search"
                          className="w-44 border-0 text-sm outline-none"
                        />
                      </label>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs text-slate-500">
                          <tr>
                            <th className="border-r border-slate-200 px-3 py-4">ITEM</th>
                            <th className="border-r border-slate-200 px-3 py-4">QUANTITY</th>
                            <th className="px-3 py-4">STOCK VALUE</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categoryItems.map((item) => {
                            const isService =
                              String(item.payload.itemType || "product").toLowerCase() ===
                              "service";
                            const stock =
                              stockQuantities[item.id] ?? Number(item.payload.openingQuantity || 0);
                            const stockValue = stock * Number(item.payload.purchasePrice || 0);
                            return (
                              <tr className="border-t border-slate-100" key={item.id}>
                                <td className="px-3 py-4">{item.title}</td>
                                {!isService && (
                                  <>
                                    <td
                                      className={`px-3 py-4 ${stock < 0 ? "text-red-600" : "text-emerald-600"}`}
                                    >
                                      {stock}
                                    </td>
                                    <td
                                      className={`px-3 py-4 ${stockValue < 0 ? "text-red-600" : "text-emerald-600"}`}
                                    >
                                      {money(stockValue)}
                                    </td>
                                  </>
                                )}
                                {isService && (
                                  <>
                                    <td className="px-3 py-4" />
                                    <td className="px-3 py-4" />
                                  </>
                                )}
                              </tr>
                            );
                          })}
                          {!categoryItems.length && (
                            <tr>
                              <td colSpan={3} className="px-3 py-16 text-center text-slate-400">
                                No items in this category.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ) : activeTab === "units" ? (
                selectedUnit ? (
                  <>
                    <section className="flex items-center justify-between bg-white p-4 shadow">
                      <h1 className="text-lg font-semibold uppercase">{selectedUnit.title}</h1>
                      <button
                        type="button"
                        onClick={() => {
                          setConversionUnitId(
                            units.find((row) => row.id !== selectedUnit.id)?.id || "",
                          );
                          setShowConversionModal(true);
                        }}
                        disabled={units.length < 2}
                        className="rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006fd6] disabled:opacity-50"
                      >
                        Add Conversion
                      </button>
                    </section>
                    <section className="min-h-[570px] bg-white shadow">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                        <h2 className="font-semibold">UNITS</h2>
                        <label className="flex items-center gap-2 rounded border border-slate-300 px-2 py-2">
                          <Search size={17} className="text-slate-400" />
                          <input
                            value={unitQuery}
                            onChange={(event) => setUnitQuery(event.target.value)}
                            placeholder="Search"
                            className="w-44 border-0 text-sm outline-none"
                          />
                        </label>
                      </div>
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs text-slate-500">
                          <tr>
                            <th className="border-r border-slate-200 px-3 py-4">UNIT</th>
                            <th className="px-3 py-4">CONVERSION</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredConversions.map((conversion) => (
                            <tr className="border-t border-slate-100" key={conversion.unitId}>
                              <td className="px-3 py-4">
                                {conversion.unitName} ({conversion.shortName})
                              </td>
                              <td className="px-3 py-4">
                                1 {String(selectedUnit.payload.shortName || selectedUnit.title)} ={" "}
                                {conversion.factor} {conversion.shortName}
                              </td>
                            </tr>
                          ))}
                          {!filteredConversions.length && (
                            <tr>
                              <td colSpan={2} className="px-3 py-16 text-center text-slate-400">
                                No unit conversions added yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </section>
                  </>
                ) : (
                  <section className="grid min-h-[620px] place-items-center bg-white text-sm text-slate-400 shadow">
                    Add a unit to manage conversions.
                  </section>
                )
              ) : selected ? (
                <>
                  <section className="shrink-0 border-b border-slate-200 bg-white px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="flex min-w-0 items-center gap-3 truncate text-lg font-semibold text-slate-800">
                        {selected.title}
                        {selectedIsService && (
                          <button
                            type="button"
                            aria-label="Share service"
                            className="text-base text-slate-700"
                          >
                            ?
                          </button>
                        )}
                      </h1>
                      {!selectedIsService && (
                        <button
                          onClick={() => {
                            setDirection("add");
                            setShowAdjustment(true);
                          }}
                          className="flex shrink-0 items-center gap-2 rounded-md border border-[#6285a8] bg-white px-3 py-2 text-xs font-semibold text-[#47698c] hover:bg-blue-50"
                        >
                          <SlidersHorizontal size={15} /> Adjust Item
                        </button>
                      )}
                    </div>
                    <div
                      className={`mt-4 grid gap-3 ${selectedIsService ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-slate-200"}`}
                    >
                      <div className="min-w-0 px-0 sm:px-3 sm:first:pl-0">
                        <p className="text-sm text-slate-500">Sale Price</p>
                        <p
                          className={`mt-1 break-words text-lg font-semibold sm:text-xl ${Number(selected.payload.salePrice || 0) < 0 ? "text-red-600" : "text-slate-800"}`}
                        >
                          {money(selected.payload.salePrice)}
                          {selectedIsService ? "" : " (excl)"}
                        </p>
                      </div>
                      {!selectedIsService && (
                        <>
                          <div className="min-w-0 px-0 sm:px-3">
                            <p className="text-sm text-slate-500">Purchase Price</p>
                            <p
                              className={`mt-1 break-words text-lg font-semibold sm:text-xl ${Number(selected.payload.purchasePrice || 0) < 0 ? "text-red-600" : "text-slate-800"}`}
                            >
                              {money(selected.payload.purchasePrice)} (excl)
                            </p>
                          </div>
                          <div className="min-w-0 px-0 sm:px-3">
                            <p className="text-sm text-slate-500">Stock Value</p>
                            <p
                              className={`mt-1 break-words text-lg font-semibold sm:text-xl ${(activity?.stockValue || 0) < 0 ? "text-red-600" : "text-slate-800"}`}
                            >
                              {money(activity?.stockValue)}
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </section>
                  <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white shadow">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                      <h2 className="text-sm font-semibold text-slate-700">Transactions</h2>
                      <label className="flex items-center gap-2 rounded border border-transparent px-2 py-2 text-slate-500 focus-within:border-slate-200">
                        <Search size={17} className="text-slate-400" />
                        <input
                          value={transactionQuery}
                          onChange={(e) => setTransactionQuery(e.target.value)}
                          placeholder="Search"
                          className="w-44 border-0 text-sm outline-none"
                        />
                      </label>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto">
                      <table className="item-transactions w-full min-w-0 text-left text-sm sm:min-w-[780px]">
                        <thead className="sticky top-0 z-10 bg-[#f3f5f8] text-[11px] text-slate-500">
                          <tr>
                            {[
                              "TYPE",
                              selectedIsService ? "INVOICE/REF. NO" : "INVOICE/REF.",
                              "NAME",
                              "DATE",
                              "QUANTITY",
                              "PRICE/UNIT",
                              "STATUS",
                              "",
                            ].map((heading) => (
                              <th className="border-b border-slate-200 px-3 py-3" key={heading}>
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {transactions.map((row) => {
                            const displayQuantity = selectedIsService
                              ? Math.abs(row.quantity)
                              : row.quantity;
                            return (
                              <tr className="border-t border-slate-100" key={row.id}>
                                <td className="px-3 py-4">{row.type}</td>
                                <td className="px-3 py-4">{row.invoiceNo}</td>
                                <td className="px-3 py-4">{row.name}</td>
                                <td className="px-3 py-4">{dateText(row.date)}</td>
                                <td
                                  className={
                                    "px-3 py-4 " +
                                    (displayQuantity < 0 ? "text-red-600" : "text-emerald-600")
                                  }
                                >
                                  {displayQuantity}
                                </td>
                                <td className={`px-3 py-4 ${row.price < 0 ? "text-red-600" : ""}`}>
                                  {money(row.price)}
                                </td>
                                <td className="px-3 py-4">
                                  <span
                                    className={`inline-flex rounded px-2 py-1 text-[10px] font-semibold ${row.status.toLowerCase().includes("paid") ? "bg-emerald-100 text-emerald-800" : row.status.toLowerCase().includes("partial") ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                                  >
                                    {row.status}
                                  </span>
                                </td>
                                <td className="relative px-2 py-4">
                                  <button
                                    data-item-dropdown
                                    aria-label={`Actions for ${row.invoiceNo}`}
                                    onClick={(event) => {
                                      if (transactionMenuId === row.id)
                                        return setTransactionMenuId("");
                                      const rect = event.currentTarget.getBoundingClientRect();
                                      setTransactionMenuPosition({
                                        top: rect.bottom + 4,
                                        left: Math.max(8, rect.right - 208),
                                      });
                                      setTransactionMenuId(row.id);
                                    }}
                                    className="rounded p-1 text-slate-600 hover:bg-slate-100"
                                  >
                                    <MoreVertical size={18} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {!transactions.length && (
                            <tr>
                              <td colSpan={8} className="px-3 py-16 text-center text-slate-400">
                                {selectedIsService
                                  ? "No transactions to show"
                                  : "No transactions for this item yet."}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ) : (
                <section className="grid min-h-[620px] place-items-center bg-white text-sm text-slate-400 shadow">
                  Add an item to view its stock and transactions.
                </section>
              )}
            </main>
          </>
        )}
      </div>
      {activeTransaction && (
        <div
          data-item-dropdown
          className="fixed z-[14000] w-52 rounded-xl bg-white py-2 shadow-xl ring-1 ring-black/5"
          style={{ top: transactionMenuPosition.top, left: transactionMenuPosition.left }}
        >
          {transactionMenuActions.map((action) => (
            <button
              key={action}
              onClick={() => {
                if (action === "View/Edit") void openTransaction(activeTransaction, "edit");
                else if (action === "View Details" || action === "Preview")
                  void openTransaction(activeTransaction, "preview");
                else if (action === "Delete")
                  void archiveRecord(activeTransaction.resource, activeTransaction.recordId);
                else if (action === "Duplicate")
                  void transactionAction(activeTransaction, "duplicate");
                else if (action === "Convert To Return")
                  void transactionAction(activeTransaction, "convert-return");
                else if (action === "View History")
                  void transactionAction(activeTransaction, "history");
                else if (action === "Open PDF" || action === "Print")
                  void openPrintView(activeTransaction);
              }}
              className={`block w-full px-5 py-2 text-left hover:bg-slate-50 ${action === "Delete" ? "text-red-600 hover:bg-red-50" : ""}`}
            >
              {action}
            </button>
          ))}
        </div>
      )}
      <AddItemModal
        isOpen={showAddItem}
        onClose={() => {
          setShowAddItem(false);
          setEditingItem(null);
        }}
        businessId={businessId}
        firmId={firmId}
        itemToEdit={editingItem}
        defaultItemType={activeTab === "services" ? "service" : "product"}
        fullPage={!editingItem}
        onAdd={(item, saveAndNew) => {
          if (!saveAndNew) setShowAddItem(false);
          setEditingItem(null);
          void loadItems(businessId, firmId, item?.name || "");
          void loadActivity();
        }}
      />
      {editingTransaction && (
        <TransactionEntryModal
          kind={
            editingTransaction.resource === "sale-invoices" ||
            editingTransaction.resource === "sale-returns"
              ? "sale"
              : "purchase"
          }
          existingRecord={editingTransaction}
          onClose={() => {
            setEditingTransaction(null);
            void loadActivity();
          }}
        />
      )}
      {returnDraft && (
        <TransactionEntryModal
          kind="purchase-return"
          conversionDraft={returnDraft}
          onClose={() => {
            setReturnDraft(null);
            void loadActivity();
          }}
        />
      )}
      {previewTransaction && (
        <div className="fixed inset-0 z-[15000] grid place-items-center bg-black/50 p-4">
          <section className="w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold">
                  {previewTransaction.resource === "sale-invoices"
                    ? "Sale Invoice"
                    : "Purchase Bill"}
                </h2>
                <p className="text-sm text-slate-500">
                  {String(previewTransaction.payload.invoiceNo || "")}
                </p>
              </div>
              <button onClick={() => setPreviewTransaction(null)}>
                <X size={24} />
              </button>
            </header>
            <div className="p-6">
              <div className="mb-5 grid grid-cols-2 gap-4 text-sm">
                <p>
                  <b>Party:</b> {String(previewTransaction.payload.party || "—")}
                </p>
                <p>
                  <b>Date:</b> {String(previewTransaction.payload.date || "—")}
                </p>
              </div>
              <table className="w-full text-sm">
                <thead className="border-y bg-slate-50 text-left">
                  <tr>
                    <th className="p-3">Item</th>
                    <th className="p-3 text-right">Qty</th>
                    <th className="p-3 text-right">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {(Array.isArray(previewTransaction.payload.items)
                    ? (previewTransaction.payload.items as {
                        name?: unknown;
                        qty?: unknown;
                        price?: unknown;
                      }[])
                    : []
                  ).map((line, index) => (
                    <tr className="border-b" key={index}>
                      <td className="p-3">{String(line.name || "")}</td>
                      <td className="p-3 text-right">{String(line.qty || 0)}</td>
                      <td
                        className={`p-3 text-right ${Number(line.price || 0) < 0 ? "text-red-600" : ""}`}
                      >
                        {money(line.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5 text-right text-lg font-semibold">
                Total: {moneyText(previewTransaction.payload.total)}
              </p>
            </div>
            <footer className="flex justify-end gap-3 border-t px-6 py-4">
              <button
                onClick={() => setPreviewTransaction(null)}
                className="rounded border px-4 py-2"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="rounded bg-[#47698c] px-4 py-2 font-semibold text-white"
              >
                Print / Save PDF
              </button>
            </footer>
          </section>
        </div>
      )}
      {showReferenceModal && (
        <div className="fixed inset-0 z-[13000] grid place-items-center bg-black/50 p-4">
          <form
            onSubmit={saveReference}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editingReference
                  ? "Edit Unit"
                  : `Add ${activeTab === "categories" ? "Category" : "Unit"}`}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowReferenceModal(false);
                  setEditingReference(null);
                }}
              >
                <X size={22} />
              </button>
            </div>
            <input
              autoFocus
              required
              value={newReferenceName}
              onChange={(event) => setNewReferenceName(event.target.value)}
              placeholder={`${activeTab === "categories" ? "Category" : "Unit"} name`}
              className="mt-5 w-full rounded border p-3 outline-none focus:border-blue-500"
            />
            {activeTab === "units" && (
              <input
                required
                value={newReferenceShortName}
                onChange={(event) => setNewReferenceShortName(event.target.value)}
                placeholder="Short name (e.g. Kg)"
                className="mt-3 w-full rounded border p-3 outline-none focus:border-blue-500"
              />
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowReferenceModal(false);
                  setEditingReference(null);
                }}
                className="rounded border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded bg-[#47698c] px-4 py-2 font-semibold text-white"
              >
                {busy ? "Saving..." : editingReference ? "Update" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showMoveItems && (
        <div className="fixed inset-0 z-[13000] grid place-items-center bg-black/50 p-4">
          <form
            onSubmit={saveCategoryMove}
            className="w-full max-w-xl rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Move Items To Category</h2>
              <button type="button" onClick={() => setShowMoveItems(false)}>
                <X size={22} />
              </button>
            </div>
            <label className="mt-5 block text-sm font-medium text-slate-600">
              Destination category
              <CustomSelect
                required
                value={moveTargetCategoryId}
                onChange={(event) => {
                  const nextCategoryId = event.target.value;
                  setMoveTargetCategoryId(nextCategoryId);
                  const target = categories.find((row) => row.id === nextCategoryId);
                  setMoveItemIds((current) =>
                    current.filter((id) => {
                      const item = items.find((row) => row.id === id);
                      return (
                        item &&
                        String(item.payload.category || "")
                          .trim()
                          .toLowerCase() !== target?.title.trim().toLowerCase()
                      );
                    }),
                  );
                }}
                className="mt-2 w-full rounded border p-3 text-slate-800"
              >
                <option value="">Select category</option>
                {categories.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title}
                  </option>
                ))}
              </CustomSelect>
            </label>
            <div className="mt-4 max-h-72 overflow-y-auto rounded border border-slate-200">
              {items
                .filter((item) => {
                  const target = categories.find((row) => row.id === moveTargetCategoryId);
                  return (
                    String(item.payload.category || "")
                      .trim()
                      .toLowerCase() !== target?.title.trim().toLowerCase()
                  );
                })
                .map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center gap-3 border-b px-3 py-3 text-sm last:border-0 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={moveItemIds.includes(item.id)}
                      onChange={(event) =>
                        setMoveItemIds((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span className="flex-1">{item.title}</span>
                    <span className="text-xs text-slate-400">
                      {String(item.payload.category || "Uncategorized")}
                    </span>
                  </label>
                ))}
              {!items.some((item) => {
                const target = categories.find((row) => row.id === moveTargetCategoryId);
                return (
                  String(item.payload.category || "")
                    .trim()
                    .toLowerCase() !== target?.title.trim().toLowerCase()
                );
              }) && (
                <p className="p-4 text-center text-sm text-slate-400">
                  No items available to move.
                </p>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMoveItems(false)}
                className="rounded border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy || !moveItemIds.length}
                className="rounded bg-[#47698c] px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Moving..." : "Move Items"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showConversionModal && selectedUnit && (
        <div className="fixed inset-0 z-[13000] grid place-items-center bg-black/50 p-4">
          <form
            onSubmit={saveUnitConversion}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Add Unit Conversion</h2>
              <button type="button" onClick={() => setShowConversionModal(false)}>
                <X size={22} />
              </button>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              1 {String(selectedUnit.payload.shortName || selectedUnit.title)} equals:
            </p>
            <div className="mt-3 grid grid-cols-[1fr_120px] gap-3">
              <CustomSelect
                required
                value={conversionUnitId}
                onChange={(event) => setConversionUnitId(event.target.value)}
                className="rounded border p-3"
              >
                <option value="">Select unit</option>
                {units
                  .filter((row) => row.id !== selectedUnit.id)
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.title} ({String(row.payload.shortName || row.title)})
                    </option>
                  ))}
              </CustomSelect>
              <input
                required
                type="number"
                min="0.000001"
                step="any"
                value={conversionFactor}
                onChange={(event) => setConversionFactor(event.target.value)}
                className="rounded border p-3"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConversionModal(false)}
                className="rounded border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded bg-[#47698c] px-4 py-2 font-semibold text-white"
              >
                {busy ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showAdjustment && selected && (
        <div
          className="fixed inset-0 z-[13000] grid place-items-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAdjustment(false);
          }}
        >
          <form
            onSubmit={saveAdjustment}
            aria-labelledby="stock-adjustment-title"
            className="w-full max-w-[460px] overflow-hidden rounded-md bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#e6ebf1] px-4 py-3">
              <h2 id="stock-adjustment-title" className="m-0 text-lg font-semibold text-[#202b38]">
                Stock Adjustment
              </h2>
              <button
                type="button"
                onClick={() => setShowAdjustment(false)}
                aria-label="Close stock adjustment"
                className="grid h-6 w-6 place-items-center rounded text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X size={15} />
              </button>
            </header>
            <div className="px-4 py-3">
              <div className="grid grid-cols-2 rounded-md border border-[#e0e6ed] bg-[#f2f4f7] p-0.5">
                <button
                  type="button"
                  onClick={() => setDirection("add")}
                  className={`rounded px-3 py-2 text-sm font-medium transition ${direction === "add" ? "border border-[#47698c] bg-white text-[#47698c] shadow-sm" : "text-[#47698c]"}`}
                >
                  Add Stock
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("reduce")}
                  className={`rounded px-3 py-2 text-sm font-medium transition ${direction === "reduce" ? "border border-[#47698c] bg-white text-[#47698c] shadow-sm" : "text-[#47698c]"}`}
                >
                  Reduce Stock
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                <label className="block text-sm font-medium text-[#202b38]">
                  Item Name
                  <input
                    value={selected.title}
                    disabled
                    className="mt-1 h-10 w-full rounded-md border border-[#e0e6ed] bg-[#f1f3f6] px-3 text-sm text-[#334155] disabled:opacity-100"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-sm font-medium text-[#202b38]">
                    Adjustment Date
                    <input
                      type="date"
                      value={adjustmentDate}
                      onChange={(e) => setAdjustmentDate(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-[#e0e6ed] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#47698c]"
                    />
                  </label>
                  <label className="block text-sm font-medium text-[#202b38]">
                    Total Qty
                    <input
                      required
                      min="0.01"
                      step="any"
                      type="number"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="Total Qty"
                      className="mt-1 h-10 w-full rounded-md border border-[#e0e6ed] bg-white px-3 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#47698c]"
                    />
                  </label>
                  <label className="block text-sm font-medium text-[#202b38]">
                    At Price
                    <input
                      min="0"
                      step="any"
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="At Price"
                      className="mt-1 h-10 w-full rounded-md border border-[#e0e6ed] bg-white px-3 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#47698c]"
                    />
                  </label>
                  <label className="block text-sm font-medium text-[#202b38]">
                    Details
                    <input
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Details"
                      className="mt-1 h-10 w-full rounded-md border border-[#e0e6ed] bg-white px-3 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#47698c]"
                    />
                  </label>
                </div>
                {error && (
                  <p role="alert" className="m-0 text-sm text-red-600">
                    {error}
                  </p>
                )}
              </div>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#e6ebf1] px-4 py-2.5">
              <button
                type="button"
                onClick={() => setShowAdjustment(false)}
                className="rounded-md border border-[#dce2ea] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded-md bg-[#47698c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
