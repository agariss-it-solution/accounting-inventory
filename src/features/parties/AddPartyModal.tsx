"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X, Info, UserRound, MapPin, SlidersHorizontal, Wallet } from "lucide-react";
import { isValidOptionalPhoneNumber, normalizePhoneNumber } from "@/lib/phoneNumber";
import { useBusinessName } from "@/context/BusinessContext";

export interface PartyData {
  name: string;
  gstin: string;
  phone: string;
  gstType?: string;
  state?: string;
  email?: string;
  billingAddress?: string;
  shippingAddress?: string;
  openingBalance?: number;
  balanceAsOfDate?: string;
  creditLimit?: "no-limit" | "custom";
  customCreditLimit?: number;
  additionalFields?: Record<string, unknown>;
  groupName?: string;
  inactive?: boolean;
  loyaltyPoints?: number;
}

interface AddPartyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (partyData: PartyData, partyId?: string, saveAndNew?: boolean) => Promise<void>;
  isBusy: boolean;
  businessReady?: boolean;
  partyToEdit?: { id: string; title: string; payload: Record<string, unknown> } | null;
}

export default function AddPartyModal({
  isOpen,
  onClose,
  onSave,
  isBusy,
  businessReady = true,
  partyToEdit,
}: AddPartyModalProps) {
  const { settings, updateSettings, businessId } = useBusinessName();
  const configuredPartyFields = (Array.isArray(settings.partyAdditionalFields) ? settings.partyAdditionalFields : []) as { name?: string; enabled?: boolean; dateFormat?: string; showInPrint?: boolean }[];
  const settingsIdRef = useRef<string | null>(null);
  const settingsSaveQueue = useRef<Promise<void>>(Promise.resolve());

  async function savePartyFieldSettings(nextFields: typeof configuredPartyFields) {
    updateSettings({ ...settings, partyAdditionalFields: nextFields });
    if (!businessId) return;
    settingsSaveQueue.current = settingsSaveQueue.current.then(async () => {
      if (!settingsIdRef.current) {
        const current = await fetch(`/api/v1/settings?businessId=${encodeURIComponent(businessId)}`);
        const currentResult = await current.json();
        if (!current.ok) throw new Error(currentResult.error || "Could not load settings.");
        const record = (Array.isArray(currentResult.data) ? currentResult.data : []).find((item: { title?: string }) => item.title === "Business Settings");
        if (record?.id) settingsIdRef.current = String(record.id);
      }
      const body = { businessId, title: "Business Settings", payload: { ...settings, partyAdditionalFields: nextFields } };
      const response = settingsIdRef.current
        ? await fetch(`/api/v1/settings/${encodeURIComponent(settingsIdRef.current)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch("/api/v1/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, firmId: null }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save additional fields.");
      if (result.data?.id) settingsIdRef.current = String(result.data.id);
    }).catch((cause) => {
      console.error("Could not save party additional field settings", cause);
    });
    await settingsSaveQueue.current;
  }

  function updatePartyField(index: number, patch: Partial<(typeof configuredPartyFields)[number]>) {
    const next = Array.from({ length: 4 }, (_, fieldIndex) => ({
      name: configuredPartyFields[fieldIndex]?.name || "",
      enabled: Boolean(configuredPartyFields[fieldIndex]?.enabled),
      dateFormat: configuredPartyFields[fieldIndex]?.dateFormat || "dd/mm/yy",
      showInPrint: Boolean(configuredPartyFields[fieldIndex]?.showInPrint),
    }));
    next[index] = { ...next[index], ...patch };
    void savePartyFieldSettings(next);
  }
  const [data, setData] = useState<PartyData>({
    name: "",
    gstin: "",
    phone: "",
    gstType: "Unregistered/Consumer",
    state: "",
    email: "",
    billingAddress: "",
    shippingAddress: "",
    openingBalance: 0,
    balanceAsOfDate: new Date().toISOString().split("T")[0],
    creditLimit: "no-limit",
    customCreditLimit: 0,
    additionalFields: {},
  });

  const [error, setError] = useState("");
  const [showShippingAddress, setShowShippingAddress] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const overlay = overlayRef.current;
    if (!overlay) return;

    // iOS Safari can still scroll the document with overflow:hidden alone.
    // Freeze the viewport at its current position until the form closes.
    const root = document.documentElement;
    const body = document.body;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const oldTop = body.style.getPropertyValue("--party-scroll-top");
    const oldLeft = body.style.getPropertyValue("--party-scroll-left");
    body.style.setProperty("--party-scroll-top", `${-scrollY}px`);
    body.style.setProperty("--party-scroll-left", `${-scrollX}px`);
    root.classList.add("party-modal-scroll-locked");

    let lastTouchY = 0;
    const onTouchStart = (event: TouchEvent) => {
      lastTouchY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const y = event.touches[0].clientY;
      const delta = y - lastTouchY;
      lastTouchY = y;
      const target = event.target instanceof Element ? event.target : null;

      // CustomSelect renders its menu in a portal outside the overlay.
      const menu = target?.closest(".vf-custom-select-menu");
      const ownsMenu = menu && Array.from(overlay.querySelectorAll("[aria-controls]"))
        .some((trigger) => trigger.getAttribute("aria-controls") === menu.id);
      const boundary = target && overlay.contains(target) ? overlay : ownsMenu ? menu : null;

      if (boundary && delta !== 0) {
        for (let element = target; element && element !== boundary; element = element.parentElement) {
          const overflow = window.getComputedStyle(element).overflowY;
          if (!/auto|scroll/.test(overflow) || element.scrollHeight <= element.clientHeight) continue;
          const canScrollUp = delta > 0 && element.scrollTop > 0;
          const canScrollDown = delta < 0 && element.scrollTop + element.clientHeight < element.scrollHeight - 1;
          if (canScrollUp || canScrollDown) return;
        }
      }

      // Block swipes on the backdrop, header/footer, and past scroll edges.
      if (event.cancelable) event.preventDefault();
    };

    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    document.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    return () => {
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      root.classList.remove("party-modal-scroll-locked");
      if (oldTop) body.style.setProperty("--party-scroll-top", oldTop);
      else body.style.removeProperty("--party-scroll-top");
      if (oldLeft) body.style.setProperty("--party-scroll-left", oldLeft);
      else body.style.removeProperty("--party-scroll-left");
      window.scrollTo(scrollX, scrollY);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (!partyToEdit) {
      setData({ name: "", gstin: "", phone: "", gstType: "Unregistered/Consumer", state: "", email: "", billingAddress: "", shippingAddress: "", openingBalance: 0, balanceAsOfDate: new Date().toISOString().split("T")[0], creditLimit: "no-limit", customCreditLimit: 0, additionalFields: {}, groupName: "", inactive: false, loyaltyPoints: 0 });
      setShowShippingAddress(Boolean(settings.shippingAddress));
      return;
    }
    const payload = partyToEdit.payload;
    setData({ name: partyToEdit.title, gstin: String(payload.gstin || ""), phone: normalizePhoneNumber(payload.phone), gstType: String(payload.gstType || "Unregistered/Consumer"), state: String(payload.state || ""), email: String(payload.email || ""), billingAddress: String(payload.billingAddress || ""), shippingAddress: String(payload.shippingAddress || ""), openingBalance: Number(payload.openingBalance) || 0, balanceAsOfDate: String(payload.balanceAsOfDate || new Date().toISOString().split("T")[0]), creditLimit: payload.creditLimit === "custom" ? "custom" : "no-limit", customCreditLimit: Number(payload.customCreditLimit) || 0, additionalFields: (payload.additionalFields && typeof payload.additionalFields === "object" ? payload.additionalFields : {}) as Record<string, unknown>, groupName: String(payload.groupName || ""), inactive: Boolean(payload.inactive), loyaltyPoints: Number(payload.loyaltyPoints) || 0 });
    setShowShippingAddress(Boolean(settings.shippingAddress || payload.shippingAddress));
  }, [isOpen, partyToEdit, settings.shippingAddress]);

  if (!isOpen) return null;

  async function handleSave(saveAndNew: boolean) {
    setError("");
    if (!data.name.trim()) {
      setError("Party Name is required");
      return;
    }
    if (!isValidOptionalPhoneNumber(data.phone)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    try {
      await onSave(data, partyToEdit?.id, saveAndNew);
      if (saveAndNew) {
        setData({
          name: "",
          gstin: "",
          phone: "",
          gstType: "Unregistered/Consumer",
          state: "",
          email: "",
          billingAddress: "",
          shippingAddress: "",
          openingBalance: 0,
          balanceAsOfDate: new Date().toISOString().split("T")[0],
          creditLimit: "no-limit",
          customCreditLimit: 0,
          additionalFields: {},
          groupName: "",
        });
      } else {
        onClose();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save party");
    }
  }

  return (
    <div
      ref={overlayRef}
      data-party-modal-open
      className="fixed inset-0 z-[10000] flex items-center justify-center overflow-hidden overscroll-none bg-black/40 p-2 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-[1200px] max-h-[calc(100dvh-16px)] flex-col overflow-hidden rounded-lg border border-[#eadcc8] bg-[#f4f0e7] shadow-2xl sm:max-h-[94vh]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eadcc8] bg-white px-6 py-4 sm:px-7">
          <h2 className="m-0 text-lg font-semibold text-[#183d39]">{partyToEdit ? "Edit Party" : "Add Party"}</h2>
          <div className="flex items-center gap-2">
            {/* <button className="grid h-8 w-8 place-items-center rounded-full text-[#718078] hover:bg-[#f1f5f9]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button> */}
            <button
              onClick={onClose}
              aria-label="Close party form"
              className="grid h-9 w-9 place-items-center rounded-xl text-xl text-[#718078] transition hover:bg-[#f4f0e7] hover:text-[#183d39]"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#f4f0e7] p-2.5 sm:p-3">
          {!businessReady ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12">
              <div className="rounded-md border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-700">
                Loading business information...
              </div>
              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 max-w-sm text-center">
                  {error}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[1fr_1.08fr_.9fr]">
                <section className="rounded-md border border-[#eadcc8] bg-white p-5">
                  <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#183d39]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#e8f2ed] text-[#155e52]"><UserRound size={15} strokeWidth={2.2} aria-hidden="true" /></span>Party details</h3>
                  <div className="space-y-3">
                    <label className="block text-[13px] font-medium text-[#29443f]">Party Name *<input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="Party Name *" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                    <label className="block text-[13px] font-medium text-[#29443f]">GSTIN<input value={data.gstin} onChange={(e) => setData({ ...data, gstin: e.target.value })} placeholder="GSTIN" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                    <label className="block text-[13px] font-medium text-[#29443f]">Phone Number<input type="tel" inputMode="numeric" maxLength={10} value={data.phone} onChange={(e) => setData({ ...data, phone: normalizePhoneNumber(e.target.value) })} placeholder="Phone Number" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                    <label className="block text-[13px] font-medium text-[#29443f]">GST Type<CustomSelect value={data.gstType} onChange={(e) => setData({ ...data, gstType: e.target.value })} className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] bg-white px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10"><option>Unregistered/Consumer</option><option>Registered</option><option>Composition</option></CustomSelect></label>
                    <label className="block text-[13px] font-medium text-[#29443f]">State<CustomSelect value={data.state} onChange={(e) => setData({ ...data, state: e.target.value })} className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] bg-white px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10"><option value="">Select State</option>{["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"].map((state) => <option key={state}>{state}</option>)}</CustomSelect></label>
                    <label className="block text-[13px] font-medium text-[#29443f]">Email ID<input type="email" value={data.email} onChange={(e) => setData({ ...data, email: e.target.value })} placeholder="Email ID" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                    {Boolean(settings.partyGrouping) && <label className="block text-[13px] font-medium text-[#29443f]">Party Group<input value={String(data.groupName || "")} onChange={(e) => setData({ ...data, groupName: e.target.value })} placeholder="Enter party group" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>}
                    {Boolean(settings.managePartyStatus) && <label className="flex items-center gap-2 pt-1 text-sm text-[#29443f]"><input type="checkbox" checked={Boolean(data.inactive)} onChange={(event) => setData({ ...data, inactive: event.target.checked })} className="h-4 w-4 accent-[#155e52]" />Mark this party inactive</label>}
                  </div>
                </section>
                <div className="flex flex-col gap-4">
                  <section className="rounded-md border border-[#eadcc8] bg-white p-5">
                    <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#183d39]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#e8f2ed] text-[#155e52]"><MapPin size={15} strokeWidth={2.2} aria-hidden="true" /></span>Address</h3>
                    <label className="mb-4 block text-[13px] font-medium text-[#29443f]">Billing Address<textarea value={data.billingAddress} onChange={(e) => setData({ ...data, billingAddress: e.target.value })} placeholder="Billing Address" rows={4} className="mt-1.5 w-full resize-y rounded-md border border-[#eadcc8] px-3 py-2.5 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                    {showShippingAddress && <label className="block text-[13px] font-medium text-[#29443f]">Shipping Address<textarea value={data.shippingAddress} onChange={(e) => setData({ ...data, shippingAddress: e.target.value })} placeholder="Shipping Address" rows={4} className="mt-1.5 w-full resize-y rounded-md border border-[#eadcc8] px-3 py-2.5 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>}
                  </section>
                  <section className="flex-1 rounded-md border border-[#eadcc8] bg-white p-5">
                    <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#183d39]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#e8f2ed] text-[#155e52]"><SlidersHorizontal size={15} strokeWidth={2.2} aria-hidden="true" /></span>Additional Fields</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {Array.from({ length: 4 }, (_, index) => {
                        const field = configuredPartyFields[index] || { name: "", enabled: false, dateFormat: "dd/mm/yy" };
                        const enabled = Boolean(field.enabled);
                        const hasName = Boolean(field.name?.trim());
                        return <div key={index} className="min-w-0">
                          <label className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-[#29443f]"><input aria-label={`Enable additional field ${index + 1}`} type="checkbox" checked={enabled} onChange={(event) => updatePartyField(index, { enabled: event.target.checked })} className="h-4 w-4 accent-[#155e52]" />{field.name || `Additional Field ${index + 1}`}</label>
                          <input aria-label={`Additional Field ${index + 1} Name`} type="text" value={field.name || ""} disabled={!enabled} onChange={(event) => updatePartyField(index, { name: event.target.value })} placeholder={`Additional Field ${index + 1} Name`} className="h-9 w-full rounded-md border border-[#eadcc8] px-2.5 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10 disabled:bg-[#fbf8f2]" />
                          {index === 3 && <CustomSelect aria-label="Additional date field format" value={field.dateFormat || "dd/mm/yy"} disabled={!enabled} onChange={(event) => updatePartyField(index, { dateFormat: event.target.value })} className="mt-2 h-9 w-full rounded-md border border-[#eadcc8] bg-white px-2 text-[13px] disabled:bg-[#fbf8f2]"><option>dd/mm/yy</option><option>dd/mm/yyyy</option><option>mm/dd/yyyy</option><option>yyyy-mm-dd</option></CustomSelect>}
                          {enabled && hasName && <><input aria-label={`Value for ${field.name}`} type="text" value={String(data.additionalFields?.[String(index)] ?? "")} onChange={(event) => setData((current) => ({ ...current, additionalFields: { ...(current.additionalFields || {}), [String(index)]: event.target.value } }))} placeholder={`Enter Value for ${field.name}`} className="mt-2 h-9 w-full rounded-md border border-[#eadcc8] px-2.5 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /><button type="button" role="switch" aria-checked={Boolean(field.showInPrint)} aria-label={`Show ${field.name} in print`} onClick={() => updatePartyField(index, { showInPrint: !field.showInPrint })} className="mt-2 inline-flex items-center gap-2 text-[13px] text-[#29443f]"><span>Show In Print</span><span className={`relative h-4 w-9 rounded-full transition-colors ${field.showInPrint ? "bg-[#176b5d]" : "bg-[#cbd5e1]"}`}><span className={`absolute top-[-2px] h-5 w-5 rounded-full border border-[#cbd5e1] bg-white shadow transition-all ${field.showInPrint ? "left-4" : "left-0"}`} /></span></button></>}
                        </div>;
                      })}
                    </div>
                  </section>
                </div>
                <section className="rounded-md border border-[#eadcc8] bg-white p-5">
                  <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#183d39]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#e8f2ed] text-[#155e52]"><Wallet size={15} strokeWidth={2.2} aria-hidden="true" /></span>Credit &amp; Balance</h3>
                  <label className="mb-4 block text-[13px] font-medium text-[#29443f]">Opening Balance<input type="number" value={data.openingBalance} onChange={(e) => setData({ ...data, openingBalance: parseFloat(e.target.value) || 0 })} placeholder="Opening Balance" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                  <label className="mb-5 block text-[13px] font-medium text-[#29443f]">As Of Date<input type="date" value={data.balanceAsOfDate} onChange={(e) => setData({ ...data, balanceAsOfDate: e.target.value })} className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>
                  <div className="mb-4"><label className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#29443f]">Credit Limit <Info size={14} className="text-[#718078]" /></label><div className="flex flex-wrap gap-4"><label className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" name="creditLimit" className="accent-[#155e52]" checked={data.creditLimit === "no-limit"} onChange={() => setData({ ...data, creditLimit: "no-limit" })} />No Limit</label><label className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" name="creditLimit" className="accent-[#155e52]" checked={data.creditLimit === "custom"} onChange={() => setData({ ...data, creditLimit: "custom" })} />Custom Limit</label></div></div>
                  {data.creditLimit === "custom" && <label className="block text-[13px] font-medium text-[#29443f]">Custom Credit Limit<input type="number" value={data.customCreditLimit} onChange={(e) => setData({ ...data, customCreditLimit: parseFloat(e.target.value) || 0 })} placeholder="Enter custom credit limit" className="mt-1.5 h-10 w-full rounded-md border border-[#eadcc8] px-3 text-sm outline-none focus:border-[#155e52] focus:ring-2 focus:ring-[#155e52]/10" /></label>}
                </section>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#eadcc8] bg-white px-6 py-4 sm:px-7">
          <button onClick={onClose} className="mr-auto rounded-md border border-[#eadcc8] bg-white px-5 py-2.5 text-sm font-medium text-[#29443f] hover:bg-[#fbf8f2]">Cancel</button>
          <button
            onClick={() => handleSave(true)}
            disabled={isBusy || !businessReady}
            className="rounded-md border border-[#155e52] bg-white px-6 py-2.5 text-sm font-semibold text-[#155e52] hover:bg-[#edf5f1] disabled:opacity-60"
          >
            {isBusy ? "Saving..." : "Save & New"}
          </button>
          <button
            onClick={() => handleSave(false)}
            disabled={isBusy || !businessReady}
            className="rounded-md bg-[#155e52] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#104b42] disabled:opacity-60"
          >
            {isBusy ? "Saving..." : partyToEdit ? "Update" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
