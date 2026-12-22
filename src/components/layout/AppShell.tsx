"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BadgeIndianRupee,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  House,
  Menu,
  X,
  Landmark,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShoppingCart,
  UsersRound,
  Wrench,
} from "lucide-react";
import { navGroups } from "@/config/navigation";
import TransactionEntryModal from "@/features/transactions/TransactionEntryModal";
import { useBusinessName } from "@/context/BusinessContext";
import GlobalTransactionSearch from "@/features/search/GlobalTransactionSearch";
import PlanCheckoutButton from "@/features/billing/PlanCheckoutButton";
import BrandLogo from "@/components/ui/BrandLogo";

const groupIcons = {
  Home: House,
  Parties: UsersRound,
  Items: Package,
  Sale: ReceiptText,
  "Purchase & Expense": ShoppingCart,
  "Cash & Bank": Landmark,
  Reports: ChartNoAxesColumnIncreasing,
  "Sync, Share & Backup": RefreshCw,
  Utilities: Wrench,
  Settings,
  "Plans & Pricing": BadgeIndianRupee,
};
const quickEntryKinds = {
  "sale-invoices": "sale",
  "purchase-bills": "purchase",
  estimates: "estimate",
  "proforma-invoices": "proforma",
  "sale-orders": "sale-order",
  "purchase-orders": "purchase-order",
  "delivery-challans": "delivery-challan",
  "sale-returns": "sale-return",
  "purchase-returns": "purchase-return",
} as const;
type QuickEntryKind = (typeof quickEntryKinds)[keyof typeof quickEntryKinds];
const transactionEntryCopy: Record<QuickEntryKind, { title: string; breadcrumb: string }> = {
  sale: { title: "Add Sale", breadcrumb: "Sale › Sale Invoices › Add Sale" },
  purchase: {
    title: "Add Purchase",
    breadcrumb: "Purchase & Expense › Purchase Bills › Add Purchase",
  },
  estimate: { title: "Add Estimate / Quotation", breadcrumb: "Sale › Estimate / Quotation › Add" },
  proforma: { title: "Add Proforma Invoice", breadcrumb: "Sale › Proforma Invoice › Add" },
  "sale-order": { title: "Add Sale Order", breadcrumb: "Sale › Sale Order › Add" },
  "purchase-order": {
    title: "Add Purchase Order",
    breadcrumb: "Purchase & Expense › Purchase Order › Add",
  },
  "delivery-challan": {
    title: "Add Delivery Challan",
    breadcrumb: "Sale › Delivery Challan › Add",
  },
  "sale-return": { title: "Add Sale Return", breadcrumb: "Sale › Sale Return / Credit Note › Add" },
  "purchase-return": {
    title: "Add Purchase Return",
    breadcrumb: "Purchase & Expense › Purchase Return / Debit Note › Add",
  },
};

