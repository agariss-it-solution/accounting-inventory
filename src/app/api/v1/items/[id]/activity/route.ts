import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };
type ItemLine = { name?: unknown; qty?: unknown; freeQty?: unknown; price?: unknown };

const number = (value: unknown) => Number(value) || 0;
const sameName = (left: unknown, right: string) =>
  String(left || "").trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!(await requireBusinessAccess(businessId))) {
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  }

  const item = await db.appRecord.findFirst({
    where: { id, businessId, resource: "items", status: "ACTIVE" },
  });
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  const records = await db.appRecord.findMany({
    where: {
      businessId,
      status: "ACTIVE",
      resource: { in: ["sale-invoices", "purchase-bills", "sale-returns", "purchase-returns", "stock-adjustments"] },
    },
    orderBy: { createdAt: "desc" },
  });
  const itemPayload = item.payload as Record<string, unknown>;
  const isService = itemPayload.itemType === "service";
  const openingUnitCost = number(itemPayload.stockAtPrice || itemPayload.purchasePrice);
  const transactionUnitCost = number(itemPayload.purchasePrice || itemPayload.stockAtPrice);
  let stockQuantity = number(itemPayload.openingQuantity);
  let stockValue = stockQuantity * openingUnitCost;
  const transactions: Record<string, unknown>[] = [];

  for (const record of records) {
    const payload = record.payload as Record<string, unknown>;
    if (record.resource === "stock-adjustments") {
      if (payload.itemId !== item.id) continue;
      const quantity = number(payload.quantity);
      const price = number(payload.price || itemPayload.purchasePrice);
      const direction = payload.direction === "reduce" ? -1 : 1;
      stockQuantity += direction * quantity;
      stockValue += direction * quantity * price;
      transactions.push({
        id: record.id, recordId: record.id, resource: record.resource, type: direction > 0 ? "Stock added" : "Stock reduced", invoiceNo: "—",
        name: String(payload.details || "Stock adjustment"), date: payload.date || record.createdAt,
        quantity: direction * quantity, price, status: "Adjusted", createdAt: record.createdAt,
      });
      continue;
    }

    const lines = Array.isArray(payload.items) ? payload.items as ItemLine[] : [];
    for (const line of lines) {
      if (!sameName(line.name, item.title)) continue;
      const quantity = number(line.qty) + number(line.freeQty);
      const price = number(line.price);
      const addsStock = record.resource === "purchase-bills" || record.resource === "sale-returns";
      // Services are not inventory, so sales should keep their entered
      // quantity positive and must not subtract from stock.
      if (!isService) stockQuantity += addsStock ? quantity : -quantity;
      // Preserve the user-entered opening-stock price, but value subsequent
      // sales/returns at the item's purchase cost—not at the sale price or
      // at a legacy opening-stock price.
      const valuationPrice = record.resource === "purchase-bills" || record.resource === "purchase-returns"
        ? price
        : transactionUnitCost;
      if (!isService) stockValue += (addsStock ? 1 : -1) * quantity * valuationPrice;
      const type = record.resource === "purchase-bills" ? "Purchase" : record.resource === "sale-invoices" ? "Sale" : record.resource === "sale-returns" ? "Sale Return" : "Purchase Return";
      transactions.push({
        id: `${record.id}-${transactions.length}`, recordId: record.id, resource: record.resource, type,
        invoiceNo: payload.invoiceNo || record.title, name: payload.party || (addsStock ? "Supplier" : "Customer"),
        date: payload.date || record.createdAt, quantity: isService ? quantity : addsStock ? quantity : -quantity, price,
        status: payload.paymentStatus || (payload.paymentMode === "Credit" ? "Unpaid" : "Paid"), createdAt: record.createdAt,
      });
    }
  }
  transactions.sort((a, b) => new Date(String(b.createdAt)).getTime() - new Date(String(a.createdAt)).getTime());
  // The stock card represents the value of what is currently on hand. Using
  // the final quantity prevents an over-sold item from incorrectly displaying
  // a large positive value left over from its opening-stock valuation.
  stockValue = stockQuantity * transactionUnitCost;
  return NextResponse.json({ data: { item, stockQuantity, stockValue, transactions } });
}
