import { NextResponse } from "next/server";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { syncCatalogPriceFromLines } from "@/lib/catalogPrices";
type Ctx = { params: Promise<{ resource: string; id: string }> };
const schema = z.object({
  businessId: z.string().min(1),
  title: z.string().min(1).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});
const allowed = new Set([
  "parties",
  "items",
  "item-categories",
  "stock-adjustments",
  "sale-invoices",
  "estimates",
  "proforma-invoices",
  "payment-in",
  "sale-orders",
  "delivery-challans",
  "sale-returns",
  "purchase-bills",
  "payment-out",
  "bank-accounts",
  "bank-transactions",
  "cash-in-hand",
  "cheques",
  "loan-accounts",
  "loan-transactions",
  "expenses",
  "expense-categories",
  "purchase-orders",
  "purchase-returns",
  "cashbook",
  "payment-transactions",
  "plans",
  "settings",
  "backup-restore",
  "share-data",
  "import-data",
  "export-data",
  "barcode-utility",
  "stock-summary",
  "low-stock",
  "vyapar-network",
  "whatsapp-connect",
  "units",
  "transaction-history",
]);
const transactionResources = new Set([
  "bank-transactions",
  "expenses",
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "stock-adjustments",
]);
const itemReferenceResources = [
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "sale-orders",
  "purchase-orders",
  "estimates",
  "proforma-invoices",
  "delivery-challans",
  "stock-adjustments",
];
const lineItemResources = new Set([
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "sale-orders",
  "estimates",
  "proforma-invoices",
  "purchase-orders",
]);
function hasInvalidLineItems(payload: Record<string, unknown>) {
  const items = payload.items;
  if (!Array.isArray(items) || !items.length) return true;
  return items.some((item) => {
    if (!item || typeof item !== "object") return true;
    const line = item as Record<string, unknown>;
    return (
      !String(line.name || "").trim() || !Number.isFinite(Number(line.qty)) || Number(line.qty) <= 0
    );
  });
}
export async function GET(req: Request, ctx: Ctx) {
  const { resource, id } = await ctx.params;
  if (!allowed.has(resource))
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  const businessId = new URL(req.url).searchParams.get("businessId") || "";
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const row = await db.appRecord.findFirst({ where: { id, resource, businessId } });
  if (!row) return NextResponse.json({ error: "Record not found" }, { status: 404 });
  return NextResponse.json({ data: row });
}
export async function PATCH(req: Request, ctx: Ctx) {
  const { resource, id } = await ctx.params;
  if (!allowed.has(resource))
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  const d = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(d.businessId);
  if (writeDenied) return writeDenied;
  if (d.payload && lineItemResources.has(resource) && hasInvalidLineItems(d.payload))
    return NextResponse.json(
      { error: "Every item must have a quantity greater than zero." },
      { status: 400 },
    );
  if (!(await requireBusinessAccess(d.businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const exists = await db.appRecord.findFirst({
    where: { id, resource, businessId: d.businessId },
  });
  if (!exists) return NextResponse.json({ error: "Record not found" }, { status: 404 });
  const row = await db.appRecord.update({
    where: { id },
    data: {
      ...(d.title ? { title: d.title } : {}),
      ...(d.payload ? { payload: d.payload as Prisma.InputJsonValue } : {}),
      ...(d.status ? { status: d.status } : {}),
    },
  });
  if ((resource === "purchase-bills" || resource === "sale-invoices") && d.payload)
    await syncCatalogPriceFromLines(
      d.businessId,
      exists.firmId,
      d.payload,
      resource === "purchase-bills" ? "purchasePrice" : "salePrice",
    );
  if (transactionResources.has(resource)) {
    await db.appRecord.create({
      data: {
        resource: "transaction-history",
        businessId: d.businessId,
        firmId: exists.firmId,
        title: `Updated ${row.title}`,
        payload: { transactionId: row.id, event: "Updated", at: new Date().toISOString() },
      },
    });
  }
  return NextResponse.json({ data: row });
}
export async function DELETE(req: Request, ctx: Ctx) {
  const { resource, id } = await ctx.params;
  if (!allowed.has(resource))
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  const businessId = new URL(req.url).searchParams.get("businessId") || "";
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const exists = await db.appRecord.findFirst({ where: { id, resource, businessId } });
  if (!exists) return NextResponse.json({ error: "Record not found" }, { status: 404 });
  if (resource === "item-categories") {
    const items = await db.appRecord.findMany({
      where: {
        businessId,
        firmId: exists.firmId,
        resource: "items",
        status: "ACTIVE",
      },
      select: { payload: true },
    });
    const categoryName = exists.title.trim().toLocaleLowerCase();
    const hasAssignedItems = items.some((item) => {
      const payload = item.payload as Record<string, unknown>;
      return (
        String(payload.category || "")
          .trim()
          .toLocaleLowerCase() === categoryName
      );
    });
    if (hasAssignedItems)
      return NextResponse.json(
        {
          error:
            "This category cannot be deleted because it has items under it. Please move them to another category and try again.",
        },
        { status: 409 },
      );
  }
  if (resource === "items") {
    const references = await db.appRecord.findMany({
      where: {
        businessId,
        firmId: exists.firmId,
        status: "ACTIVE",
        resource: { in: itemReferenceResources },
      },
      select: { resource: true, payload: true },
    });
    const itemName = exists.title.trim().toLocaleLowerCase();
    const isInUse = references.some((record) => {
      const payload = record.payload as Record<string, unknown>;
      if (record.resource === "stock-adjustments") return payload.itemId === id;
      const lines = Array.isArray(payload.items)
        ? (payload.items as Record<string, unknown>[])
        : [];
      return lines.some(
        (line) =>
          String(line.name || "")
            .trim()
            .toLocaleLowerCase() === itemName,
      );
    });
    if (isInUse)
      return NextResponse.json(
        {
          error:
            "This item cannot be deleted because it is already used in transactions. Please delete all transactions before deleting the item.",
        },
        { status: 409 },
      );
  }
  await db.$transaction([
    db.appRecord.update({ where: { id }, data: { status: "ARCHIVED" } }),
    ...(transactionResources.has(resource)
      ? [
          db.appRecord.create({
            data: {
              resource: "transaction-history",
              businessId,
              firmId: exists.firmId,
              title: `Deleted ${exists.title}`,
              payload: { transactionId: id, event: "Deleted", at: new Date().toISOString() },
            },
          }),
        ]
      : []),
  ]);
  return NextResponse.json({ data: { success: true } });
}