export default function AppShell({
  children,
  initialEntryKind = null,
}: {
  children: React.ReactNode;
  initialEntryKind?: "sale" | "purchase" | null;
}) {
  const path = usePathname();
  const settingsPage = path === "/workspace/settings";
  const router = useRouter();
  const { businessName, settings, isSuperAdmin, subscription, businessId } = useBusinessName();
  const readOnlyPlansPage =
    path === "/workspace/plans" && Boolean(subscription?.isReadOnly) && !isSuperAdmin;
  const [todayLabel, setTodayLabel] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<number | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [transactionSearchQuery, setTransactionSearchQuery] = useState("");
  const [transactionSearchActive, setTransactionSearchActive] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [entryKind, setEntryKind] = useState<QuickEntryKind | null>(initialEntryKind);
  const [toolbarEntryKind, setToolbarEntryKind] = useState<QuickEntryKind | null>(initialEntryKind);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [planPurchaseOpen, setPlanPurchaseOpen] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<
    Array<{
      id: string;
      name: string;
      description?: string;
      pricePaise: number;
      durationDays: number;
      maxUsers: number;
      maxFirms: number;
    }>
  >([]);
  const [planRequestMessage, setPlanRequestMessage] = useState("");
  const [subscriptionChecked, setSubscriptionChecked] = useState(false);
  const [businessReadOnly, setBusinessReadOnly] = useState(false);
  const [trialClock, setTrialClock] = useState(0);
  const [trialPopoverOpen, setTrialPopoverOpen] = useState(false);
  const autoOpenedTrialBusinessId = useRef<string | null>(null);
  const quickMenuRef = useRef<HTMLDivElement>(null);
  const activeWorkspaceRequests = useRef(0);
  const awaitingWorkspaceData = useRef(true);
  const workspaceLoadTimer = useRef<number | null>(null);
  useEffect(() => {
    setTrialClock(Date.now());
    const timer = window.setInterval(() => setTrialClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const trialExpiresAt = subscription?.isTrial ? new Date(subscription.expiresAt).getTime() : NaN;
  const trialRemainingMs = trialExpiresAt - trialClock;
  const trialDaysLeft = subscription?.isTrial && Number.isFinite(trialExpiresAt) && trialClock > 0
    ? subscription.status === "EXPIRED" || trialRemainingMs <= 0
      ? 0
      : Math.min(subscription.durationDays, Math.ceil(trialRemainingMs / 86_400_000))
    : null;
  const trialReminder = trialDaysLeft === null
    ? null
    : `${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"} left`;
  useEffect(() => {
    if (!businessId || !trialReminder || autoOpenedTrialBusinessId.current === businessId) return;
    autoOpenedTrialBusinessId.current = businessId;
    setCollapsed(false);
    // Prepare the trial reminder without opening the mobile navigation drawer.
    setTrialPopoverOpen(true);
  }, [businessId, trialReminder]);
  useEffect(() => {
    if (!trialPopoverOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTrialPopoverOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [trialPopoverOpen]);
  const openTransactionEntry = (kind: QuickEntryKind) => {
    setQuickOpen(false);
    setCollapsed(false);
    if ((subscription?.isReadOnly || businessReadOnly) && !isSuperAdmin) {
      closeTransactionEntry();
      setPlanPurchaseOpen(true);
      return;
    }
    setEntryKind(kind);
    setToolbarEntryKind(kind);
    document.cookie = `vyaparflow-transaction-entry=${kind}; Path=/; SameSite=Lax`;
    const url = new URL(window.location.href);
    url.searchParams.set("transactionEntry", kind);
    window.history.replaceState(window.history.state, "", url);
  };
  const closeTransactionEntry = () => {
    setEntryKind(null);
    setToolbarEntryKind(null);
    document.cookie = "vyaparflow-transaction-entry=; Path=/; Max-Age=0; SameSite=Lax";
    const url = new URL(window.location.href);
    url.searchParams.delete("transactionEntry");
    window.history.replaceState(window.history.state, "", url);
  };

  useLayoutEffect(() => {
    const requestedEntry = new URLSearchParams(window.location.search).get("transactionEntry");
    if (
      requestedEntry &&
      Object.values(quickEntryKinds).includes(
        requestedEntry as (typeof quickEntryKinds)[keyof typeof quickEntryKinds],
      )
    ) {
      setEntryKind(requestedEntry as QuickEntryKind);
      document.cookie = `vyaparflow-transaction-entry=${requestedEntry}; Path=/; SameSite=Lax`;
    } else if (initialEntryKind) {
      setEntryKind(null);
      document.cookie = "vyaparflow-transaction-entry=; Path=/; Max-Age=0; SameSite=Lax";
    }
  }, [path, initialEntryKind]);

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    setSubscriptionChecked(false);
    setBusinessReadOnly(false);
    fetch(`/api/v1/subscription?businessId=${encodeURIComponent(businessId)}`)
      .then((response) => response.json())
      .then((body) => {
        if (cancelled) return;
        setSubscriptionChecked(true);
        const isReadOnly = Boolean(body.data?.isReadOnly) && !isSuperAdmin;
        setBusinessReadOnly(isReadOnly);
        const requestedEntry = new URLSearchParams(window.location.search).get("transactionEntry");
        if (isReadOnly && (requestedEntry || initialEntryKind)) {
          setEntryKind(null);
          setToolbarEntryKind(null);
          document.cookie = "vyaparflow-transaction-entry=; Path=/; Max-Age=0; SameSite=Lax";
          const url = new URL(window.location.href);
          url.searchParams.delete("transactionEntry");
          window.history.replaceState(window.history.state, "", url);
          setPlanPurchaseOpen(true);
        }
      })
      .catch(() => {
        if (!cancelled) setSubscriptionChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, isSuperAdmin, initialEntryKind]);

  const isFeatureEnabled = (slug: string) => {
    if (slug === "items") return settings.enableItem !== false;
    if (slug === "estimates") return settings.estimateQuotation !== false;
    if (slug === "proforma-invoices") return settings.proformaInvoice !== false;
    if (["sale-orders", "purchase-orders"].includes(slug))
      return settings.salePurchaseOrder !== false;
    if (slug === "delivery-challans") return settings.deliveryChallan !== false;
    return true;
  };
  const visibleNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(([, slug]) => isFeatureEnabled(String(slug))),
    }))
    .filter((group) => group.items.length > 0);
  const isActivePage = (slug: string) =>
    slug === "dashboard"
      ? path === "/dashboard"
      : path === `/workspace/${slug}` || path.startsWith(`/workspace/${slug}/`);
  const activeGroup = navGroups.findIndex((group) =>
    group.items.some(([, slug]) => isActivePage(slug)),
  );
  const matchingSearchResults = visibleNavGroups
    .flatMap((group) =>
      group.items.map(([label, slug]) => ({
        label: String(label),
        slug: String(slug),
        group: group.label,
      })),
    )
    .filter((item) =>
      `${item.label} ${item.group}`.toLowerCase().includes(searchText.toLowerCase()),
    );
  const pageSlug =
    path === "/dashboard" ? "dashboard" : path.split("/").filter(Boolean)[1] || "dashboard";
  const pageItem = navGroups
    .flatMap((group) => group.items.map(([label, slug]) => ({ label, slug, group: group.label })))
    .find((item) => item.slug === pageSlug);
  const pageTitle = pageItem?.label || (pageSlug === "transactions" ? "Transactions" : "Workspace");
  const pageSubtitle =
    pageSlug === "dashboard"
      ? todayLabel
      : path.includes("/preview")
        ? `${pageItem?.group || "Workspace"} › Preview`
        : pageItem?.group || "Workspace";
  const toolbarTitle = toolbarEntryKind ? transactionEntryCopy[toolbarEntryKind].title : pageTitle;
  const toolbarSubtitle = toolbarEntryKind
    ? transactionEntryCopy[toolbarEntryKind].breadcrumb
    : pageSubtitle;

  useEffect(() => {
    const expandSidebarForEntry = () => setCollapsed(false);
    const showTransactionTitle = (event: Event) => {
      const kind = (event as CustomEvent<QuickEntryKind>).detail;
      if (kind && kind in transactionEntryCopy) setToolbarEntryKind(kind);
    };
    const clearTransactionTitle = () => setToolbarEntryKind(null);
    window.addEventListener("vyaparflow:expand-sidebar", expandSidebarForEntry);
    window.addEventListener("vyaparflow:transaction-entry-open", showTransactionTitle);
    window.addEventListener("vyaparflow:transaction-entry-close", clearTransactionTitle);
    return () => {
      window.removeEventListener("vyaparflow:expand-sidebar", expandSidebarForEntry);
      window.removeEventListener("vyaparflow:transaction-entry-open", showTransactionTitle);
      window.removeEventListener("vyaparflow:transaction-entry-close", clearTransactionTitle);
    };
  }, []);

  useEffect(() => {
    setExpandedGroup(activeGroup > 0 ? activeGroup : null);
  }, [activeGroup]);

  // Reset the drawer when moving between desktop and compact layouts.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const resetDrawer = () => setMobileNavOpen(false);
    desktop.addEventListener("change", resetDrawer);
    return () => desktop.removeEventListener("change", resetDrawer);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [path]);

  // Give ordinary read-only data tables compact, labelled rows on phones.
  // Complex accounting tables and editable item grids keep their horizontal
  // scroll area because their merged cells and inputs need column alignment.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-app-shell-content]");
    if (!root) return;
    let frame = 0;
    const updateTables = () => {
      frame = 0;
      root.querySelectorAll<HTMLTableElement>("table:not([data-no-grid])").forEach((table) => {
        if (table.closest("[data-report-content], [data-print-hide], article, [role='dialog']") ||
            table.matches(".recent-transactions, .item-transactions") ||
            table.querySelector("input, select, textarea, [colspan], [rowspan]")) return;
        const headings = Array.from(table.querySelectorAll<HTMLTableCellElement>("thead tr:first-child th"));
        if (headings.length < 4 || headings.length > 12) return;
        const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>("tbody tr"));
        if (rows.some((row) => row.cells.length !== headings.length)) return;
        table.dataset.mobileCards = "";
        rows.forEach((row) => Array.from(row.cells).forEach((cell, index) => {
          cell.dataset.mobileLabel = headings[index].textContent?.trim() || "Action";
        }));
      });
    };
    const scheduleUpdate = () => { if (!frame) frame = window.requestAnimationFrame(updateTables); };
    updateTables();
    const observer = new MutationObserver(scheduleUpdate);
    observer.observe(root, { childList: true, subtree: true });
    return () => { observer.disconnect(); if (frame) window.cancelAnimationFrame(frame); };
  }, [path]);

  useEffect(() => {
    awaitingWorkspaceData.current = true;
    setWorkspaceLoading(true);
    if (workspaceLoadTimer.current) window.clearTimeout(workspaceLoadTimer.current);
    workspaceLoadTimer.current = window.setTimeout(() => {
      if (activeWorkspaceRequests.current === 0) {
        awaitingWorkspaceData.current = false;
        setWorkspaceLoading(false);
      }
    }, 350);
    return () => {
      if (workspaceLoadTimer.current) window.clearTimeout(workspaceLoadTimer.current);
    };
  }, [path]);

  useEffect(() => {
    const nativeFetch = window.fetch;
    const settleWorkspace = () => {
      if (!awaitingWorkspaceData.current || activeWorkspaceRequests.current > 0) return;
      if (workspaceLoadTimer.current) window.clearTimeout(workspaceLoadTimer.current);
      workspaceLoadTimer.current = window.setTimeout(() => {
        if (activeWorkspaceRequests.current === 0) {
          awaitingWorkspaceData.current = false;
          setWorkspaceLoading(false);
        }
      }, 120);
    };
    window.fetch = (...args) => {
      if (awaitingWorkspaceData.current) {
        activeWorkspaceRequests.current += 1;
        if (workspaceLoadTimer.current) window.clearTimeout(workspaceLoadTimer.current);
      }
      return nativeFetch(...args)
        .then((response) => {
          if (response.status === 402) {
            void response
              .clone()
              .json()
              .then((body) => {
                if (body?.code === "PLAN_EXPIRED")
                  window.dispatchEvent(new CustomEvent("vyaparflow:plan-expired"));
              })
              .catch(() => undefined);
          }
          return response;
        })
        .finally(() => {
          if (awaitingWorkspaceData.current) {
            activeWorkspaceRequests.current = Math.max(0, activeWorkspaceRequests.current - 1);
            settleWorkspace();
          }
        });
    };
    return () => {
      window.fetch = nativeFetch;
    };
  }, []);

  useEffect(() => {
    const showPlanPrompt = () => {
      setEntryKind(null);
      setToolbarEntryKind(null);
      document.cookie = "vyaparflow-transaction-entry=; Path=/; Max-Age=0; SameSite=Lax";
      const url = new URL(window.location.href);
      url.searchParams.delete("transactionEntry");
      window.history.replaceState(window.history.state, "", url);
      setPlanPurchaseOpen(true);
    };
    window.addEventListener("vyaparflow:plan-expired", showPlanPrompt);
    return () => window.removeEventListener("vyaparflow:plan-expired", showPlanPrompt);
  }, []);

  useEffect(() => {
    const isReadOnly = Boolean(subscription?.isReadOnly || businessReadOnly) && !isSuperAdmin;
    if (!isReadOnly) return;

    const openPlanDialogForAction = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest<HTMLElement>(
        "button, a, [role='button'], input[type='submit']",
      );
      if (!control) return;
      const label = [
        control.innerText,
        control.getAttribute("aria-label"),
        control.getAttribute("title"),
        control.getAttribute("data-action"),
        control instanceof HTMLInputElement ? control.value : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (
        !/\b(add|new|create|save|submit|update|edit|delete|remove|duplicate|adjust|transfer|convert|approve|reject|record|receive|withdraw|deposit)\b/.test(
          label,
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setPlanPurchaseOpen(true);
    };
    const blockFormSubmit = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setPlanPurchaseOpen(true);
    };

    document.addEventListener("click", openPlanDialogForAction, true);
    document.addEventListener("submit", blockFormSubmit, true);
    return () => {
      document.removeEventListener("click", openPlanDialogForAction, true);
      document.removeEventListener("submit", blockFormSubmit, true);
    };
  }, [subscription?.isReadOnly, businessReadOnly, isSuperAdmin]);

  useEffect(() => {
    if (!planPurchaseOpen || !businessId) return;
    let cancelled = false;
    fetch(`/api/v1/plans?businessId=${encodeURIComponent(businessId)}`)
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled && Array.isArray(body.data?.plans)) setAvailablePlans(body.data.plans);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [planPurchaseOpen, businessId]);

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }),
    );
  }, []);

  useEffect(() => {
    const disabledModule = [
      "estimates",
      "proforma-invoices",
      "sale-orders",
      "purchase-orders",
      "delivery-challans",
    ].find((slug) => path.endsWith(`/workspace/${slug}`) && !isFeatureEnabled(slug));
    if (disabledModule) router.replace("/workspace/settings");
  }, [
    path,
    router,
    settings.enableItem,
    settings.estimateQuotation,
    settings.proformaInvoice,
    settings.salePurchaseOrder,
    settings.deliveryChallan,
  ]);

  useEffect(() => {
    if (path.endsWith("/transactions")) {
      setTransactionSearchActive(true);
      setTransactionSearchQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    } else {
      setTransactionSearchActive(false);
    }
  }, [path]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        setQuickOpen((open) => !open);
      } else if (event.altKey) {
        const keyMap: Record<string, string> = {
          s: "/workspace/sale-invoices",
          i: "/workspace/payment-in",
          r: "/workspace/sale-returns",
          f: "/workspace/sale-orders",
          m: "/workspace/estimates",
          k: "/workspace/proforma-invoices",
          d: "/workspace/delivery-challans",
          p: "/workspace/purchase-bills",
          o: "/workspace/payment-out",
          l: "/workspace/purchase-returns",
          g: "/workspace/purchase-orders",
          e: "/workspace/expenses",
          j: "/workspace/parties",
        };

        const destination = keyMap[event.key.toLowerCase()];
        if (destination && isFeatureEnabled(destination.split("/").pop() || "")) {
          event.preventDefault();
          router.push(destination);
          setQuickOpen(false);
        }
      } else if (event.key === "Escape") {
        setMobileNavOpen(false);
        setQuickOpen(false);
        setSearchOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (!quickMenuRef.current?.contains(event.target as Node)) setQuickOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [
    router,
    settings.enableItem,
    settings.estimateQuotation,
    settings.proformaInvoice,
    settings.salePurchaseOrder,
    settings.deliveryChallan,
  ]);

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div
      data-app-shell
      style={{ "--desktop-sidebar-width": settingsPage ? "0px" : collapsed ? "64px" : "240px" } as React.CSSProperties}
      className="flex h-dvh flex-col bg-[#f3f5f8] font-sans text-[#202b38]"
    >
      <div data-app-shell-frame className="flex flex-1 overflow-hidden">
        <aside
          id="workspace-navigation"
          data-app-shell-nav
          onClick={(event) => { if ((event.target as Element).closest("a")) setMobileNavOpen(false); }}
          className={settingsPage ? "hidden" : `group fixed inset-y-0 left-0 z-[10001] w-[min(86vw,320px)] shrink-0 flex-col overflow-hidden bg-[#202b38] text-white shadow-2xl lg:relative lg:z-auto lg:flex lg:shadow-none lg:transition-[width] ${mobileNavOpen ? "flex" : "hidden"} ${collapsed ? "lg:w-[64px]" : "lg:w-[240px]"}`}
        >
          <div className={`relative flex shrink-0 items-center border-b border-[#34465f] ${collapsed ? "h-[84px] flex-col justify-center gap-1.5 px-2" : "h-[64px] gap-2 px-4"}`}>
              <Link
                href="/dashboard"
                className={`flex min-w-0 items-center text-white no-underline ${collapsed ? "shrink-0" : "flex-1"}`}
                aria-label="Agariss Bill Desk home"
              >
                <BrandLogo mark={collapsed} className={collapsed ? "w-11" : "w-[164px] max-w-full"} decorative onDark />
              </Link>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileNavOpen(false)}
              className="grid h-10 w-10 place-items-center rounded-md hover:bg-[#34465c] lg:hidden"
            >
              <X size={20} />
            </button>
            <button
              type="button"
              className={`hidden lg:flex shrink-0 items-center justify-center rounded-md border border-[#66819a] bg-[#34465c] text-white transition-colors hover:bg-[#47698c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${collapsed ? "h-6 w-11" : "h-8 w-8"}`}
              onClick={() => {
                if (!collapsed) setTrialPopoverOpen(false);
                setCollapsed(!collapsed);
              }}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              aria-controls="workspace-navigation"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
            </button>
          </div>

          <nav
            className="min-h-0 flex-1 overflow-y-auto scrollbar-hide"
            aria-label="Main navigation"
          >
            {visibleNavGroups.map((group) => {
              const index = navGroups.findIndex((entry) => entry.label === group.label);
              const Icon = groupIcons[group.label] ?? Package;
              const isActive = index === activeGroup;
              const isOpen = expandedGroup === index;
              const isHome = index === 0;
              return (
                <section className="my-1" key={group.label}>
                  {isHome || group.items.length === 1 ? (
                    <Link
                      href={isHome ? "/dashboard" : `/workspace/${group.items[0][1]}`}
                      title={group.label}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[44px] items-center gap-[14px] border-l-[3px] px-[15px] text-[13px] font-medium text-white no-underline transition-colors duration-150 hover:bg-[#34465c] ${isActive ? "border-[#8fa9c1] bg-[#3b5875]" : "border-transparent"}`}
                    >
                      <Icon size={19} className="shrink-0" />
                      {!collapsed && (
                        <span className="flex-1">{isHome ? "Home" : group.label}</span>
                      )}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      title={group.label}
                      aria-expanded={isOpen}
                      onClick={() => setExpandedGroup(isOpen ? null : index)}
                      className="flex min-h-[44px] w-full items-center gap-[14px] border-l-[3px] border-transparent px-[15px] text-left text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#263445]"
                    >
                      <Icon size={19} className="shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="flex-1">{group.label}</span>
                          <ChevronDown
                            size={15}
                            className={`opacity-75 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                          />
                        </>
                      )}
                    </button>
                  )}
                  {!isHome && group.items.length > 1 && !collapsed && (
                    <div
                      className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-200 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                    >
                      <div className="min-h-0">
                        {group.items.map(([label, slug]) => {
                          const quickKind = quickEntryKinds[slug as keyof typeof quickEntryKinds];
                          return (
                            <div
                              key={slug}
                              className={`flex min-h-10 items-center border-l-[3px] pr-3 transition-colors duration-150 ${isActivePage(slug) ? "border-[#6285a8] bg-[#263445]" : "border-transparent hover:bg-[#263445]"}`}
                            >
                              <Link
                                href={slug === "dashboard" ? "/dashboard" : `/workspace/${slug}`}
                                tabIndex={isOpen ? 0 : -1}
                                aria-current={isActivePage(slug) ? "page" : undefined}
                                className="min-w-0 flex-1 py-2.5 pl-[45px] pr-2 text-[12px] font-medium leading-4 text-white no-underline"
                              >
                                {label}
                              </Link>
                              {/* {quickKind && <button type="button" tabIndex={isOpen ? 0 : -1} aria-label={`Add ${label}`} title={`Add ${label}`} onClick={() => openTransactionEntry(quickKind)} className="grid h-7 w-6 shrink-0 place-items-center rounded text-[#dce2ea] hover:bg-[#34465c] hover:text-white"><Plus size={16} /></button>} */}
                              {/* {slug === "expenses" && <Link tabIndex={isOpen ? 0 : -1} aria-label="Add expense" title="Add expense" href="/workspace/expenses?expenseEntry=new" className="grid h-7 w-6 shrink-0 place-items-center rounded text-[#dce2ea] hover:bg-[#34465c] hover:text-white"><Plus size={16} /></Link>} */}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </nav>

          <div className={`relative z-10 mx-2 mb-2 mt-3 shrink-0 rounded-lg bg-[#263445] py-2 text-[12px] font-medium text-white ${collapsed ? "flex flex-col items-center gap-2 px-1" : "px-3"}`}>
            {collapsed && trialDaysLeft !== null && (
              <button
                type="button"
                title={`Free trial · ${trialReminder}`}
                aria-label={`Free trial, ${trialReminder}. View details`}
                onClick={() => {
                  setCollapsed(false);
                  setTrialPopoverOpen(true);
                }}
                className="inline-flex h-7 w-full items-center justify-center rounded-md border border-amber-200/80 bg-amber-50 text-[12px] font-semibold tabular-nums text-amber-800 hover:bg-amber-100"
              >
                {trialDaysLeft}d
              </button>
            )}
            {!collapsed && trialPopoverOpen && trialReminder && (
              <div
                role="dialog"
                aria-labelledby="trial-reminder-title"
                className="absolute bottom-full left-0 mb-2 w-full rounded-lg border border-amber-200 bg-white p-3 text-[#202b38] shadow-xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 id="trial-reminder-title" className="text-xs font-semibold">Free trial</h2>
                  <button
                    type="button"
                    aria-label="Close trial reminder"
                    onClick={() => setTrialPopoverOpen(false)}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded text-slate-500 hover:bg-slate-100"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 text-lg font-bold text-[#47698c]">{trialReminder}</p>
              </div>
            )}
            <div className={`flex items-center gap-2 ${collapsed ? "w-full justify-center" : ""}`}>
              <button
                type="button"
                onClick={() => {
                  if (subscription?.isTrial) {
                    setCollapsed(false);
                    setTrialPopoverOpen(true);
                  } else {
                    router.push("/workspace/settings");
                  }
                }}
                className={`flex min-w-0 items-center gap-2 text-left ${collapsed ? "h-8 w-8 justify-center rounded-md hover:bg-[#34465c]" : "flex-1"}`}
                aria-label={subscription?.isTrial ? "View trial days remaining" : "Open settings"}
              >
                <span className={`grid shrink-0 place-items-center rounded-full bg-white text-[12px] text-[#47698c] ${collapsed ? "h-7 w-7" : "h-[22px] w-[22px]"}`}>
                  {businessName?.[0]?.toUpperCase() || "A"}
                </span>
                {!collapsed && <span className="min-w-0 flex-1 truncate">{businessName || "My Account"}</span>}
                {!collapsed && <span aria-hidden="true">›</span>}
              </button>
              {!collapsed && (
                <button type="button" onClick={() => void logout()} className="shrink-0 font-bold hover:underline">
                  Logout
                </button>
              )}
            </div>
          </div>
        </aside>

        {mobileNavOpen && !settingsPage && (
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-[10000] bg-slate-950/45 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        <div data-app-shell-content className="relative flex min-w-0 flex-1 flex-col">
          <div
            data-app-shell-toolbar
            className="flex min-h-[64px] shrink-0 items-center border-b border-[#dce2ea] bg-white flex-wrap gap-2 px-3 py-2 lg:flex-nowrap lg:gap-5 lg:px-7 lg:py-0"
          >
            {!settingsPage && (
              <button
                type="button"
                aria-label="Open navigation"
                aria-controls="workspace-navigation"
                aria-expanded={mobileNavOpen}
                onClick={() => { setCollapsed(false); setMobileNavOpen(true); }}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#dce2ea] text-[#263445] lg:hidden"
              >
                <Menu size={20} />
              </button>
            )}
            <div className="min-w-0 flex-1 lg:max-w-[240px] [&>*]:truncate">
              <h1 className="m-0 text-[18px] font-semibold leading-5 text-[#202b38]">
                {toolbarTitle}
              </h1>
              {toolbarSubtitle && (
                <div className="mt-0.5 text-[12px] text-[#6285a8]">{toolbarSubtitle}</div>
              )}
            </div>
            <label className="mx-auto flex min-w-0 lg:flex-1 h-[38px] w-full lg:max-w-[460px] items-center gap-2 rounded-md border border-[#dce2ea] bg-[#f3f5f8] px-3 text-[#6285a8] order-last lg:order-none">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                placeholder="Search Transactions"
                value={transactionSearchQuery}
                onChange={(event) => {
                  const query = event.target.value;
                  setTransactionSearchQuery(query);
                  setTransactionSearchActive(true);
                  router.replace(
                    `/workspace/transactions${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`,
                  );
                }}
                className="min-w-0 w-full border-0 bg-transparent text-[13px] text-[#202b38] outline-none placeholder:text-[#64748b]"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="shrink-0 rounded border border-[#dce2ea] bg-white px-1.5 py-0.5 text-[10px] text-[#64748b]"
                title="Open page and action search"
              >
                Ctrl F
              </button>
            </label>
            {!toolbarEntryKind && !readOnlyPlansPage && (
              <button
                type="button"
                aria-label="Add Sale"
                onClick={() => openTransactionEntry("sale")}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#47698c] bg-[#47698c] px-2 lg:px-4 py-[9px] text-[12px] font-semibold text-white transition-colors hover:bg-[#3c5b7b]"
              >
                <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                <span className="hidden lg:inline">Add Sale</span>
              </button>
            )}
            {!toolbarEntryKind && !readOnlyPlansPage && (
              <button
                type="button"
                onClick={() => openTransactionEntry("purchase")}
                className="hidden lg:inline-flex items-center justify-center gap-1.5 rounded-md border border-[#47698c] bg-white px-4 py-[9px] text-[12px] font-semibold text-[#47698c] transition-colors hover:bg-[#f3f5f8]"
              >
                <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>Add Purchase</span>
              </button>
            )}
            {!toolbarEntryKind && !readOnlyPlansPage && (
              <div className="relative" ref={quickMenuRef}>
                <button
                  type="button"
                  aria-label="Add more"
                  aria-expanded={quickOpen}
                  onClick={() => setQuickOpen((open) => !open)}
                  className="flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 text-[12px] font-medium text-[#202b38] transition-colors hover:bg-[#f3f5f8]"
                >
                  More{" "}
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${quickOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {quickOpen && (
                  <div className="absolute right-0 top-[calc(100%+10px)] z-50 max-h-[70dvh] overflow-auto w-[min(760px,85vw)] rounded-lg border border-[#dce2ea] bg-white p-5 shadow-[0_12px_35px_rgba(32,43,56,0.16)]">
                    <div className="grid gap-6 sm:grid-cols-3">
                      {[
                        {
                          title: "SALE",
                          actions: [
                            ["Sale Invoice", "/workspace/sale-invoices", "ALT + S"],
                            ["Payment-In", "/workspace/payment-in", "ALT + I"],
                            ["Sale Return", "/workspace/sale-returns", "ALT + R"],
                            ...(isFeatureEnabled("sale-orders")
                              ? [["Sale Order", "/workspace/sale-orders", "ALT + F"]]
                              : []),
                            ...(isFeatureEnabled("estimates")
                              ? [["Estimate/Quotation", "/workspace/estimates", "ALT + M"]]
                              : []),
                            ...(isFeatureEnabled("proforma-invoices")
                              ? [["Proforma Invoice", "/workspace/proforma-invoices", "ALT + K"]]
                              : []),
                            ...(isFeatureEnabled("delivery-challans")
                              ? [["Delivery Challan", "/workspace/delivery-challans", "ALT + D"]]
                              : []),
                          ],
                        },
                        {
                          title: "PURCHASE",
                          actions: [
                            ["Purchase Bill", "/workspace/purchase-bills", "ALT + P"],
                            ["Payment-Out", "/workspace/payment-out", "ALT + O"],
                            ["Purchase Return", "/workspace/purchase-returns", "ALT + L"],
                            ...(isFeatureEnabled("purchase-orders")
                              ? [["Purchase Order", "/workspace/purchase-orders", "ALT + G"]]
                              : []),
                          ],
                        },
                        {
                          title: "OTHERS",
                          actions: [
                            ["Expenses", "/workspace/expenses", "ALT + E"],
                            ["Party To Party Transfer", "/workspace/parties", "ALT + J"],
                          ],
                        },
                      ].map((group) => (
                        <section key={group.title}>
                          <h2 className="mb-2 text-center text-[13px] font-bold text-[#202b38]">
                            {group.title}
                          </h2>
                          {group.actions.map(([label, href, shortcut]) => (
                            <Link
                              key={label}
                              href={href}
                              onClick={() => setQuickOpen(false)}
                              className="flex items-center justify-between border-b border-[#dce2ea] py-2.5 text-[13px] text-[#263445] no-underline transition-colors hover:text-[#47698c]"
                            >
                              <span className="flex items-center gap-2">
                                <span className="text-[#47698c]">›</span>
                                {label}
                              </span>
                              <span className="text-[11px] text-[#9aa6b8]">{shortcut}</span>
                            </Link>
                          ))}
                        </section>
                      ))}
                    </div>
                    <div className="-mx-5 mt-4 bg-[#fef3c7] px-5 py-2.5 text-center text-xs text-[#92400e]">
                      Shortcut:{" "}
                      <kbd className="rounded border border-[#f0d98c] bg-white px-2 py-1">Ctrl</kbd>{" "}
                      +{" "}
                      <kbd className="rounded border border-[#f0d98c] bg-white px-2 py-1">
                        Enter
                      </kbd>
                    </div>
                  </div>
                )}
              </div>
            )}
            {!toolbarEntryKind && (
              <button
                type="button"
                onClick={() => void logout()}
                className="hidden lg:inline-flex h-[38px] shrink-0 items-center justify-center rounded-md border border-[#dce2ea] bg-white px-4 text-[12px] font-medium text-[#202b38] transition-colors hover:bg-[#f3f5f8]"
              >
                Logout
              </button>
            )}
          </div>
          <main className="min-h-0 flex-1 overflow-auto">
            {subscription?.isReadOnly && !isSuperAdmin && path !== "/workspace/plans" && (
              <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900">
                <span>
                  <strong>Read-only mode:</strong> Your {subscription.planName} plan has expired.
                  Your records remain available to view.
                </span>
                <button
                  type="button"
                  onClick={() => setPlanPurchaseOpen(true)}
                  className="shrink-0 rounded border border-amber-300 bg-white px-3 py-1 font-semibold hover:bg-amber-100"
                >
                  View plans
                </button>
              </div>
            )}
            {transactionSearchActive ? (
              <div className="h-full overflow-y-auto bg-white">
                <GlobalTransactionSearch searchQuery={transactionSearchQuery} />
              </div>
            ) : (
              children
            )}
          </main>
          {workspaceLoading && !transactionSearchActive && (
            <div role="status" aria-live="polite" aria-label="Loading page data" className="pointer-events-none absolute left-0 right-0 top-[64px] z-[9000] h-1 overflow-hidden bg-[#e7edf4]">
              <span className="block h-full w-[36%] rounded-full bg-[#47698c] [animation:workspace-progress_1.25s_ease-in-out_infinite]" />
            </div>
          )}
        </div>
      </div>

      {searchOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSearchOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Search pages"
            className="w-full max-w-[620px] overflow-hidden rounded-lg border border-[#dce2ea] bg-white shadow-2xl"
          >
            <div className="border-b border-[#dce2ea] p-4">
              <input
                autoFocus
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search pages and actions..."
                className="w-full border-0 bg-transparent text-base text-[#202b38] outline-none placeholder:text-[#94a3b8]"
              />
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {matchingSearchResults.slice(0, 12).map((item) => (
                <Link
                  key={item.slug}
                  href={item.slug === "dashboard" ? "/dashboard" : `/workspace/${item.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="flex items-center justify-between rounded px-3 py-2.5 text-sm text-[#263445] no-underline hover:bg-[#f3f5f8]"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-[#89958e]">{item.group}</span>
                </Link>
              ))}
              {matchingSearchResults.length === 0 && (
                <p className="px-3 py-5 text-center text-sm text-[#8996ad]">No matching pages.</p>
              )}
            </div>
            <div className="border-t border-[#dce2ea] px-4 py-2 text-right text-xs text-[#64748b]">
              ESC to close · Ctrl + F to search
            </div>
          </section>
        </div>
      )}
      {entryKind &&
        subscriptionChecked &&
        ((!subscription?.isReadOnly && !businessReadOnly) || isSuperAdmin) && (
          <TransactionEntryModal kind={entryKind} onClose={closeTransactionEntry} />
        )}
      {planPurchaseOpen && (
        <div
          className="fixed inset-0 z-[11000] flex items-center justify-center bg-slate-950/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPlanPurchaseOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-dialog-title"
            className="w-full max-w-[640px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="plan-dialog-title" className="text-lg font-semibold text-slate-900">
                  Choose a plan to continue
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your existing data stays available in read-only mode until a plan is activated.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPlanPurchaseOpen(false)}
                className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[55vh] space-y-3 overflow-y-auto p-5">
              {availablePlans.map((plan) => (
                <article
                  key={plan.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-4"
                >
                  <div>
                    <h3 className="font-semibold text-slate-900">{plan.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {plan.description ||
                        `${plan.durationDays} days · Up to ${plan.maxUsers} users · ${plan.maxFirms} firms`}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-slate-900">
                      ₹{(plan.pricePaise / 100).toLocaleString("en-IN")}
                    </div>
                    <PlanCheckoutButton
                      businessId={businessId}
                      planId={plan.id}
                      onSuccess={() => {
                        setPlanRequestMessage("Payment received. Your plan is active.");
                        window.location.reload();
                      }}
                      className="mt-2 rounded-md bg-[#47698c] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    />
                  </div>
                </article>
              ))}
              {availablePlans.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No plans are available. Please contact your administrator.
                </p>
              )}
              {planRequestMessage && (
                <p
                  role="status"
                  className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700"
                >
                  {planRequestMessage}
                </p>
              )}
            </div>
            <div className="border-t border-slate-200 px-5 py-3 text-right">
              <button
                type="button"
                onClick={() => setPlanPurchaseOpen(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
