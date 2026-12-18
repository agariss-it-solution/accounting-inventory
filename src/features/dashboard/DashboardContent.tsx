"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import AmountText from "@/components/ui/AmountText";

const reports = [
  ["Sale Report", "Sale"],
  ["All Transactions", "All Transactions"],
  ["Daybook Report", "Day book"],
  ["Party Statement", "Party Statement"],
] as const;

type Summary = { receivable: number; payable: number; expenses: number; stockValue: number; salesTotal: number; previousSalesTotal: number; points: { label: string; value: number }[] };
type RecentTransaction = {
  id: string;
  resource: string;
  title: string;
  status?: string;
  payload: Record<string, unknown>;
};
type SaleTypeTotal = { label: string; amount: number };
type SalesDetails = { invoices: number; received: number; outstanding: number };
const emptySummary: Summary = { receivable: 0, payable: 0, expenses: 0, stockValue: 0, salesTotal: 0, previousSalesTotal: 0, points: [] };
const money = (value: number) => <AmountText value={value} formatted={`₹ ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`} />;
function DashboardIcon({ name }: { name: "sales" | "receivable" | "payable" | "cash" | "expenses" | "stock" | "low-stock" }) {
  const common = { viewBox: "0 0 24 24", className: "h-[23px] w-[23px]", fill: "currentColor", "aria-hidden": true as const };
  if (name === "sales") return <svg {...common}><path d="M2 3a1 1 0 0 1 1-1h2.2a1 1 0 0 1 1 .8L6.6 5H21a1 1 0 0 1 1 1.2l-1.7 8a2 2 0 0 1-2 1.6H9a2 2 0 0 1-2-1.6L4.4 4H3a1 1 0 0 1-1-1Zm6.5 11h9.8l1.3-6H7.2l1.3 6ZM9 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm8 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" /></svg>;
  if (name === "receivable") return <svg {...common}><path d="M9 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.4-8 5.4V22h16v-2.6C17 16.4 13.4 14 9 14Zm9.2-1.7a4.5 4.5 0 0 0 0-8.6 6.8 6.8 0 0 1 0 8.6ZM19 14h-1.2c1.4 1.1 2.2 2.4 2.2 4v4h3v-3.5c0-2.5-1.7-4.5-4-4.5Z" /></svg>;
  if (name === "payable") return <svg {...common}><path d="m12 1 10 5.2v11.6L12 23 2 17.8V6.2L12 1Zm0 2.3L5.3 6.8 12 10.3l6.7-3.5L12 3.3ZM4 8.5v8l7 3.6v-8L4 8.5Zm9 11.6 7-3.6v-8l-7 3.6v8Z" /></svg>;
  if (name === "expenses") return <svg {...common}><path d="M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 3v14h14V5H5Zm2 2h10v2H7V7Zm0 4h10v2H7v-2Zm0 4h7v2H7v-2Z" /></svg>;
  if (name === "stock") return <svg {...common}><path d="m12 1 10 5.3v11.4L12 23 2 17.7V6.3L12 1Zm0 2.3L5.5 6.8 12 10.2l6.5-3.4L12 3.3ZM4 8.5v8l7 3.7v-8L4 8.5Zm9 11.7 7-3.7v-8l-7 3.7v8Z" /></svg>;
  if (name === "low-stock") return <svg {...common}><path d="M3 3h18v18H3V3Zm2 2v14h14V5H5Zm7 2a1 1 0 0 1 1 1v4.2l2.4 1.4-1 1.7-3.4-2V8a1 1 0 0 1 1-1Z" /></svg>;
  return <svg {...common}><path d="M12 1 1 6v2h22V6L12 1ZM3 10v9H1v3h22v-3h-2v-9h-3v9h-4v-9h-4v9H6v-9H3Zm1 0v9h2v-9H4Zm6 0v9h4v-9h-4Zm8 0v9h2v-9h-2Z" /></svg>;
}
export default function DashboardContent() {
  const [period, setPeriod] = useState("This Week");
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([]);
  const [saleTypeTotals, setSaleTypeTotals] = useState<SaleTypeTotal[]>([]);
  const [salesDetails, setSalesDetails] = useState<SalesDetails>({ invoices: 0, received: 0, outstanding: 0 });
  const [cashAndBank, setCashAndBank] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [widgetMenuOpen, setWidgetMenuOpen] = useState(false);
  const [extraWidgets, setExtraWidgets] = useState<string[]>([]);
  const [widgetsLoaded, setWidgetsLoaded] = useState(false);
  const widgetMenuRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [chartAnimated, setChartAnimated] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const chartRef = useRef<SVGSVGElement>(null);
  const [chartViewHeight, setChartViewHeight] = useState(350);
  const [chartUnitScale, setChartUnitScale] = useState(1);
  const hoveredPointRef = useRef<number | null>(null);
  const pendingHoverRatioRef = useRef(0);
  const hoverFrameRef = useRef<number | null>(null);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const svg = chartRef.current;
    if (!svg) return;
    const resizeObserver = new ResizeObserver(() => {
      const { width, height } = svg.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const nextViewHeight = (1000 * height) / width;
      const nextUnitScale = width / 1000;
      setChartViewHeight((current) => Math.abs(current - nextViewHeight) < 0.5 ? current : nextViewHeight);
      setChartUnitScale((current) => Math.abs(current - nextUnitScale) < 0.01 ? current : nextUnitScale);
    });
    resizeObserver.observe(svg);
    return () => resizeObserver.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      try {
        const businesses = await fetch("/api/v1/businesses").then((response) => response.json());
        const businessId = businesses.data?.[0]?.id;
        if (!businessId) return;
        const resources = ["sale-invoices", "purchase-bills", "expenses", "payment-in", "payment-out", "bank-accounts", "cash-in-hand", "items"];
        const [summaryResponse, stockResponse, ...transactionResponses] = await Promise.all([
          fetch(`/api/v1/dashboard/summary?businessId=${encodeURIComponent(businessId)}&period=${encodeURIComponent(period)}`),
          fetch(`/api/v1/items/stocks?businessId=${encodeURIComponent(businessId)}`),
          ...resources.map((resource) =>
            fetch(`/api/v1/${resource}?businessId=${encodeURIComponent(businessId)}`),
          ),
        ]);
        const result = await summaryResponse.json();
        const stockResult = await stockResponse.json();
        const transactionResults = await Promise.all(transactionResponses.map((response) => response.json()));
        if (active && summaryResponse.ok) setSummary(result.data);
        if (active) {
          const rows = transactionResults.slice(0, 5).flatMap((response, index) =>
            (response.data || [])
              .filter((record: RecentTransaction) => record.status === "ACTIVE")
              .map((record: RecentTransaction) => ({ ...record, resource: resources[index] })),
          );
          rows.sort((a, b) => {
            const dateA = new Date(String(a.payload.date || "")).getTime() || 0;
            const dateB = new Date(String(b.payload.date || "")).getTime() || 0;
            return dateB - dateA;
          });
          setRecentTransactions(rows.slice(0, 8));
          const sales = (transactionResults[0]?.data || []).filter((record: RecentTransaction) => record.status === "ACTIVE");
          const groups = new Map<string, number>();
          let receivedTotal = 0;
          let outstandingTotal = 0;
          for (const sale of sales) {
            const payload = sale.payload;
            const label = String(payload.saleType || payload.saleMode || payload.invoiceType || "Regular Sale");
            const amount = Number(payload.total ?? payload.amount ?? payload.totalAmount ?? 0) || 0;
            const received = Number(payload.paid ?? payload.received ?? 0) || 0;
            const outstanding = Number(payload.due ?? Math.max(0, amount - received)) || 0;
            groups.set(label, (groups.get(label) || 0) + amount);
            receivedTotal += received;
            outstandingTotal += outstanding;
          }
          setSaleTypeTotals([...groups.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount).slice(0, 3));
          setSalesDetails({ invoices: sales.length, received: receivedTotal, outstanding: outstandingTotal });
          const bankAccounts = transactionResults[5]?.data || [];
          const cashAccounts = transactionResults[6]?.data || [];
          const bankTotal = bankAccounts.reduce((sum: number, account: RecentTransaction) => sum + (Number(account.payload.currentBalance ?? account.payload.balance ?? account.payload.openingBalance ?? 0) || 0), 0);
          const cashTotal = cashAccounts.reduce((sum: number, account: RecentTransaction) => sum + (Number(account.payload.currentBalance ?? account.payload.balance ?? account.payload.openingBalance ?? account.payload.amount ?? 0) || 0), 0);
          setCashAndBank(bankTotal + cashTotal);
          const stockByItem = stockResult.data || {};
          setLowStockCount((transactionResults[7]?.data || []).filter((record: RecentTransaction) => {
            const minimum = Number(record.payload.minimumStock ?? record.payload.minStock ?? record.payload.minimumStockQty ?? 0) || 0;
            const quantity = Number(stockByItem[record.id] ?? record.payload.currentStock ?? record.payload.stock ?? record.payload.quantity ?? record.payload.openingQuantity ?? 0) || 0;
            return minimum > 0 && quantity <= minimum;
          }).length);
        }
      } finally { if (active) setLoading(false); }
    }
    void loadSummary();
    return () => { active = false; };
  }, [period]);

  useEffect(() => {
    setChartAnimated(false);
    const frame = requestAnimationFrame(() => setChartAnimated(true));
    return () => cancelAnimationFrame(frame);
  }, [summary.points]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("vyaparflow-dashboard-widgets");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setExtraWidgets(parsed.filter((id): id is string => typeof id === "string").slice(0, 3));
      }
    } catch { /* Ignore unavailable or invalid saved dashboard preferences. */ }
    setWidgetsLoaded(true);
  }, []);

  useEffect(() => {
    if (!widgetsLoaded) return;
    try { window.localStorage.setItem("vyaparflow-dashboard-widgets", JSON.stringify(extraWidgets)); }
    catch { /* Dashboard still works if browser storage is unavailable. */ }
  }, [extraWidgets, widgetsLoaded]);

  useEffect(() => {
    if (!widgetMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !widgetMenuRef.current?.contains(event.target)) setWidgetMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWidgetMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [widgetMenuOpen]);

  useEffect(() => () => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    if (hoverFrameRef.current !== null) cancelAnimationFrame(hoverFrameRef.current);
  }, []);

  const sortedSales = summary.points.map((point) => point.value).filter((value) => value > 0).sort((a, b) => b - a);
  const peakSales = sortedSales[0] || 1;
  const secondHighestSales = sortedSales[1] || 0;
  const hasClippedSales = secondHighestSales > 0 && peakSales > secondHighestSales * 4;
  const chartMax = hasClippedSales ? secondHighestSales * 1.25 : peakSales;
  const scaleSales = (value: number) => Math.min(Math.max(0, value), chartMax) / Math.max(1, chartMax);
  const formatAxisValue = (value: number) => value >= 1_000_000_000 ? `${(value / 1_000_000_000).toFixed(1)}B` : value >= 10_000_000 ? `${(value / 10_000_000).toFixed(1)}Cr` : value >= 100_000 ? `${(value / 100_000).toFixed(1)}L` : value >= 1_000 ? `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}k` : Number(value.toFixed(2)).toString();
  const yLabels = [chartMax, chartMax * .75, chartMax * .5, chartMax * .25, 0].map((value, index) => `${formatAxisValue(value)}${index === 0 && hasClippedSales ? "+" : ""}`);
  const labelCount = Math.max(2, Math.min(7, Math.floor(chartUnitScale * 1000 / 72)));
  const labelStep = Math.ceil((summary.points.length - 1) / (labelCount - 1));
  const chartCoordinates = summary.points.map((point, index) => {
    const x = summary.points.length === 1 ? 0 : (index / (summary.points.length - 1)) * 1000;
    return { x, y: chartViewHeight - scaleSales(point.value) * (chartViewHeight - 2), clipped: point.value > chartMax };
  });
  const chartPath = chartCoordinates.length
    ? chartCoordinates.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ")
    : "M 0 350 L 1000 350";
  const chartAreaPath = `${chartPath} L 1000 ${chartViewHeight} L 0 ${chartViewHeight} Z`;
  const activePointIndex = hoveredPoint;
  const activePoint = activePointIndex === null ? null : summary.points[activePointIndex];
  const activePointX = Math.min(96, Math.max(4, (activePointIndex ?? 0) / Math.max(1, summary.points.length - 1) * 100));
  // Tooltip is positioned relative to the chart container, while the SVG plot
  // occupies only the area above the bottom axis labels. Convert the data Y
  // coordinate into that plot area's percentage and lift the tooltip above it.
  const activePointY = (100 - scaleSales(activePoint?.value || 0) * 100) * 0.92;
  const updateHoveredPoint = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!chartRef.current || !summary.points.length) return;
    const bounds = chartRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    pendingHoverRatioRef.current = ratio;
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    setTooltipVisible(true);
    if (hoverFrameRef.current !== null) return;
    hoverFrameRef.current = requestAnimationFrame(() => {
      const nextRatio = pendingHoverRatioRef.current;
      const nextPoint = Math.round(nextRatio * (summary.points.length - 1));
      if (hoveredPointRef.current !== nextPoint) {
        hoveredPointRef.current = nextPoint;
        setHoveredPoint(nextPoint);
      }
      hoverFrameRef.current = null;
    });
  };
  const comparisonLabel = period === "This Week" ? "last week" : period === "This Month" ? "last month" : period === "This Quarter" ? "last quarter" : period === "Half Year" ? "last half year" : "last period";
  const salesChange = summary.previousSalesTotal > 0
    ? Math.round((Math.abs(summary.salesTotal - summary.previousSalesTotal) / summary.previousSalesTotal) * 100)
    : null;
  const salesDown = summary.salesTotal < summary.previousSalesTotal;
  const saleTypeTotal = saleTypeTotals.reduce((sum, item) => sum + item.amount, 0);
  const donutColors = ["#47698c", "#8fa9c1", "#dce2ea"];
  const positionWidgets = [
    { id: "receivable", title: "Total Receivable", value: money(summary.receivable), note: "Outstanding from customers", icon: "receivable" as const, href: undefined },
    { id: "payable", title: "Total Payable", value: money(summary.payable), note: "Outstanding to suppliers", icon: "payable" as const, href: undefined },
  ];
  const optionalWidgets = [
    { id: "expenses", title: "Expenses", value: money(summary.expenses), note: "Recorded expenses", icon: "expenses" as const, href: undefined },
    { id: "stock", title: "Stock Value", value: money(summary.stockValue), note: "Current inventory value", icon: "stock" as const, href: undefined },
    { id: "low-stock", title: "Low Stock Items", value: lowStockCount.toLocaleString("en-IN"), note: "View items low on stock", icon: "low-stock" as const, href: "/workspace/low-stock" },
    { id: "sales", title: "Total Sales", value: money(summary.salesTotal), note: "For selected period", icon: "sales" as const, href: undefined },
    { id: "cash-bank", title: "Cash & Bank", value: money(cashAndBank), note: "Available balance", icon: "cash" as const, href: undefined },
  ];
  const visibleWidgets = [...positionWidgets, ...optionalWidgets.filter((widget) => extraWidgets.includes(widget.id))];

  return (
    <main className="h-full min-h-0 overflow-y-auto bg-[#f1f4f8] p-2.5 text-[#1f2937] sm:px-5 sm:py-3 xl:px-6">
      <div className="mx-auto flex min-h-full max-w-[1600px] min-w-0 flex-col gap-3">
        <section className="shrink-0" aria-label="Business position">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="m-0 text-[15px] font-semibold text-[#24364b]">Business position</h2>
            <div ref={widgetMenuRef} className="relative">
              <button type="button" aria-expanded={widgetMenuOpen} aria-haspopup="menu" onClick={() => setWidgetMenuOpen((open) => !open)} className="rounded-md border border-[#dce2ea] bg-white px-3 py-1.5 text-[12px] font-medium text-[#315f83] shadow-sm hover:bg-[#f8fafc]">+ Add widget</button>
              {widgetMenuOpen && <div role="menu" aria-label="Add dashboard widget" className="absolute right-0 top-full z-30 mt-2 w-52 rounded-lg border border-[#dce2ea] bg-white p-1.5 shadow-lg">
                <p className="m-0 px-2.5 py-1.5 text-[12px] text-[#62748b]">Choose up to 3 widgets</p>
                {optionalWidgets.map((widget) => {
                  const selected = extraWidgets.includes(widget.id);
                  const limitReached = !selected && extraWidgets.length >= 3;
                  return <button key={widget.id} type="button" role="menuitemcheckbox" aria-checked={selected} disabled={limitReached} onClick={() => setExtraWidgets((current) => selected ? current.filter((id) => id !== widget.id) : current.length >= 3 ? current : [...current, widget.id])} className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[13px] text-[#24364b] hover:bg-[#f1f4f8] disabled:cursor-not-allowed disabled:opacity-45">
                    <span>{widget.title}</span><span className="text-[#315f83]">{selected ? "✓" : "+"}</span>
                  </button>;
                })}
              </div>}
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-2.5">
          {visibleWidgets.map(({ id, title, value, note, icon, href }) => <article key={id} className="flex min-w-0 items-center gap-3 rounded-lg border border-[#dce2ea] bg-white px-3.5 py-3 shadow-sm">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg  text-[#315f83]"><DashboardIcon name={icon} /></span>
            <div className="min-w-0"><span className="block text-[13px] text-[#62748b]">{title}</span><strong className="mt-1 block overflow-x-auto whitespace-nowrap text-[18px] font-bold leading-tight text-[#1f2937]">{loading ? "Loading…" : value}</strong>{href ? <Link href={href} className="mt-1 block text-[12px] font-medium text-[#315f83] hover:underline">{note}</Link> : <span className="mt-1 block truncate text-[12px] text-[#62748b]">{note}</span>}</div>
          </article>)}
          </div>
        </section>

        <div className="flex min-w-0 flex-auto flex-col">
        <section className="flex flex-auto flex-col overflow-hidden rounded-lg border border-[#dce2ea] bg-white px-3 pb-3 pt-3 shadow-sm sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
            <div>
              <span className="block text-[13px] text-[#62748b]">Total Sale</span>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <strong className="text-[22px] font-bold">{loading ? "Loading…" : money(summary.salesTotal)}</strong>
                {salesChange !== null && (
                  <span className={`rounded px-2 py-1 text-[12px] font-semibold ${salesDown ? "bg-[#fff0ee] text-[#b5473c]" : "bg-[#e6f5e9] text-[#287257]"}`}>
                    {salesChange}% {salesDown ? "less" : "more"} than {comparisonLabel}
                  </span>
                )}
              </div>
              {/* {hasClippedSales && <span className="mt-1 block text-[12px] text-[#62748b]">Highest point marked above scale; hover for exact value</span>} */}
            </div>
            <div role="tablist" aria-label="Sales chart period" className="grid w-full max-w-full grid-cols-3 sm:flex sm:w-auto sm:flex-wrap gap-0.5 rounded-md border border-[#dce2ea] bg-[#f1f3f6] p-1">
              {[["This Week", "This Week"], ["This Month", "This Month"], ["Last Month", "Last Month"], ["Quarter", "This Quarter"], ["Half Year", "Half Year"], ["This Year", "This Year"]].map(([label, value]) => (
                <button key={value} type="button" role="tab" aria-selected={period === value} onClick={() => setPeriod(value)} className={`rounded min-h-10 py-1.5 sm:min-h-0 sm:px-2.5 text-[12px] font-medium transition-colors ${period === value ? "bg-[#315f83] text-white shadow-sm" : "text-[#62748b] hover:bg-white"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex min-h-[220px] flex-auto gap-3">
            <div className="flex w-10 shrink-0 flex-col justify-between pb-7 pt-2 text-right text-[12px] text-[#62748b]">
              {yLabels.map((label, index) => (
                <span key={`axis-label-${index}`}>{label}</span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1 pb-7">
              <div className="absolute inset-x-0 top-2 bottom-7 flex flex-col justify-between">
                {yLabels.map((_, index) => (
                <span key={`axis-gridline-${index}`} className="border-t border-[#e2e8f0]" />
                ))}
              </div>
              {activePoint && (
                <div
                  className="pointer-events-none absolute z-20 rounded-md bg-[#26384b] px-2.5 py-1.5 text-center text-[12px] font-semibold leading-4 text-white shadow-md"
                  style={{ left: `clamp(72px, ${activePointX}%, 100% - 72px)`, top: `${activePointY}%`, opacity: tooltipVisible ? 1 : 0, transform: `translate(-50%, ${tooltipVisible ? "-100%" : "calc(-100% + 5px)"}) scale(${tooltipVisible ? 1 : 0.96})`, willChange: "left, top, transform, opacity", transition: "opacity 180ms ease, transform 210ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                >
                  <span className="block whitespace-nowrap">{activePoint.label}</span>
                  <span className="block whitespace-nowrap">{money(activePoint.value)}</span>
                  <span className="absolute bottom-[-5px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[5px] border-x-transparent border-t-[#26384b]" />
                </div>
              )}
              <svg
                ref={chartRef}
                className="absolute inset-0 z-0 h-[calc(100%-28px)] w-full overflow-visible"
                viewBox={`0 0 1000 ${chartViewHeight}`}
                preserveAspectRatio="none"
                role="img"
                aria-label="Sales chart"
                onPointerMove={updateHoveredPoint} onPointerDown={updateHoveredPoint}
                onMouseLeave={() => {
                  hoveredPointRef.current = null;
                  setTooltipVisible(false);
                  if (hoverFrameRef.current !== null) {
                    cancelAnimationFrame(hoverFrameRef.current);
                    hoverFrameRef.current = null;
                  }
                  tooltipTimerRef.current = setTimeout(() => {
                    setHoveredPoint(null);
                  }, 180);
                }}
              >
                <defs>
                  <linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#54769a" stopOpacity=".12" />
                    <stop offset="1" stopColor="#54769a" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <path
                  d={chartAreaPath}
                  fill="url(#sales-fill)"
                  className="transition-opacity duration-700 ease-out"
                  style={{ opacity: chartAnimated ? 1 : 0 }}
                />
                <path
                  d={chartPath}
                  fill="none"
                  stroke="#54769a"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  style={{ strokeDasharray: 1400, strokeDashoffset: chartAnimated ? 0 : 1400, transition: "stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                />
                {chartCoordinates.map((point, index) => (
                  <circle
                    key={`sales-point-${index}`}
                    cx={point.x}
                    cy={point.y}
                    r={(index === activePointIndex ? 4.5 : 4) / chartUnitScale}
                    fill={index === activePointIndex ? "#54769a" : "#fffdf9"}
                    stroke="#54769a"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    style={{ transition: "r 160ms ease, fill 160ms ease" }}
                  />
                ))}
                {chartCoordinates.map((point, index) => point.clipped ? <text key={`sales-clipped-${index}`} x={point.x} y={Math.max(12 / chartUnitScale, point.y - 7 / chartUnitScale)} textAnchor="middle" fill="#26384b" fontSize={12 / chartUnitScale} fontWeight="700">↑</text> : null)}
              </svg>
              <div className="absolute inset-x-0 bottom-0 flex justify-between text-[12px] text-[#62748b]">
                {summary.points.filter((_, index) => index === 0 || index === summary.points.length - 1 || index % labelStep === 0).map((point, index) => (
                  <span key={`chart-label-${point.label}-${index}`}>{point.label}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* <section className="flex min-h-[330px] flex-col rounded-lg border border-[#e8ddca] bg-[#fffdf9] px-5 py-[18px] shadow-sm">
          <h2 className="m-0 text-[18px] font-bold">Sales by Type</h2>
          <p className="mb-0 mt-1 text-[13px] text-[#71806e]">Share of recorded sales</p>
          <div className="flex min-h-0 flex-1 flex-wrap items-center justify-center gap-5 py-3 sm:justify-around">
            <div className="relative h-[178px] w-[178px] shrink-0 rounded-full" style={{ background: `conic-gradient(${saleTypeTotals.length ? saleTypeTotals.map((item, index) => `${donutColors[index]} ${saleTypeTotal ? (saleTypeTotals.slice(0, index).reduce((sum, entry) => sum + entry.amount, 0) / saleTypeTotal) * 100 : 0}% ${saleTypeTotal ? (saleTypeTotals.slice(0, index + 1).reduce((sum, entry) => sum + entry.amount, 0) / saleTypeTotal) * 100 : 0}%`).join(", ") : "#e8ddca 0% 100%"})` }} role="img" aria-label="Sales by type">
              <div className="absolute inset-[28px] flex flex-col items-center justify-center rounded-full bg-[#fffdf9] text-center"><strong className="max-w-full truncate text-[14px]">{loading ? "Loading…" : money(saleTypeTotal)}</strong><span className="mt-1 text-[12px] text-[#4e665d]">Total Sales</span></div>
            </div>
            <div className="min-w-[145px] flex-1">
              <div className="space-y-3">
                {saleTypeTotals.map((item, index) => <div key={item.label} className="flex items-center gap-2 text-[13px]"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: donutColors[index] }} /><span className="min-w-0 flex-1 truncate">{item.label}</span><strong>{saleTypeTotal ? ((item.amount / saleTypeTotal) * 100).toFixed(1) : "0.0"}%</strong></div>)}
                {!saleTypeTotals.length && <p className="text-sm text-[#71806e]">No sales recorded yet.</p>}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#e8ddca] pt-3">
                <div className="rounded-md bg-[#f7f2e8] px-2.5 py-2"><span className="block text-[10px] text-[#71806e]">Invoices</span><strong className="mt-0.5 block text-[14px]">{loading ? "—" : salesDetails.invoices.toLocaleString("en-IN")}</strong></div>
                <div className="rounded-md bg-[#f7f2e8] px-2.5 py-2"><span className="block text-[10px] text-[#71806e]">Received</span><strong className="mt-0.5 block text-[12px]">{loading ? "—" : money(salesDetails.received)}</strong></div>
                <div className="col-span-2 rounded-md bg-[#edf3eb] px-2.5 py-2"><span className="block text-[10px] text-[#71806e]">Outstanding balance</span><strong className="mt-0.5 block text-[12px]">{loading ? "—" : money(salesDetails.outstanding)}</strong></div>
              </div>
            </div>
          </div>
        </section> */}
        </div>

          <section className="flex flex-col overflow-hidden rounded-lg border border-[#dce2ea] bg-white px-3 pb-3 pt-3 shadow-sm sm:px-5">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-3">
            <div>
              <h2 className="m-0 text-[15px] font-semibold text-[#24364b]">Recent transactions</h2>
              <p className="mb-0 mt-1 text-[13px] text-[#62748b]">Latest activity across your business</p>
            </div>
            <Link href="/workspace/transactions" className="shrink-0 text-[13px] font-medium text-[#315f83] no-underline hover:underline">View all</Link>
          </div>
          <div className="mt-2 min-h-0 flex-1 overflow-auto">
            <table className="recent-transactions w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead className="bg-[#f1f4f8] text-[13px] uppercase tracking-wide text-[#52647a]">
                <tr>
                  {["Invoice No.", "Party", "Type", "Amount", "Status"].map((label) => <th key={label} className="px-3 py-2.5 font-semibold">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {recentTransactions.slice(0, 5).map((record) => {
                  const payload = record.payload;
                  const total = Number(payload.total ?? payload.amount ?? payload.totalAmount ?? 0);
                  const paid = Number(payload.paid ?? payload.received ?? 0);
                  const due = Number(payload.due ?? Math.max(0, total - paid));
                  const status = String(payload.paymentStatus || (due <= 0 && total > 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid"));
                  const type = record.resource === "sale-invoices" ? "Sale" : record.resource === "purchase-bills" ? "Purchase" : record.resource === "payment-in" ? "Payment In" : record.resource === "payment-out" ? "Payment Out" : "Expense";
                  const reference = String(payload.invoiceNo || payload.referenceNo || payload.expenseNo || record.title);
                  const previewHref = ["sale-invoices", "purchase-bills"].includes(record.resource) ? `/workspace/${record.resource}/${record.id}/preview` : undefined;
                  return (
                    <tr key={`${record.resource}-${record.id}`} className="border-b border-[#e2e8f0] last:border-0 hover:bg-[#f8fafc]">
                      <td className="whitespace-nowrap px-3 py-2.5">{previewHref ? <Link href={previewHref} className="text-[#315f83] no-underline hover:underline">{reference}</Link> : reference}</td>
                      <td className="px-3 py-2.5">{String(payload.party || payload.category || "—")}</td>
                      <td className="px-3 py-2.5 text-[16px] font-medium text-[#24364b]">{type}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">{money(total)}</td>
                      <td className="px-3 py-2.5"><span className="rounded px-2 py-1 text-[12px] text-[#344054]">{status}</span></td>
                    </tr>
                  );
                })}
                {!recentTransactions.length && <tr><td colSpan={5} className="px-3 py-10 text-center text-[#62748b]">No transactions to show yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        {/* <section className="shrink-0 overflow-hidden rounded-lg border border-[#e8ddca] bg-[#fffdf9] px-5 pb-5 pt-[18px] shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[14px] font-normal text-[#7b8272]">Most Used Reports</h2>
            <Link href="/workspace/reports" className="text-[14px] text-[#1b6a5d]">
              View All
            </Link>
          </div>
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {reports.map(([label, report]) => (
              <Link
                key={label}
                href={`/workspace/reports?report=${encodeURIComponent(report)}`}
                onClick={() => window.localStorage.setItem("vyaparflow-active-report", report)}
                className="flex h-[70px] items-center justify-between rounded-md border border-[#e8ddca] bg-[#fffdf9] px-4 text-[14px] text-[#173c39] transition-colors hover:border-blue-300 hover:bg-[#f7f2e8]"
              >
                <span>{label}</span>
                <ChevronRight size={20} className="text-[#1b6a5d]" />
              </Link>
            ))}
          </div>
        </section> */}
      </div>

    </main>
  );
}
