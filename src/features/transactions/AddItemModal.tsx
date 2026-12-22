"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useRef, useState } from "react";
import { X, ChevronDown, Search, Calendar, Plus } from "lucide-react";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import { useBusinessName } from "@/context/BusinessContext";

type EntryLine = {
  id: number;
  name: string;
  qty: number;
  unit: string;
  price: number;
  discount: number;
  discountPercent: number;
  tax: number;
};
type WholesalePrice = { minQuantity: string; price: string };
type UnitOption = { id: string; title: string; payload: Record<string, unknown>; status: string };
const unitLabel = (unit: UnitOption) => {
  const shortName = String(unit.payload.shortName || "").trim();
  return shortName && shortName.toLowerCase() !== unit.title.trim().toLowerCase()
    ? `${unit.title} (${shortName})`
    : unit.title;
};

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (item: Partial<EntryLine>, saveAndNew?: boolean) => void;
  businessId: string;
  firmId?: string;
  itemToEdit?: { id: string; title: string; payload: Record<string, unknown> } | null;
  defaultItemType?: "product" | "service";
  fullPage?: boolean;
}

export default function AddItemModal({
  isOpen,
  onClose,
  onAdd,
  businessId,
  firmId,
  itemToEdit,
  defaultItemType = "product",
  fullPage = false,
}: AddItemModalProps) {
  const { settings } = useBusinessName();
  const configuredItemFields = (
    Array.isArray(settings.itemCustomFields) ? settings.itemCustomFields : []
  ) as { name?: string; enabled?: boolean }[];
  const activeItemFields = configuredItemFields.filter(
    (field) => field.enabled && field.name?.trim(),
  );
  const [itemType, setItemType] = useState("product");
  const [itemName, setItemName] = useState("");
  const [itemHsn, setItemHsn] = useState("");
  const [itemImage, setItemImage] = useState("");
  const [showHsnLookup, setShowHsnLookup] = useState(false);
  const [hsnSearch, setHsnSearch] = useState("");
  const [category, setCategory] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [codeMessage, setCodeMessage] = useState("");
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [baseUnit, setBaseUnit] = useState("NONE");
  const [secondaryUnit, setSecondaryUnit] = useState("NONE");
  const [unitConversionRate, setUnitConversionRate] = useState("1");
  const [salePrice, setSalePrice] = useState("");
  const [saleTaxType, setSaleTaxType] = useState("without-tax");
  const [discountOnSalePrice, setDiscountOnSalePrice] = useState("");
  const [discountType, setDiscountType] = useState("percentage");
  const [wholesalePrices, setWholesalePrices] = useState<WholesalePrice[]>([]);
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseTaxType, setPurchaseTaxType] = useState("without-tax");
  const [taxRate, setTaxRate] = useState("none");
  const [pricingTab, setPricingTab] = useState("pricing");
  const [categories, setCategories] = useState<string[]>([]);
  const [knownHsns, setKnownHsns] = useState<string[]>([]);
  const [openingQuantity, setOpeningQuantity] = useState("");
  const [stockAsOfDate, setStockAsOfDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [stockAtPrice, setStockAtPrice] = useState("");
  const [minimumStock, setMinimumStock] = useState("");
  const [stockLocation, setStockLocation] = useState("");
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [itemExtraValues, setItemExtraValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  useOutsideDismiss(
    categoryDropdownRef,
    () => setShowCategoryDropdown(false),
    showCategoryDropdown,
  );

  const [units, setUnits] = useState<UnitOption[]>([]);

  useEffect(() => {
    if (!isOpen || !businessId) return;
    const query = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
    fetch(`/api/v1/item-categories?${query}`)
      .then((response) => response.json())
      .then((result) =>
        setCategories(
          (result.data || [])
            .filter((row: { status: string }) => row.status === "ACTIVE")
            .map((row: { title: string }) => row.title),
        ),
      )
      .catch(() => setCategories([]));
    fetch(`/api/v1/units?${query}`)
      .then((response) => response.json())
      .then((result) => {
        const availableUnits = (result.data || []).filter(
          (row: UnitOption) => row.status === "ACTIVE",
        );
        setUnits([
          { id: "NONE", title: "NONE", payload: { shortName: "NONE" }, status: "ACTIVE" },
          ...availableUnits,
          ...[baseUnit, secondaryUnit]
            .filter(
              (name) =>
                name &&
                name !== "NONE" &&
                !(result.data || []).some((row: UnitOption) => row.title === name),
            )
            .map((name) => ({
              id: `legacy-${name}`,
              title: name,
              payload: { shortName: name },
              status: "ACTIVE",
            })),
        ]);
        if (settings.defaultUnit && baseUnit === "NONE" && availableUnits[0])
          setBaseUnit(availableUnits[0].title);
      })
      .catch(() => undefined);
    fetch(`/api/v1/items?${query}`)
      .then((response) => response.json())
      .then((result) =>
        setKnownHsns(
          Array.from(
            new Set(
              (result.data || [])
                .filter((row: { status: string }) => row.status === "ACTIVE")
                .map((row: { payload?: { hsn?: unknown } }) =>
                  String(row.payload?.hsn || "").trim(),
                )
                .filter(Boolean),
            ),
          ),
        ),
      )
      .catch(() => setKnownHsns([]));
  }, [isOpen, businessId, firmId, settings.defaultUnit]);

  useEffect(() => {
    if (!isOpen) return;
    if (!itemToEdit) {
      setBaseUnit("NONE");
      setSecondaryUnit("NONE");
      setUnitConversionRate("1");
      setItemType(
        settings.itemType === "Service"
          ? "service"
          : settings.itemType === "Product"
            ? "product"
            : defaultItemType,
      );
      setPricingTab("pricing");
      setCustomFieldValues({});
      setItemExtraValues({});
      return;
    }
    const payload = itemToEdit.payload;
    setItemType(String(payload.itemType || "product"));
    setPricingTab("pricing");
    setItemName(itemToEdit.title);
    setItemHsn(String(payload.hsn || ""));
    setItemImage(String(payload.image || ""));
    setCategory(String(payload.category || ""));
    setItemCode(String(payload.itemCode || ""));
    setBaseUnit(String(payload.baseUnit || "NONE"));
    setSecondaryUnit(String(payload.secondaryUnit || "NONE"));
    setUnitConversionRate(String(payload.unitConversionRate ?? "1"));
    const savedUnits = [String(payload.baseUnit || ""), String(payload.secondaryUnit || "")].filter(
      (name) => name && name !== "NONE",
    );
    setUnits((current) => [
      ...current,
      ...savedUnits
        .filter((name) => !current.some((unit) => unit.title === name))
        .map((name) => ({
          id: `legacy-${name}`,
          title: name,
          payload: { shortName: name },
          status: "ACTIVE",
        })),
    ]);
    setSalePrice(String(payload.salePrice ?? ""));
    setSaleTaxType(String(payload.saleTaxType || "without-tax"));
    setDiscountOnSalePrice(String(payload.discountOnSalePrice ?? ""));
    setDiscountType(String(payload.discountType || "percentage"));
    setWholesalePrices(
      Array.isArray(payload.wholesalePrices)
        ? (payload.wholesalePrices as { minQuantity?: unknown; price?: unknown }[]).map((row) => ({
            minQuantity: String(row.minQuantity ?? ""),
            price: String(row.price ?? ""),
          }))
        : [],
    );
    setPurchasePrice(String(payload.purchasePrice ?? ""));
    setPurchaseTaxType(String(payload.purchaseTaxType || "without-tax"));
    setTaxRate(
      payload.taxRate === undefined || payload.taxRate === null ? "none" : String(payload.taxRate),
    );
    setOpeningQuantity(String(payload.openingQuantity ?? ""));
    setStockAsOfDate(String(payload.stockAsOfDate || new Date().toISOString().split("T")[0]));
    setStockAtPrice(String(payload.stockAtPrice ?? ""));
    setMinimumStock(String(payload.minimumStock ?? ""));
    setStockLocation(String(payload.stockLocation || ""));
    setCustomFieldValues(
      (payload.customFields && typeof payload.customFields === "object"
        ? payload.customFields
        : {}) as Record<string, string>,
    );
    setItemExtraValues(
      (payload.additionalItemFields && typeof payload.additionalItemFields === "object"
        ? payload.additionalItemFields
        : {}) as Record<string, string>,
    );
  }, [isOpen, itemToEdit, defaultItemType, settings.itemType]);

  if (!isOpen) return null;

  async function handleAddCategory() {
    if (newCategoryName.trim()) {
      const title = newCategoryName.trim();
      if (businessId && !categories.includes(title)) {
        try {
          const response = await fetch("/api/v1/item-categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ businessId, firmId: firmId || null, title, payload: {} }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save category.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Could not save category.");
          return;
        }
      }
      setCategories((current) => (current.includes(title) ? current : [...current, title]));
      setCategory(title);
      setCategorySearch("");
      setNewCategoryName("");
      setShowAddCategoryModal(false);
      setShowCategoryDropdown(false);
    }
  }

  function handleSelectCategory(cat: string) {
    setCategory(cat);
    setCategorySearch("");
    setShowCategoryDropdown(false);
  }

  async function handleAssignCode() {
    if (!businessId) {
      setError("Business details are still loading. Please try again.");
      return;
    }
    setError("");
    setCodeMessage("");
    try {
      const query = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
      const response = await fetch(`/api/v1/items?${query}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not assign an item code.");

      const highestCode = (result.data || []).reduce(
        (highest: number, row: { payload?: { itemCode?: unknown } }) => {
          const code = String(row.payload?.itemCode || "");
          const match = code.match(/^ITEM-(\d+)$/);
          return match ? Math.max(highest, Number(match[1])) : highest;
        },
        0,
      );
      const assignedCode = `ITEM-${String(highestCode + 1).padStart(4, "0")}`;
      setItemCode(assignedCode);
      setCodeMessage(`Assigned ${assignedCode}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not assign an item code.");
    }
  }

  function handleSaveUnits() {
    setShowUnitModal(false);
  }

  async function handleSave(saveAndNew = false) {
    setError("");
    if (!itemName.trim()) {
      setError("Please enter an item name.");
      return;
    }
    if (!salePrice.trim()) {
      setError("Please enter a sale price.");
      return;
    }
    if (itemType !== "service" && !purchasePrice.trim()) {
      setError("Please enter a purchase price.");
      return;
    }
    if (itemType !== "service" && settings.stockMaintenance && !stockAtPrice.trim()) {
      setError("Please enter the stock at price.");
      return;
    }
    if (!businessId) {
      setError("Business details are still loading. Please try again.");
      return;
    }

    const item = {
      name: itemName.trim(),
      qty: 1,
      unit: baseUnit,
      price: Number(salePrice) || 0,
      discount: discountType === "amount" ? Number(discountOnSalePrice) || 0 : 0,
      discountPercent: discountType === "percentage" ? Number(discountOnSalePrice) || 0 : 0,
      tax: taxRate === "none" ? 0 : Number(taxRate) || 0,
    };
    setSaving(true);
    try {
      const response = await fetch(
        itemToEdit ? `/api/v1/items/${itemToEdit.id}` : "/api/v1/items",
        {
          method: itemToEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId,
            ...(itemToEdit ? {} : { firmId: firmId || null }),
            title: item.name,
            payload: {
              itemType,
              hsn: itemHsn.trim(),
              image: itemImage,
              category: category || null,
              itemCode: itemCode.trim() || null,
              baseUnit,
              secondaryUnit,
              unitConversionRate: Number(unitConversionRate) || 1,
              salePrice: item.price,
              saleTaxType,
              discountOnSalePrice: Number(discountOnSalePrice) || 0,
              discountType,
              wholesalePrices: wholesalePrices
                .filter((row) => Number(row.minQuantity) > 0 && Number(row.price) >= 0)
                .map((row) => ({ minQuantity: Number(row.minQuantity), price: Number(row.price) })),
              purchasePrice: Number(purchasePrice) || 0,
              purchaseTaxType,
              taxRate: item.tax,
              openingQuantity: Number(openingQuantity) || 0,
              stockAsOfDate,
              stockAtPrice: Number(stockAtPrice) || 0,
              minimumStock: Number(minimumStock) || 0,
              stockLocation: stockLocation.trim() || null,
              customFields: customFieldValues,
              additionalItemFields: itemExtraValues,
            },
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save item.");
      const minimum = Number(minimumStock) || 0;
      const stock = Number(openingQuantity) || 0;
      if (
        settings.showLowStockDialog &&
        itemType !== "service" &&
        minimum > 0 &&
        stock <= minimum
      ) {
        window.alert(
          `${item.name} stock is low. Current stock: ${stock}; minimum stock: ${minimum}.`,
        );
      }
      onAdd(item, saveAndNew);

      setItemName("");
      setItemHsn("");
      setItemImage("");
      setCategory("");
      setCategorySearch("");
      setItemCode("");
      setCodeMessage("");
      setBaseUnit("NONE");
      setSecondaryUnit("NONE");
      setUnitConversionRate("1");
      setSalePrice("");
      setSaleTaxType("without-tax");
      setDiscountOnSalePrice("");
      setDiscountType("percentage");
      setWholesalePrices([]);
      setPurchasePrice("");
      setPurchaseTaxType("without-tax");
      setTaxRate("none");
      setOpeningQuantity("");
      setStockAtPrice("");
      setMinimumStock("");
      setStockLocation("");
      setCustomFieldValues({});
      setItemExtraValues({});
      setPricingTab("pricing");
      if (!saveAndNew) onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save item.");
    } finally {
      setSaving(false);
    }
  }

  const filteredCategories = categories.filter((cat) =>
    cat.toLowerCase().includes(categorySearch.toLowerCase()),
  );
  const canSave = Boolean(
    businessId &&
    itemName.trim() &&
    salePrice.trim() &&
    (itemType === "service" || (purchasePrice.trim() && stockAtPrice.trim())),
  );
  const servicePage = fullPage && !itemToEdit;

  if (servicePage) {
    const labelClass = "mb-1 block text-sm font-medium text-[#202b38]";
    const inputClass =
      "h-10 w-full rounded-md border border-[#dce2ea] bg-white px-3 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#47698c]";
    const panelClass = "min-h-0 rounded-md border border-[#dce2ea] bg-white p-4";

    return (
      <div className="absolute inset-0 z-[12000] flex flex-col bg-[#f3f5f8] p-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
          className="flex min-h-0 flex-1 flex-col gap-3"
        >
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-3 lg:overflow-hidden">
            <section className={panelClass} aria-labelledby="item-details-title">
              <h2 id="item-details-title" className="mb-3 text-base font-semibold text-[#202b38]">
                Item details
              </h2>
              <div className="space-y-2.5">
                <label className={labelClass}>
                  Item Name <span className="text-red-600">*</span>
                  <input
                    required
                    value={itemName}
                    onChange={(event) => setItemName(event.target.value)}
                    placeholder="Item Name"
                    className={inputClass}
                  />
                </label>
                <fieldset>
                  <legend className={labelClass}>Item type</legend>
                  <div className="grid grid-cols-2 rounded-md border border-[#dce2ea] bg-[#f1f3f6] p-0.5">
                    <button
                      type="button"
                      onClick={() => setItemType("product")}
                      className={`rounded px-3 py-2 text-sm font-medium ${itemType === "product" ? "border border-[#47698c] bg-white text-[#47698c] shadow-sm" : "text-[#47698c]"}`}
                    >
                      Product
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemType("service")}
                      className={`rounded px-3 py-2 text-sm font-medium ${itemType === "service" ? "border border-[#47698c] bg-white text-[#47698c] shadow-sm" : "text-[#47698c]"}`}
                    >
                      Service
                    </button>
                  </div>
                </fieldset>
                <label className={labelClass}>
                  {itemType === "service" ? "Service HSN" : "Item HSN"}
                  <input
                    value={itemHsn}
                    onChange={(event) => setItemHsn(event.target.value)}
                    placeholder={itemType === "service" ? "Service HSN" : "Item HSN"}
                    className={inputClass}
                  />
                </label>
                {settings.itemCategory !== false && (
                  <label className={labelClass}>
                    Category
                    <CustomSelect
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      className={inputClass}
                      menuFooter={
                        <button
                          type="button"
                          onClick={() => {
                            setNewCategoryName("");
                            setShowAddCategoryModal(true);
                          }}
                          className="flex w-full items-center gap-2 border-t border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-[#47698c] hover:bg-slate-50"
                        >
                          <Plus size={16} /> Add Category
                        </button>
                      }
                    >
                      <option value="">Search Category</option>
                      {categories.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </CustomSelect>
                  </label>
                )}
                <label className={labelClass}>
                  Item Code
                  <div className="flex gap-1.5">
                    <input
                      value={itemCode}
                      onChange={(event) => {
                        setItemCode(event.target.value);
                        setCodeMessage("");
                      }}
                      placeholder="Item Code"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => void handleAssignCode()}
                      className="shrink-0 rounded-md border border-[#dce2ea] px-3 text-sm font-medium text-[#47698c] hover:bg-[#f1f5f9]"
                    >
                      Assign Code
                    </button>
                  </div>
                  {codeMessage && (
                    <span className="mt-1 block text-sm text-green-600">{codeMessage}</span>
                  )}
                </label>
                <div>
                  <span className={labelClass}>Units</span>
                  <button
                    type="button"
                    onClick={() => setShowUnitModal(true)}
                    className="mt-1 flex h-10 w-full items-center justify-between rounded-md border border-[#dce2ea] bg-white px-3 text-left text-sm text-[#334155] hover:border-[#47698c]"
                  >
                    <span>
                      {baseUnit === "NONE" ? "Select Unit" : unitLabel(units.find((unit) => unit.title === baseUnit) || { id: baseUnit, title: baseUnit, payload: {}, status: "ACTIVE" })}
                      {secondaryUnit !== "NONE" && `  ·  ${unitLabel(units.find((unit) => unit.title === secondaryUnit) || { id: secondaryUnit, title: secondaryUnit, payload: {}, status: "ACTIVE" })}`}
                    </span>
                    <ChevronDown size={16} />
                  </button>
                </div>
                {/* <label className="flex items-center gap-2 text-sm font-medium text-[#47698c]">
                  <input
                    type="file"
                    accept="image/*"
                    className="max-w-[190px] text-sm"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (file.size > 1024 * 1024) {
                        setError("Please choose an image smaller than 1 MB.");
                        event.target.value = "";
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => setItemImage(String(reader.result || ""));
                      reader.readAsDataURL(file);
                    }}
                  />
                  {itemImage ? "Image added" : "Add image"}
                </label> */}
              </div>
            </section>

            <section className={panelClass} aria-labelledby="pricing-title">
              <h2 id="pricing-title" className="mb-3 text-base font-semibold text-[#202b38]">
                Pricing
              </h2>
              <div className="space-y-2.5">
                <label className={labelClass}>
                  Sale Price{" "}
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      value={salePrice}
                      onChange={(event) => setSalePrice(event.target.value)}
                      placeholder="Sale Price"
                      className={inputClass}
                    />
                    {settings.itemWiseTax !== false && (
                      <CustomSelect
                        value={saleTaxType}
                        onChange={(event) => setSaleTaxType(event.target.value)}
                        className={inputClass}
                      >
                        <option value="without-tax">Without Tax</option>
                        <option value="with-tax">With Tax</option>
                      </CustomSelect>
                    )}
                  </div>
                </label>
                {settings.itemWiseDiscount !== false && (
                  <label className={labelClass}>
                    Disc. On Sale Price
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        value={discountOnSalePrice}
                        onChange={(event) => setDiscountOnSalePrice(event.target.value)}
                        placeholder="Disc. On Sale Price"
                        className={inputClass}
                      />
                      <CustomSelect
                        value={discountType}
                        onChange={(event) => setDiscountType(event.target.value)}
                        className={inputClass}
                      >
                        <option value="percentage">Percentage</option>
                        <option value="amount">Amount</option>
                      </CustomSelect>
                    </div>
                  </label>
                )}
                {Boolean(settings.wholesalePrice) && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className={labelClass}>Wholesale price</span>
                      <button
                        type="button"
                        onClick={() =>
                          setWholesalePrices((current) => [
                            ...current,
                            { minQuantity: "", price: "" },
                          ])
                        }
                        className="text-sm font-medium text-[#47698c]"
                      >
                        + Add
                      </button>
                    </div>
                    {wholesalePrices.map((tier, index) => (
                      <div className="mb-1 grid grid-cols-[1fr_1fr_auto] gap-1.5" key={index}>
                        <input
                          type="number"
                          min="1"
                          value={tier.minQuantity}
                          onChange={(event) =>
                            setWholesalePrices((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index
                                  ? { ...row, minQuantity: event.target.value }
                                  : row,
                              ),
                            )
                          }
                          placeholder="Min. quantity"
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min="0"
                          value={tier.price}
                          onChange={(event) =>
                            setWholesalePrices((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, price: event.target.value } : row,
                              ),
                            )
                          }
                          placeholder="Wholesale price"
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setWholesalePrices((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index),
                            )
                          }
                          className="px-1 text-sm text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {itemType !== "service" && (
                  <label className={labelClass}>
                    Purchase Price{" "}
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        required
                        type="number"
                        min="0"
                        step="any"
                        value={purchasePrice}
                        onChange={(event) => setPurchasePrice(event.target.value)}
                        placeholder="Purchase Price"
                        className={inputClass}
                      />
                      <CustomSelect
                        value={purchaseTaxType}
                        onChange={(event) => setPurchaseTaxType(event.target.value)}
                        className={inputClass}
                      >
                        <option value="without-tax">Without Tax</option>
                        <option value="with-tax">With Tax</option>
                      </CustomSelect>
                    </div>
                  </label>
                )}
                <label className={labelClass}>
                  GST Tax Rate
                  <CustomSelect
                    value={taxRate}
                    onChange={(event) => setTaxRate(event.target.value)}
                    className={inputClass}
                  >
                    <option value="none">None</option>
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </CustomSelect>
                </label>
              </div>
            </section>

            <section className={panelClass} aria-labelledby="stock-title">
              <h2 id="stock-title" className="mb-3 text-base font-semibold text-[#202b38]">
                Stock
              </h2>
              <div className="space-y-2.5">
                <label className={labelClass}>
                  Opening Quantity
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={openingQuantity}
                    onChange={(event) => setOpeningQuantity(event.target.value)}
                    placeholder="Opening Quantity"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  At Price
                  <input
                    required={settings.stockMaintenance !== false && itemType !== "service"}
                    type="number"
                    min="0"
                    step="any"
                    value={stockAtPrice}
                    onChange={(event) => setStockAtPrice(event.target.value)}
                    placeholder="At Price"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  As Of Date
                  <input
                    type="date"
                    value={stockAsOfDate}
                    onChange={(event) => setStockAsOfDate(event.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Min Stock To Maintain
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={minimumStock}
                    onChange={(event) => setMinimumStock(event.target.value)}
                    placeholder="Min Stock To Maintain"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Location
                  <input
                    value={stockLocation}
                    onChange={(event) => setStockLocation(event.target.value)}
                    placeholder="Location"
                    className={inputClass}
                  />
                </label>
              </div>
            </section>
            {activeItemFields.length > 0 && (
              <section className="lg:col-span-3 grid grid-cols-1 gap-2.5 rounded-md border border-[#dce2ea] bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
                {activeItemFields.map((field) => {
                  const fieldIndex = configuredItemFields.indexOf(field);
                  return (
                    <label key={`${field.name}-${fieldIndex}`} className={labelClass}>
                      {field.name}
                      <input
                        value={customFieldValues[String(fieldIndex)] || ""}
                        onChange={(event) =>
                          setCustomFieldValues((current) => ({
                            ...current,
                            [String(fieldIndex)]: event.target.value,
                          }))
                        }
                        placeholder={field.name}
                        className={inputClass}
                      />
                    </label>
                  );
                })}
              </section>
            )}
          </div>
          <footer className="flex shrink-0 items-center justify-between rounded-md border border-[#dce2ea] bg-white px-3 py-2.5">
            <div>
              {error && (
                <p role="alert" className="m-0 text-xs text-red-600">
                  {error}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#dce2ea] px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !canSave}
                className="rounded-md bg-[#47698c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </footer>
        </form>
        {showAddCategoryModal && (
          <div className="fixed inset-0 z-[60000] grid place-items-center bg-slate-950/40 p-4">
            <section className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Add Category</h2>
                <button type="button" onClick={() => setShowAddCategoryModal(false)} aria-label="Close">
                  <X size={20} />
                </button>
              </div>
              <label className="mt-5 block text-sm font-medium text-slate-600">
                Category name
                <input
                  autoFocus
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleAddCategory();
                    }
                  }}
                  placeholder="e.g. Grocery"
                  className="mt-2 h-11 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-[#47698c]"
                />
              </label>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddCategoryModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="button" disabled={!newCategoryName.trim() || saving} onClick={() => void handleAddCategory()} className="rounded-md bg-[#47698c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Create category"}</button>
              </div>
            </section>
          </div>
        )}
        {showUnitModal && (
          <div className="fixed inset-0 z-[60000] grid place-items-center bg-slate-950/40 p-4">
            <section className="w-full max-w-xl overflow-visible rounded-xl bg-white shadow-2xl">
              <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-800">Select Unit</h2>
                <button type="button" onClick={() => setShowUnitModal(false)} aria-label="Close" className="text-slate-500 hover:text-slate-900"><X size={20} /></button>
              </header>
              <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-[#47698c]">
                  Base Unit
                  <CustomSelect value={baseUnit} onChange={(event) => setBaseUnit(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal normal-case tracking-normal text-slate-800">
                    {units.map((unit) => <option key={unit.id} value={unit.title}>{unitLabel(unit)}</option>)}
                  </CustomSelect>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-[#47698c]">
                  Secondary Unit
                  <CustomSelect value={secondaryUnit} onChange={(event) => setSecondaryUnit(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal normal-case tracking-normal text-slate-800">
                    {units.map((unit) => <option key={unit.id} value={unit.title}>{unitLabel(unit)}</option>)}
                  </CustomSelect>
                </label>
                {baseUnit !== "NONE" && secondaryUnit !== "NONE" && (
                  <div className="sm:col-span-2">
                    <p className="mb-2 text-sm font-semibold text-slate-800">Conversion Rate</p>
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                      <span>1 {unitLabel(units.find((unit) => unit.title === baseUnit) || { id: baseUnit, title: baseUnit, payload: {}, status: "ACTIVE" })} =</span>
                      <input type="number" min="0.000001" step="any" value={unitConversionRate} onChange={(event) => setUnitConversionRate(event.target.value)} className="h-9 w-28 rounded-md border border-slate-300 bg-white px-2 text-slate-900 outline-none focus:border-[#47698c]" aria-label="Conversion rate" />
                      <span>{unitLabel(units.find((unit) => unit.title === secondaryUnit) || { id: secondaryUnit, title: secondaryUnit, payload: {}, status: "ACTIVE" })}</span>
                    </div>
                  </div>
                )}
              </div>
              <footer className="flex justify-end border-t border-slate-200 px-5 py-4">
                <button type="button" onClick={handleSaveUnits} className="rounded-md bg-[#47698c] px-6 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b]">Save</button>
              </footer>
            </section>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        servicePage
          ? "absolute inset-0 z-[12000] flex flex-col bg-[#e7f0f7] p-3"
          : "fixed inset-0 z-[12000] flex items-center justify-center bg-black/40 p-4"
      }
      onMouseDown={(e) => {
        if (!servicePage && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={
          servicePage
            ? "flex h-full w-full flex-col overflow-hidden rounded bg-white shadow"
            : "flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"
        }
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b border-[#dce2ea] ${servicePage ? "px-4 py-3" : "px-6 py-4"}`}
        >
          <div className="flex items-center gap-8">
            <h2 className="text-base font-semibold text-[#333]">
              {itemToEdit ? "Edit Item" : "Add Item"}
            </h2>
            {servicePage && settings.itemType === "Product/Service" && (
              <div className="flex items-center gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setItemType("product");
                    setPricingTab("pricing");
                  }}
                  className={
                    itemType === "product" ? "font-semibold text-[#47698c]" : "text-slate-500"
                  }
                >
                  Product
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={itemType === "service"}
                  onClick={() => {
                    setItemType(itemType === "service" ? "product" : "service");
                    setPricingTab("pricing");
                  }}
                  className={`relative h-6 w-12 rounded-full ${itemType === "service" ? "bg-[#47698c]" : "bg-slate-300"}`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${itemType === "service" ? "left-7" : "left-1"}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setItemType("service");
                    setPricingTab("pricing");
                  }}
                  className={
                    itemType === "service" ? "font-semibold text-[#47698c]" : "text-slate-500"
                  }
                >
                  Service
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center">
            <button type="button" onClick={onClose} className="text-[#999] hover:text-[#333]">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${servicePage ? "px-4 py-4" : "px-6 py-6"}`}
        >
          <div className="space-y-6">
            {/* Top Row - Item Name and HSN */}
            <div
              className={
                servicePage
                  ? "grid grid-cols-1 items-end gap-4 md:grid-cols-[230px_230px_126px_180px]"
                  : "grid grid-cols-2 gap-4"
              }
            >
              <div>
                <label className="mb-2 block text-sm text-[#666]">
                  {itemType === "service" ? "Service Name" : "Item Name"}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={itemType === "service" ? "Service Name" : "Item Name"}
                  className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm text-[#666]">
                  {itemType === "service" ? "Service HSN" : "Item HSN"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={itemHsn}
                    onChange={(e) => setItemHsn(e.target.value)}
                    placeholder={itemType === "service" ? "Service HSN" : "Item HSN"}
                    className="flex-1 rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setHsnSearch(itemHsn);
                      setShowHsnLookup(true);
                    }}
                    aria-label="Search HSN"
                    className="text-[#999] hover:text-[#333]"
                  >
                    <Search size={16} />
                  </button>
                </div>
              </div>
              {servicePage && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowUnitModal(true)}
                    className="h-10 rounded bg-[#d9eaff] px-4 text-sm font-semibold text-[#47698c] hover:bg-[#c9e0ff]"
                  >
                    {baseUnit === "NONE"
                      ? "Select Unit"
                      : String(
                          units.find((unit) => unit.title === baseUnit)?.payload.shortName ||
                            baseUnit,
                        )}
                  </button>
                  <label className="flex h-10 cursor-pointer items-center gap-2 px-3 text-sm text-[#47698c] hover:bg-blue-50">
                    {/* <Plus size={16} /> {itemImage ? "Image Added" : "Add Item Image"} */}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        if (file.size > 1024 * 1024) {
                          setError("Please choose an image smaller than 1 MB.");
                          event.target.value = "";
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => setItemImage(String(reader.result || ""));
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </>
              )}
            </div>

            {/* Category and Item Code */}
            <div className="grid grid-cols-2 gap-4">
              {settings.itemCategory !== false && (
                <div>
                  <label className="mb-2 block text-sm text-[#666]">Category</label>
                  <div className="relative" ref={categoryDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                      className="w-full rounded border border-[#47698c] px-3 py-2 text-sm text-[#333] outline-none flex items-center justify-between hover:border-[#47698c]"
                    >
                      <span>{category || "Select Category"}</span>
                      <ChevronDown size={16} className="text-[#999]" />
                    </button>

                    {showCategoryDropdown && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded border border-[#ddd] shadow-lg z-50">
                        {/* Search */}
                        <div className="p-2 border-b border-[#f0f0f0]">
                          <div className="flex items-center gap-2 px-2 py-1 border border-[#ddd] rounded">
                            <Search size={16} className="text-[#999]" />
                            <input
                              type="text"
                              value={categorySearch}
                              onChange={(e) => setCategorySearch(e.target.value)}
                              placeholder="Search Category"
                              className="flex-1 border-0 outline-none text-sm text-[#999] bg-transparent"
                            />
                            {categorySearch && (
                              <button
                                type="button"
                                onClick={() => setCategorySearch("")}
                                className="text-[#999] hover:text-[#333]"
                              >
                                <X size={16} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Keep category creation visible even when the results list scrolls. */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowCategoryDropdown(false);
                            setNewCategoryName(categorySearch.trim());
                            setShowAddCategoryModal(true);
                          }}
                          className="sticky top-0 z-10 flex w-full items-center gap-2 border-b border-[#e5eaf0] bg-white px-4 py-2.5 text-left text-sm font-semibold text-[#47698c] hover:bg-[#f3f7fb]"
                        >
                          <Plus size={16} />
                          Add Category{categorySearch.trim() ? ` “${categorySearch.trim()}”` : ""}
                        </button>

                        {/* Category List */}
                        <div className="max-h-48 overflow-y-auto">
                          {filteredCategories.length > 0 ? (
                            filteredCategories.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => handleSelectCategory(cat)}
                                className="w-full px-4 py-2 text-left text-sm text-[#333] hover:bg-[#f3f5f8] border-b border-[#f0f0f0] last:border-b-0"
                              >
                                {cat}
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-2 text-sm text-[#999]">No categories found</div>
                          )}
                        </div>

                      </div>
                    )}
                  </div>
                </div>
              )}
              <div>
                <label className="mb-2 block text-sm text-[#666]">
                  {itemType === "service" ? "Service Code" : "Item Code"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={itemCode}
                    onChange={(e) => {
                      setItemCode(e.target.value);
                      setCodeMessage("");
                    }}
                    placeholder="Item Code"
                    className="flex-1 rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                  />
                  <button
                    type="button"
                    onClick={handleAssignCode}
                    className="text-[#47698c] text-sm font-medium hover:text-[#47698c]"
                  >
                    Assign Code
                  </button>
                </div>
                {codeMessage && <p className="mt-1 text-xs text-green-600">{codeMessage}</p>}
              </div>
            </div>

            {/* Select Unit */}
            {!servicePage && Boolean(settings.itemsUnit) && (
              <div>
                {(baseUnit !== "NONE" || secondaryUnit !== "NONE") && (
                  <div className="mb-3 p-3 rounded bg-[#f0f7ff] border border-[#47698c]">
                    <div className="text-xs text-[#666] font-medium mb-1">SELECTED UNITS</div>
                    <div className="flex gap-3">
                      {baseUnit !== "NONE" && (
                        <span className="inline-block rounded-full bg-[#47698c] text-white px-3 py-1 text-xs font-medium">
                          Base: {baseUnit}
                        </span>
                      )}
                      {secondaryUnit !== "NONE" && (
                        <span className="inline-block rounded-full bg-[#999] text-white px-3 py-1 text-xs font-medium">
                          Secondary: {secondaryUnit}
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowUnitModal(true)}
                  className="w-full rounded bg-[#47698c] text-white px-4 py-2 font-medium text-sm hover:bg-[#47698c]"
                >
                  Select Unit
                </button>
              </div>
            )}

            {/* Pricing/Stock Tabs */}
            {(Boolean(settings.itemDescription) ||
              Boolean(settings.itemMrp) ||
              Boolean(settings.serialNumberTracking) ||
              Boolean(settings.batchNumber) ||
              Boolean(settings.expiryDate) ||
              Boolean(settings.manufacturingDate) ||
              Boolean(settings.modelNumber) ||
              Boolean(settings.itemSize) ||
              activeItemFields.length > 0) && (
              <div className="grid grid-cols-1 gap-3 rounded border border-[#dce2ea] p-4 sm:grid-cols-2">
                {Boolean(settings.itemDescription) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.itemDescriptionText || "Description")}
                    <input
                      value={itemExtraValues.description || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                      placeholder={String(settings.itemDescriptionText || "Description")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.itemMrp) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.itemMrpName || "MRP")}
                    <input
                      type="number"
                      min="0"
                      value={itemExtraValues.mrp || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({ ...current, mrp: event.target.value }))
                      }
                      placeholder={String(settings.itemMrpName || "MRP")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.serialNumberTracking) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.serialNumberFieldName || "Serial No.")}
                    <input
                      value={itemExtraValues.serialNumber || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          serialNumber: event.target.value,
                        }))
                      }
                      placeholder={String(settings.serialNumberFieldName || "Serial No.")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.batchNumber) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.batchNumberFieldName || "Batch No.")}
                    <input
                      value={itemExtraValues.batchNumber || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          batchNumber: event.target.value,
                        }))
                      }
                      placeholder={String(settings.batchNumberFieldName || "Batch No.")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.expiryDate) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.expiryDateFieldName || "Exp. Date")}
                    <input
                      type="date"
                      value={itemExtraValues.expiryDate || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          expiryDate: event.target.value,
                        }))
                      }
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.manufacturingDate) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.manufacturingDateFieldName || "Mfg. Date")}
                    <input
                      type="date"
                      value={itemExtraValues.manufacturingDate || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          manufacturingDate: event.target.value,
                        }))
                      }
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.modelNumber) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.modelNumberFieldName || "Model No.")}
                    <input
                      value={itemExtraValues.modelNumber || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({
                          ...current,
                          modelNumber: event.target.value,
                        }))
                      }
                      placeholder={String(settings.modelNumberFieldName || "Model No.")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {Boolean(settings.itemSize) && (
                  <label className="text-xs font-medium text-[#6285a8]">
                    {String(settings.itemSizeFieldName || "Size")}
                    <input
                      value={itemExtraValues.size || ""}
                      onChange={(event) =>
                        setItemExtraValues((current) => ({ ...current, size: event.target.value }))
                      }
                      placeholder={String(settings.itemSizeFieldName || "Size")}
                      className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                    />
                  </label>
                )}
                {activeItemFields.map((field) => {
                  const fieldIndex = configuredItemFields.indexOf(field);
                  return (
                    <label
                      key={`${field.name}-${fieldIndex}`}
                      className="text-xs font-medium text-[#6285a8]"
                    >
                      {field.name}
                      <input
                        value={customFieldValues[String(fieldIndex)] || ""}
                        onChange={(event) =>
                          setCustomFieldValues((current) => ({
                            ...current,
                            [String(fieldIndex)]: event.target.value,
                          }))
                        }
                        placeholder={field.name}
                        className="mt-1 h-9 w-full rounded border border-[#ddd] px-3 text-sm"
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <div className="border-b border-[#dce2ea]">
              <div className="flex gap-8">
                <button
                  type="button"
                  onClick={() => setPricingTab("pricing")}
                  className={`pb-3 text-sm font-medium ${
                    pricingTab === "pricing"
                      ? servicePage && itemType === "service"
                        ? "border-b-2 border-rose-500 text-rose-500"
                        : "text-[#47698c] border-b-2 border-[#47698c]"
                      : "text-[#999]"
                  }`}
                >
                  Pricing
                </button>
                {itemType !== "service" && settings.stockMaintenance !== false && (
                  <button
                    type="button"
                    onClick={() => setPricingTab("stock")}
                    className={`pb-3 text-sm font-medium ${
                      pricingTab === "stock"
                        ? "text-[#47698c] border-b-2 border-[#47698c]"
                        : "text-[#999]"
                    }`}
                  >
                    Stock
                  </button>
                )}
              </div>
            </div>

            {/* Pricing Tab Content */}
            {pricingTab === "pricing" && (
              <div className="space-y-6">
                {/* Sale Price Section */}
                <div
                  className={
                    servicePage && itemType === "service"
                      ? "rounded border border-slate-200 bg-slate-50 p-6"
                      : ""
                  }
                >
                  <h3 className="mb-4 text-sm font-medium text-[#333]">
                    Sale Price <span className="text-red-500">*</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <input
                      type="number"
                      required
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value)}
                      placeholder="Sale Price"
                      className="rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                    />
                    {settings.itemWiseTax !== false && (
                      <CustomSelect
                        value={saleTaxType}
                        onChange={(e) => setSaleTaxType(e.target.value)}
                        className="rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                      >
                        <option value="without-tax">Without Tax</option>
                        <option value="with-tax">With Tax</option>
                      </CustomSelect>
                    )}
                  </div>
                  {settings.itemWiseDiscount !== false && (
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="text"
                        value={discountOnSalePrice}
                        onChange={(e) => setDiscountOnSalePrice(e.target.value)}
                        placeholder="Disc. On Sale Price"
                        className="rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                      />
                      <CustomSelect
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value)}
                        className="rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                      >
                        <option value="percentage">Percentage</option>
                        <option value="amount">Amount</option>
                      </CustomSelect>
                    </div>
                  )}
                  {Boolean(settings.wholesalePrice) && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setWholesalePrices((current) => [
                            ...current,
                            { minQuantity: "", price: "" },
                          ])
                        }
                        className="mt-3 text-sm text-[#47698c] font-medium hover:text-[#47698c]"
                      >
                        + Add Wholesale Price
                      </button>
                      {wholesalePrices.map((tier, index) => (
                        <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-3" key={index}>
                          <input
                            type="number"
                            min="1"
                            value={tier.minQuantity}
                            onChange={(e) =>
                              setWholesalePrices((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, minQuantity: e.target.value }
                                    : row,
                                ),
                              )
                            }
                            placeholder="Min. quantity"
                            className="rounded border border-[#ddd] px-3 py-2 text-sm outline-none focus:border-[#47698c]"
                          />
                          <input
                            type="number"
                            min="0"
                            value={tier.price}
                            onChange={(e) =>
                              setWholesalePrices((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index ? { ...row, price: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Wholesale price"
                            className="rounded border border-[#ddd] px-3 py-2 text-sm outline-none focus:border-[#47698c]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setWholesalePrices((current) =>
                                current.filter((_, rowIndex) => rowIndex !== index),
                              )
                            }
                            className="text-sm text-red-600"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                {/* Purchase Price and Taxes */}
                {itemType === "service" ? (
                  <div className="rounded border border-slate-200 bg-slate-50 p-6">
                    <h3 className="mb-4 text-sm font-medium text-[#333]">Taxes</h3>
                    <CustomSelect
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="w-full max-w-[230px] rounded border border-[#ddd] bg-white px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                    >
                      <option value="none">None</option>
                      <option value="0">0%</option>
                      <option value="5">5%</option>
                      <option value="12">12%</option>
                      <option value="18">18%</option>
                      <option value="28">28%</option>
                    </CustomSelect>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <h3 className="mb-4 text-sm font-medium text-[#333]">
                        Purchase Price <span className="text-red-500">*</span>
                      </h3>
                      <div className="space-y-3">
                        <input
                          type="number"
                          required
                          value={purchasePrice}
                          onChange={(e) => setPurchasePrice(e.target.value)}
                          placeholder="Purchase Price"
                          className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                        />
                        <CustomSelect
                          value={purchaseTaxType}
                          onChange={(e) => setPurchaseTaxType(e.target.value)}
                          className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                        >
                          <option value="without-tax">Without Tax</option>
                          <option value="with-tax">With Tax</option>
                        </CustomSelect>
                      </div>
                    </div>
                    <div>
                      <h3 className="mb-4 text-sm font-medium text-[#333]">Taxes</h3>
                      <CustomSelect
                        value={taxRate}
                        onChange={(e) => setTaxRate(e.target.value)}
                        className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                      >
                        <option value="none">None</option>
                        <option value="0">0%</option>
                        <option value="5">5%</option>
                        <option value="12">12%</option>
                        <option value="18">18%</option>
                        <option value="28">28%</option>
                      </CustomSelect>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Stock Tab Content */}
            {pricingTab === "stock" && (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-4 text-sm font-medium text-[#333]">Stock</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm text-[#666]">Opening Quantity</label>
                      <input
                        type="number"
                        value={openingQuantity}
                        onChange={(e) => setOpeningQuantity(e.target.value)}
                        placeholder="Opening Quantity"
                        className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm text-[#666]">As Of Date</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={stockAsOfDate}
                          onChange={(e) => setStockAsOfDate(e.target.value)}
                          className="flex-1 rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                        />
                        {/* <button type="button" className="text-[#999] hover:text-[#333]">
                            <Calendar size={16} />
                          </button> */}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-2 block text-sm text-[#666]">
                      At Price <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={stockAtPrice}
                      onChange={(e) => setStockAtPrice(e.target.value)}
                      placeholder="At Price"
                      className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-[#666]">Min Stock To Maintain</label>
                    <input
                      type="number"
                      value={minimumStock}
                      onChange={(e) => setMinimumStock(e.target.value)}
                      placeholder="Min Stock To Maintain"
                      className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-[#666]">Location</label>
                  <input
                    type="text"
                    value={stockLocation}
                    onChange={(e) => setStockLocation(e.target.value)}
                    placeholder="Location"
                    className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-[#dce2ea] bg-white px-6 py-4">
          <div className="w-full">
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {error}
              </p>
            )}
            <div className="flex justify-end">
              {servicePage && (
                <button
                  type="button"
                  onClick={() => void handleSave(true)}
                  disabled={saving || !canSave}
                  className="mr-3 rounded border border-slate-200 px-5 py-2 text-sm font-medium text-slate-500 disabled:opacity-50"
                >
                  Save &amp; New
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !canSave}
                className="rounded bg-[#47698c] px-8 py-2 text-sm font-medium text-white transition-colors hover:bg-[#006fd6] disabled:cursor-not-allowed disabled:bg-[#a5a5a5] disabled:hover:bg-[#a5a5a5]"
              >
                {saving ? "Saving..." : itemToEdit ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Select Unit Modal */}
      {showHsnLookup && (
        <div
          className="fixed inset-0 z-[13000] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowHsnLookup(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Search HSN"
            className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#333]">Search HSN</h3>
            <p className="mt-1 text-sm text-slate-500">
              Choose an HSN used in this business or enter a new code.
            </p>
            <input
              autoFocus
              value={hsnSearch}
              onChange={(event) => setHsnSearch(event.target.value)}
              placeholder="HSN code"
              className="mt-4 w-full rounded border-2 border-[#47698c] px-3 py-2 text-sm outline-none"
            />
            <div className="mt-3 max-h-44 overflow-y-auto rounded border border-slate-100">
              {knownHsns
                .filter((code) => code.includes(hsnSearch.trim()))
                .map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setItemHsn(code);
                      setShowHsnLookup(false);
                    }}
                    className="block w-full border-b px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    {code}
                  </button>
                ))}
              {!knownHsns.filter((code) => code.includes(hsnSearch.trim())).length && (
                <p className="px-3 py-3 text-sm text-slate-400">No saved HSN codes found.</p>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHsnLookup(false)}
                className="rounded border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setItemHsn(hsnSearch.trim());
                  setShowHsnLookup(false);
                }}
                disabled={!hsnSearch.trim()}
                className="rounded bg-[#47698c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Use HSN
              </button>
            </div>
          </section>
        </div>
      )}
      {showUnitModal && (
        <div
          className="fixed inset-0 z-[13000] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowUnitModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce2ea] px-6 py-4">
              <h3 className="text-base font-semibold text-[#333]">Select Unit</h3>
              <button
                type="button"
                onClick={() => setShowUnitModal(false)}
                className="text-[#999] hover:text-[#333]"
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-6 py-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#47698c]">BASE UNIT</label>
                <CustomSelect
                  value={baseUnit}
                  onChange={(e) => setBaseUnit(e.target.value)}
                  className="w-full rounded border-2 border-[#47698c] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.title}>
                      {unit.title} ({String(unit.payload.shortName || unit.title)})
                    </option>
                  ))}
                </CustomSelect>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-[#999]">SECONDARY UNIT</label>
                <CustomSelect
                  value={secondaryUnit}
                  onChange={(e) => setSecondaryUnit(e.target.value)}
                  className="w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#333] outline-none focus:border-[#47698c]"
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.title}>
                      {unit.title} ({String(unit.payload.shortName || unit.title)})
                    </option>
                  ))}
                </CustomSelect>
              </div>
              {baseUnit !== "NONE" && secondaryUnit !== "NONE" && (
                <div className="border-t border-slate-200 pt-4">
                  <label className="mb-2 block text-sm font-semibold text-slate-700">Conversion Rate</label>
                  <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    <span>1 {unitLabel(units.find((unit) => unit.title === baseUnit) || { id: baseUnit, title: baseUnit, payload: {}, status: "ACTIVE" })} =</span>
                    <input type="number" min="0.000001" step="any" value={unitConversionRate} onChange={(event) => setUnitConversionRate(event.target.value)} className="h-9 w-28 rounded-md border border-slate-300 bg-white px-2 text-slate-900 outline-none focus:border-[#47698c]" aria-label="Conversion rate" />
                    <span>{unitLabel(units.find((unit) => unit.title === secondaryUnit) || { id: secondaryUnit, title: secondaryUnit, payload: {}, status: "ACTIVE" })}</span>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={handleSaveUnits}
                className="w-full rounded bg-[#47698c] text-white px-6 py-2 font-bold text-sm hover:bg-[#47698c] transition-colors"
              >
                SAVE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showAddCategoryModal && (
        <div
          className="fixed inset-0 z-[13000] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowAddCategoryModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-lg bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce2ea] px-6 py-4">
              <h3 className="text-base font-semibold text-[#333]">Add Category</h3>
              <button
                type="button"
                onClick={() => setShowAddCategoryModal(false)}
                className="text-[#999] hover:text-[#333]"
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-6 py-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm text-[#666]">Enter Category Name</label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleAddCategory()}
                  placeholder="e.g., Grocery"
                  autoFocus
                  className="w-full rounded border-2 border-[#47698c] px-4 py-3 text-sm text-[#333] outline-none focus:border-[#47698c]"
                />
              </div>
              <button
                onClick={handleAddCategory}
                className="w-full rounded-full bg-[#e9274b] text-white px-6 py-3 font-bold text-sm hover:bg-[#d41642] transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
