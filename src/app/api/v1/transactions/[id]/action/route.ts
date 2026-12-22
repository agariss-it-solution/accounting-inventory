import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };
type ReturnLine = {
  name?: unknown;
  qty?: unknown;
  unit?: unknown;
  price?: unknown;
  discount?: unknown;
  discountPercent?: unknown;
  tax?: unknown;
};
const sourceResources = new Set([
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "stock-adjustments",
  "estimates",
  "proforma-invoices",
  "sale-orders",
  "delivery-challans",
  "payment-in",
  "payment-out",
]);

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    businessId?: string;
    resource?: string;
    action?: string;
    items?: ReturnLine[];
    reason?: string;
  } | null;
  if (!body?.businessId || !body.resource || !body.action || !sourceResources.has(body.resource))
    return NextResponse.json({ error: "Invalid transaction action" }, { status: 400 });
  if (!(await requireBusinessAccess(body.businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (!["history", "details"].includes(body.action)) {
    const writeDenied = await requireBusinessWriteAccess(body.businessId);
    if (writeDenied) return writeDenied;
  }
  const source = await db.appRecord.findFirst({
    where: { id, businessId: body.businessId, resource: body.resource, status: "ACTIVE" },
  });
  if (!source) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  if (body.action === "history") {
    const history = await db.appRecord.findMany({
      where: { businessId: body.businessId, resource: "transaction-history", status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
    const events = history
      .filter((entry) => (entry.payload as Record<string, unknown>).transactionId === source.id)
      .map((entry) => entry.payload);
    return NextResponse.json({
      data: events.length ? events : [{ event: "Created", at: source.createdAt }],
    });
  }
  if (body.action === "details") return NextResponse.json({ data: source });
  if (source.resource === "payment-in" || source.resource === "payment-out")
    return NextResponse.json(
      { error: "This action is not available for payments" },
      { status: 400 },
    );
  const payload = source.payload as Record<string, unknown>;
  // Vyapar opens an editable debit/credit note from the original invoice. Do
  // not create the return until the user has kept only the returned items and
  // presses Save in that form.
  if (body.action === "convert-return" && source.resource === "purchase-bills") {
    return NextResponse.json({
      data: {
        ...source,
        resource: "purchase-returns",
        payload: {
          ...payload,
          sourceTransactionId: source.id,
          sourceInvoiceNo: payload.invoiceNo || source.title,
          sourceBillDate: payload.date || null,
          invoiceNo: `DR-${new Date().getTime()}`,
          paid: 0,
          due: Number(payload.total || 0),
          paymentStatus: "Open",
          date: new Date().toISOString().slice(0, 10),
        },
      },
    });
  }
  if (source.resource === "stock-adjustments")
    return NextResponse.json(
      { error: "This action is not available for stock adjustments" },
      { status: 400 },
    );
  if (source.resource === "delivery-challans" && body.action === "convert-sale") {
    return NextResponse.json({
      data: {
        ...source,
        resource: "sale-invoices",
        payload: {
          ...payload,
          sourceDeliveryChallanId: source.id,
          invoiceNo: `SALE-${new Date().getTime()}`,
          kind: "sale",
          paymentMode: "Credit",
          paymentStatus: "Unpaid",
          paid: 0,
          due: Number(payload.total || 0),
          date: new Date().toISOString().slice(0, 10),
        },
      },
    });
  }
  if (
    (source.resource === "estimates" ||
      source.resource === "proforma-invoices" ||
      source.resource === "sale-orders") &&
    (body.action === "convert-sale" || body.action === "convert-sale-order")
  ) {
    const toSale = body.action === "convert-sale";
    const row = await db.appRecord.create({
      data: {
        businessId: source.businessId,
        firmId: source.firmId,
        resource: toSale ? "sale-invoices" : "sale-orders",
        title: `${toSale ? "Sale" : "Sale order"} from ${source.title}`,
        payload: {
          ...payload,
          sourceTransactionId: source.id,
          kind: toSale ? "sale" : "sale-order",
          invoiceNo: `${toSale ? "SALE" : "SO"}-${new Date().getTime()}`,
          paymentStatus: toSale ? "Unpaid" : "Open",
          paid: 0,
          due: payload.total || 0,
          date: new Date().toISOString().slice(0, 10),
        } as Prisma.InputJsonValue,
      },
    });
    await db.$transaction([
      db.appRecord.update({
        where: { id: source.id },
        data: {
          payload: {
            ...payload,
            [toSale ? "convertedToSale" : "convertedToSaleOrder"]: row.id,
          } as Prisma.InputJsonValue,
        },
      }),
      db.appRecord.create({
        data: {
          businessId: source.businessId,
          firmId: source.firmId,
          resource: "transaction-history",
          title: `Converted ${source.title} to ${toSale ? "sale" : "sale order"}`,
          payload: {
            transactionId: row.id,
            sourceTransactionId: source.id,
            event: `Created from ${source.resource === "proforma-invoices" ? "proforma invoice" : source.resource === "sale-orders" ? "sale order" : "estimate"} as ${toSale ? "sale" : "sale order"}`,
            at: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      }),
    ]);
    return NextResponse.json({ data: row }, { status: 201 });
  }
  const isSale = source.resource === "sale-invoices" || source.resource === "sale-returns";
  const resource =
    body.action === "duplicate" ? source.resource : isSale ? "sale-returns" : "purchase-returns";
  const title = body.action === "duplicate" ? `${source.title} Copy` : `${source.title} Return`;
  const isSaleReturn = body.action !== "duplicate" && resource === "sale-returns";
  const sourceItems = Array.isArray(payload.items) ? (payload.items as ReturnLine[]) : [];
  let returnedItems = sourceItems;
  let returnTotal = Number(payload.total || 0);

  if (isSaleReturn && Array.isArray(body.items)) {
    const previousReturns = await db.appRecord.findMany({
      where: { businessId: source.businessId, resource: "sale-returns", status: "ACTIVE" },
      select: { payload: true },
    });
    const alreadyReturned = new Map<string, number>();
    previousReturns.forEach((entry) => {
      const returnPayload = entry.payload as Record<string, unknown>;
      if (returnPayload.sourceTransactionId !== source.id) return;
      const lines = Array.isArray(returnPayload.items) ? (returnPayload.items as ReturnLine[]) : [];
      lines.forEach((line) => {
        const key = String(line.name || "")
          .trim()
          .toLowerCase();
        alreadyReturned.set(key, (alreadyReturned.get(key) || 0) + Number(line.qty || 0));
      });
    });
    const sourceByName = new Map(
      sourceItems.map((line) => [
        String(line.name || "")
          .trim()
          .toLowerCase(),
        line,
      ]),
    );
    returnedItems = body.items
      .map((line) => {
        const key = String(line.name || "")
          .trim()
          .toLowerCase();
        const sourceLine = sourceByName.get(key);
        const qty = Number(line.qty || 0);
        if (!sourceLine || !key || qty <= 0) return null;
        const remaining = Number(sourceLine.qty || 0) - (alreadyReturned.get(key) || 0);
        if (qty > remaining) return null;
        return {
          ...sourceLine,
          qty,
          unit: String(line.unit || sourceLine.unit || "NONE"),
        };
      })
      .filter(Boolean) as ReturnLine[];
    if (!returnedItems.length)
      return NextResponse.json(
        { error: "Select at least one item with a quantity that is still available to return." },
        { status: 400 },
      );
    if (returnedItems.length !== body.items.filter((line) => Number(line.qty || 0) > 0).length)
      return NextResponse.json(
        {
          error:
            "One or more return quantities exceed the quantity available on the original invoice.",
        },
        { status: 400 },
      );
    returnTotal = returnedItems.reduce((sum, line) => {
      const qty = Number(line.qty || 0);
      const price = Number(line.price || 0);
      const discount =
        Number(line.discount || 0) + (qty * price * Number(line.discountPercent || 0)) / 100;
      const taxable = Math.max(0, qty * price - discount);
      return sum + taxable + (taxable * Number(line.tax || 0)) / 100;
    }, 0);
  }
  const row = await db.appRecord.create({
    data: {
      businessId: source.businessId,
      firmId: source.firmId,
      resource,
      title,
      payload: {
        ...payload,
        sourceTransactionId: source.id,
        sourceInvoiceNo: payload.invoiceNo || source.title,
        invoiceNo: isSaleReturn ? `CN-${new Date().getTime()}` : title,
        items: isSaleReturn ? returnedItems : payload.items,
        subTotal: isSaleReturn ? returnTotal : payload.subTotal,
        total: isSaleReturn ? returnTotal : payload.total,
        creditAmount: isSaleReturn ? returnTotal : payload.creditAmount,
        returnReason: isSaleReturn ? String(body.reason || "") : payload.returnReason,
        kind:
          body.action === "duplicate" ? payload.kind : isSale ? "sale-return" : "purchase-return",
        paymentStatus: isSaleReturn ? "Credit Note" : payload.paymentStatus,
        paid: isSaleReturn ? 0 : payload.paid,
        due: isSaleReturn ? 0 : payload.due,
        date: new Date().toISOString().slice(0, 10),
      } as Prisma.InputJsonValue,
    },
  });
  await db.appRecord.create({
    data: {
      businessId: source.businessId,
      firmId: source.firmId,
      resource: "transaction-history",
      title:
        body.action === "duplicate"
          ? `Duplicated ${source.title}`
          : `Converted ${source.title} to return`,
      payload: {
        transactionId: row.id,
        sourceTransactionId: source.id,
        event: body.action === "duplicate" ? "Created from duplicate" : "Created as return",
        at: new Date().toISOString(),
      } as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ data: row }, { status: 201 });
}
