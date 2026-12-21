"use client";

import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useRef,
  useCallback,
} from "react";

interface BusinessContextType {
  businessName: string;
  setBusinessName: (name: string) => void;
  loading: boolean;
  businessId: string;
  firmId: string;
  isSuperAdmin: boolean;
  subscription: { status: string; planName: string; expiresAt: string; durationDays: number; isTrial: boolean; isReadOnly: boolean } | null;
  settings: Record<string, unknown>;
  updateSettings: (settings: Record<string, unknown>) => void;
}

const defaultSettings: Record<string, unknown> = {
  currency: "INR",
  decimalPlaces: 2,
  gstinNumber: true,
  stopSaleOnNegativeStock: false,
  blockNewItems: false,
  blockNewParties: false,
  estimateQuotation: true,
  proformaInvoice: true,
  salePurchaseOrder: true,
  deliveryChallan: true,
  deliveryChallanReturns: true,
  deliveryChallanPrintAmount: false,
  multiFirm: false,
  selectedFirmId: "",
  autoBackup: false,
  auditTrail: true,
  godownManagement: false,
};

const BusinessContext = createContext<BusinessContextType | undefined>(undefined);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [businessName, setBusinessNameState] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [firmId, setFirmId] = useState("");
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [subscription, setSubscription] = useState<BusinessContextType["subscription"]>(null);
  const [defaultFirmId, setDefaultFirmId] = useState("");
  const [settings, setSettings] = useState<Record<string, unknown>>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const nameChangedDuringLoad = useRef(false);

  useEffect(() => {
    // Fetch the business name from the database on mount
    async function loadBusinessName() {
      try {
        const response = await fetch("/api/v1/businesses?minimal=1");
        const data = await response.json();
        setIsSuperAdmin(Boolean(data.isSuperAdmin));
        const business = data.data?.[0];
        if (business?.name && !nameChangedDuringLoad.current) {
          setBusinessNameState(business.name);
          setBusinessId(business.id);
          const subscriptionResponse = await fetch(
            `/api/v1/subscription?businessId=${encodeURIComponent(business.id)}`,
          );
          const subscriptionResult = await subscriptionResponse.json();
          if (subscriptionResponse.ok && subscriptionResult.data) {
            setSubscription({
              status: subscriptionResult.data.status,
              planName: subscriptionResult.data.plan?.name || "No plan",
              expiresAt: subscriptionResult.data.expiresAt,
              durationDays: subscriptionResult.data.plan?.durationDays || 14,
              isTrial: Boolean(subscriptionResult.data.isTrial || subscriptionResult.data.status === "TRIAL" || subscriptionResult.data.plan?.name === "Free Trial"),
              isReadOnly: Boolean(subscriptionResult.data.isReadOnly) && !data.isSuperAdmin,
            });
          }
          const settingsResponse = await fetch(
            `/api/v1/settings?businessId=${encodeURIComponent(business.id)}`,
          );
          const settingsResult = await settingsResponse.json();
          const savedSettings =
            (Array.isArray(settingsResult.data) ? settingsResult.data : []).find(
              (row: { title?: string }) => row.title === "Business Settings",
            )?.payload || {};
          const firms = business.firms || [];
          const defaultFirm = firms[0]?.id || business.id;
          const nextSettings = {
            ...defaultSettings,
            ...savedSettings,
            multiFirm: false,
            selectedFirmId: defaultFirm,
          };
          setSettings(nextSettings);
          setDefaultFirmId(defaultFirm);
          setFirmId(defaultFirm);
          document.cookie = `vyaparflow-expense-business=${encodeURIComponent(JSON.stringify({ id: business.id, name: business.name, firms: [{ id: defaultFirm, name: business.name }] }))}; Path=/; SameSite=Lax`;
        } else if (business?.id) {
          setBusinessId(business.id);
          const subscriptionResponse = await fetch(
            `/api/v1/subscription?businessId=${encodeURIComponent(business.id)}`,
          );
          const subscriptionResult = await subscriptionResponse.json();
          if (subscriptionResponse.ok && subscriptionResult.data) {
            setSubscription({
              status: subscriptionResult.data.status,
              planName: subscriptionResult.data.plan?.name || "No plan",
              expiresAt: subscriptionResult.data.expiresAt,
              durationDays: subscriptionResult.data.plan?.durationDays || 14,
              isTrial: Boolean(subscriptionResult.data.isTrial || subscriptionResult.data.status === "TRIAL" || subscriptionResult.data.plan?.name === "Free Trial"),
              isReadOnly: Boolean(subscriptionResult.data.isReadOnly) && !data.isSuperAdmin,
            });
          }
          const defaultFirm = business.firms?.[0]?.id || business.id;
          setDefaultFirmId(defaultFirm);
          setFirmId(defaultFirm);
          document.cookie = `vyaparflow-expense-business=${encodeURIComponent(JSON.stringify({ id: business.id, name: business.name, firms: [{ id: defaultFirm, name: business.name }] }))}; Path=/; SameSite=Lax`;
        }
      } catch (error) {
        console.error("Failed to load business name:", error);
      } finally {
        setLoading(false);
      }
    }

    loadBusinessName();
  }, []);

  async function setBusinessName(name: string) {
    nameChangedDuringLoad.current = true;
    setBusinessNameState(name);
    // Update the business name in the database
    try {
      if (!businessId) {
        console.error("Business ID not available");
        return;
      }
      await fetch("/api/v1/businesses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, name }),
      });
    } catch (error) {
      console.error("Failed to update business name:", error);
    }
  }

  const updateSettings = useCallback(
    (nextSettings: Record<string, unknown>) => {
      const singleFirmSettings = {
        ...nextSettings,
        multiFirm: false,
        selectedFirmId: defaultFirmId,
      };
      setSettings(singleFirmSettings);
      setFirmId(defaultFirmId);
    },
    [defaultFirmId],
  );

  return (
    <BusinessContext.Provider
      value={{
        businessName,
        setBusinessName,
        loading,
        businessId,
        firmId,
        isSuperAdmin,
        subscription,
        settings,
        updateSettings,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusinessName() {
  const context = useContext(BusinessContext);
  if (!context) {
    throw new Error("useBusinessName must be used within BusinessProvider");
  }
  return context;
}
