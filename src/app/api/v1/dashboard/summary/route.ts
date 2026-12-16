import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Line = { name?: unknown; qty?: unknown; price?: unknown };
const number = (value: unknown) => Number(value) || 0;
// Keep chart buckets in the business's calendar day. `toISOString()` shifts a
// locally-created midnight into the previous UTC date in timezones east of UTC,
// leaving every sales bucket at zero even though the total is correct.
const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || "";
  const period = url.searchParams.get("period") || "This Month";
  if (!(await requireBusinessAccess(businessId))) return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const now = new Date();
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  let chartEnd = new Date(end);
  let start = new Date(now);
  if (period === "Last Month") {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end.setDate(0);
    chartEnd = new Date(end);
  }
  else if (period === "This Week") {
    start.setDate(now.getDate() - now.getDay());
    chartEnd = new Date(start);
    chartEnd.setDate(start.getDate() + 6);
    chartEnd.setHours(23, 59, 59, 999);
  }
  else if (period === "This Quarter") start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  else if (period === "Half Year") start = new Date(now.getFullYear(), now.getMonth() < 6 ? 0 : 6, 1);
  else if (period === "Last 7 Days") start.setDate(now.getDate() - 6);
  else if (period === "This Year" || period === "This year") start = new Date(now.getFullYear(), 0, 1);
  else start = new Date(now.getFullYear(), now.getMonth(), 1);
  start.setHours(0, 0, 0, 0);
  if (period === "This Month") {
    chartEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    chartEnd.setHours(23, 59, 59, 999);
  }
  let comparisonStart = new Date(start);
  let comparisonEnd = new Date(start);
  comparisonEnd.setMilliseconds(-1);
  if (period === "This Month") {
    comparisonStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    comparisonEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  } else if (period === "This Week") {
    comparisonStart = new Date(start); comparisonStart.setDate(start.getDate() - 7);
    comparisonEnd = new Date(start); comparisonEnd.setMilliseconds(-1);
  } else if (period === "This Quarter") {
    comparisonStart = new Date(start); comparisonStart.setMonth(start.getMonth() - 3);
    comparisonEnd = new Date(start); comparisonEnd.setMilliseconds(-1);
  } else if (period === "Half Year") {
    comparisonStart = new Date(start); comparisonStart.setMonth(start.getMonth() - 6);
    comparisonEnd = new Date(start); comparisonEnd.setMilliseconds(-1);
  } else if (period === "This Year" || period === "This year") {
    comparisonStart = new Date(now.getFullYear() - 1, 0, 1);
    comparisonEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
  } else if (period === "Last Month") {
    comparisonStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    comparisonEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999);
  } else {
    const duration = end.getTime() - start.getTime() + 1;
    comparisonStart = new Date(start.getTime() - duration);
    comparisonEnd = new Date(start.getTime() - 1);
  }

  const records = await db.appRecord.findMany({
    where: { businessId, status: "ACTIVE", resource: { in: ["items", "sale-invoices", "purchase-bills", "sale-returns", "purchase-returns", "expenses", "stock-adjustments"] } },
    orderBy: { createdAt: "asc" },
  });
  const itemCosts = new Map<string, number>();
  let stockValue = 0;
  let receivable = 0;
  let payable = 0;
  let expenses = 0;
  let salesTotal = 0;
  let previousSalesTotal = 0;
  const salesByDay = new Map<string, number>();

  for (const record of records) {
    const payload = record.payload as Record<string, unknown>;
    if (record.resource === "items") {
      const cost = number(payload.purchasePrice || payload.stockAtPrice);
      itemCosts.set(record.title.trim().toLowerCase(), cost);
      stockValue += number(payload.openingQuantity) * cost;
      continue;
    }
    if (record.resource === "stock-adjustments") {
      const direction = payload.direction === "reduce" ? -1 : 1;
      stockValue += direction * number(payload.quantity) * number(payload.price);
      continue;
    }
    if (record.resource === "expenses") { expenses += number(payload.amount ?? payload.total); continue; }
    const lines = Array.isArray(payload.items) ? payload.items as Line[] : [];
    const total = number(payload.total) || lines.reduce((sum, line) => sum + number(line.qty) * number(line.price), 0);
    const due = number(payload.due);
    if (record.resource === "purchase-bills") {
      payable += due;
      for (const line of lines) stockValue += number(line.qty) * number(line.price);
      continue;
    }
    if (record.resource === "purchase-returns") {
      payable -= due || total;
      for (const line of lines) stockValue -= number(line.qty) * number(line.price);
      continue;
    }
    if (record.resource === "sale-returns") {
      receivable -= due || total;
      for (const line of lines) stockValue += number(line.qty) * (itemCosts.get(String(line.name || "").trim().toLowerCase()) || 0);
      continue;
    }
    if (record.resource !== "sale-invoices") continue;
    receivable += due;
    for (const line of lines) stockValue -= number(line.qty) * (itemCosts.get(String(line.name || "").trim().toLowerCase()) || 0);
    const transactionDate = new Date(String(payload.date || record.createdAt));
    if (transactionDate >= start && transactionDate <= end) {
      salesTotal += total;
      const key = dayKey(transactionDate);
      salesByDay.set(key, (salesByDay.get(key) || 0) + total);
    }
    if (transactionDate >= comparisonStart && transactionDate <= comparisonEnd) previousSalesTotal += total;
  }

  const points: { label: string; value: number }[] = [];
  for (const cursor = new Date(start); cursor <= chartEnd; cursor.setDate(cursor.getDate() + 1)) {
    const key = dayKey(cursor);
    points.push({ label: cursor.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), value: salesByDay.get(key) || 0 });
  }
  return NextResponse.json({ data: { receivable, payable, expenses, stockValue, salesTotal, previousSalesTotal, points } });
}
