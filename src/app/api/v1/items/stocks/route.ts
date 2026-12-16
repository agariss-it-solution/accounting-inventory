import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const number = (value: unknown) => Number(value) || 0;
const sameName = (left: unknown, right: string) =>
  String(left || "").trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || "";
  const firmId = url.searchParams.get("firmId");
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const [items, records] = await Promise.all([
    db.appRecord.findMany({ where: { businessId, resource: "items", status: "ACTIVE", ...(firmId ? { firmId } : {}) } }),
    db.appRecord.findMany({ where: { businessId, status: "ACTIVE", resource: { in: ["sale-invoices", "purchase-bills", "sale-returns", "purchase-returns", "stock-adjustments"] } } }),
  ]);
  const data = Object.fromEntries(items.map((item) => {
    let quantity = number((item.payload as Record<string, unknown>).openingQuantity);
    for (const record of records) {
      const payload = record.payload as Record<string, unknown>;
      if (record.resource === "stock-adjustments") {
        if (payload.itemId === item.id)
          quantity += (payload.direction === "reduce" ? -1 : 1) * number(payload.quantity);
        continue;
      }
      const lines = Array.isArray(payload.items) ? payload.items as { name?: unknown; qty?: unknown; freeQty?: unknown }[] : [];
      for (const line of lines) {
        if (!sameName(line.name, item.title)) continue;
        const addsStock = record.resource === "purchase-bills" || record.resource === "sale-returns";
        quantity += (addsStock ? 1 : -1) * (number(line.qty) + number(line.freeQty));
      }
    }
    return [item.id, quantity];
  }));
  return NextResponse.json({ data });
}
