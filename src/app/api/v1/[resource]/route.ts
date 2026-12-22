import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { syncCatalogPriceFromLines } from "@/lib/catalogPrices";
import { calculatePartyBalance, groupPartyRecords } from "@/lib/partyLedger";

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
  "expenses",
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "stock-adjustments",
]);
const lineItemResources = new Set([
  "sale-invoices",
  "purchase-bills",
  "sale-returns",
  "purchase-returns",
  "sale-orders",
  "delivery-challans",
  "estimates",
  "proforma-invoices",
  "purchase-orders",
]);
const defaultUnits = [
  ["BAGS", "Bag"],
  ["BOTTLES", "Btl"],
  ["BOX", "Box"],
  ["BUNDLES", "Bdl"],
  ["CANS", "Can"],
  ["CARTONS", "Ctn"],
  ["CUBIC METER", "Mtq"],
  ["DAY", "Day"],
  ["DOZENS", "Dzn"],
  ["GRAMMES", "Gm"],
  ["HOUR", "Hur"],
  ["KILOGRAMS", "Kg"],
  ["KILOMETER", "Kmt"],
  ["LITRE", "Ltr"],
  ["METERS", "Mtr"],
  ["MILLILITRE", "Ml"],
  ["NUMBERS", "Nos"],
  ["PACKS", "Pac"],
  ["PAIRS", "Prs"],
  ["PIECES", "Pcs"],
  ["QUINTAL", "Qtl"],
  ["ROLLS", "Rol"],
  ["SERVICE", "Ser"],
  ["SET", "Set"],
  ["SQUARE FEET", "Sqf"],
  ["SQUARE METERS", "Sqm"],
  ["TABLETS", "Tbs"],
  ["TON / METRIC TON", "Ton"],
  ["UNIT", "Unit"],
] as const;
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
async function validatePurchaseReturn(businessId: string, payload: Record<string, unknown>) {
  const sourceId = String(payload.sourceTransactionId || "");
  if (!sourceId) return null; // Manual debit notes may not be tied to a bill.
  const source = await db.appRecord.findFirst({
    where: { id: sourceId, businessId, resource: "purchase-bills", status: "ACTIVE" },
  });
  if (!source) return "The original purchase invoice could not be found.";
  const sourceLines = Array.isArray((source.payload as Record<string, unknown>).items)
    ? ((source.payload as Record<string, unknown>).items as Record<string, unknown>[])
    : [];
  const existing = await db.appRecord.findMany({
    where: { businessId, resource: "purchase-returns", status: "ACTIVE" },
    select: { payload: true },
  });
  const returned = new Map<string, number>();
  for (const record of existing) {
    const returnPayload = record.payload as Record<string, unknown>;
    if (String(returnPayload.sourceTransactionId || "") !== sourceId) continue;
    const returnLines = Array.isArray(returnPayload.items)
      ? (returnPayload.items as Record<string, unknown>[])
      : [];
    returnLines.forEach((line) => {
      const key = String(line.name || "")
        .trim()
        .toLowerCase();
      returned.set(
        key,
        (returned.get(key) || 0) + Number(line.qty || 0) + Number(line.freeQty || 0),
      );
    });
  }
  const sourceByName = new Map(
    sourceLines.map((line) => [
      String(line.name || "")
        .trim()
        .toLowerCase(),
      Number(line.qty || 0) + Number(line.freeQty || 0),
    ]),
  );
  const submitted = Array.isArray(payload.items)
    ? (payload.items as Record<string, unknown>[])
    : [];
  return submitted.some((line) => {
    const key = String(line.name || "")
      .trim()
      .toLowerCase();
    return (
      !key ||
      !sourceByName.has(key) ||
      Number(line.qty || 0) + Number(line.freeQty || 0) + (returned.get(key) || 0) >
        (sourceByName.get(key) || 0)
    );
  })
    ? "A return quantity cannot exceed the quantity remaining on the original purchase invoice."
    : null;
}
const schema = z.object({
  businessId: z.string().min(1),
  firmId: z.string().optional().nullable(),
  invoiceNumberToken: z.string().optional(),
  title: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});
type Ctx = { params: Promise<{ resource: string }> };
async function access(businessId: string) {
  return requireBusinessAccess(businessId);
}
export async function GET(req: Request, ctx: Ctx) {
  const { resource } = await ctx.params;
  if (!allowed.has(resource))
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const url = new URL(req.url),
    businessId = url.searchParams.get("businessId") || "",
    firmId = url.searchParams.get("firmId");
  if (!businessId || !(await access(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (resource === "items") {
    const purchaseBills = await db.appRecord.findMany({
      where: {
        resource: "purchase-bills",
        businessId,
        status: "ACTIVE",
        ...(firmId ? { firmId } : {}),
      },
      select: { firmId: true, payload: true },
    });
    for (const bill of purchaseBills)
      await syncCatalogPriceFromLines(
        businessId,
        bill.firmId,
        bill.payload as Record<string, unknown>,
        "purchasePrice",
        { createMissing: true, updateExisting: false },
      );
  }
  if (resource === "units") {
    const unitFirmId = firmId || null;
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`unit-defaults:${businessId}:${unitFirmId || "default"}`} )::bigint)`;
      const existing = await tx.appRecord.findMany({
        where: { resource: "units", businessId, firmId: unitFirmId },
        select: { title: true },
      });
      const names = new Set(existing.map((row) => row.title.trim().toLocaleLowerCase()));
      const missing = defaultUnits.filter(([title]) => !names.has(title.toLocaleLowerCase()));
      if (missing.length) {
        await tx.appRecord.createMany({
          data: missing.map(([title, shortName]) => ({
            resource: "units",
            businessId,
            firmId: unitFirmId,
            title,
            status: "ACTIVE",
            payload: { shortName },
          })),
        });
      }
    });
  }
  if (resource === "cheques") {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cheque-backfill:${businessId}:${firmId || "all"}`} )::bigint)`;
      const [sourceRows, existingCheques] = await Promise.all([
        tx.appRecord.findMany({
          where: {
            businessId,
            resource: {
              in: ["sale-invoices", "purchase-bills", "expenses", "payment-in", "payment-out"],
            },
            status: "ACTIVE",
            ...(firmId ? { firmId } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 1000,
        }),
        tx.appRecord.findMany({
          where: {
            businessId,
            resource: "cheques",
            status: "ACTIVE",
            ...(firmId ? { firmId } : {}),
          },
          select: { payload: true },
        }),
      ]);
      const linkedIds = new Set(
        existingCheques
          .map((row) => String((row.payload as Record<string, unknown>).sourceTransactionId || ""))
          .filter(Boolean),
      );
      const missing = sourceRows.flatMap((row) => {
        if (linkedIds.has(row.id)) return [];
        const payload = row.payload as Record<string, unknown>;
        if (String(payload.paymentType || "").toLowerCase() !== "cheque") return [];
        const isPaymentRecord = row.resource === "payment-in" || row.resource === "payment-out";
        const amount = isPaymentRecord
          ? Number(payload.totalAmount ?? payload.amount ?? 0)
          : Number(
              payload.paid ??
                (payload.paymentStatus === "Paid"
                  ? payload.total
                  : row.resource === "expenses" && payload.paymentStatus !== "Unpaid"
                    ? payload.total
                    : 0) ??
                0,
            );
        if (!(amount > 0)) return [];
        const referenceNo = String(
          payload.referenceNo ||
            payload.receiptNo ||
            payload.invoiceNo ||
            payload.expenseNo ||
            row.title,
        ).trim();
        return [
          {
            resource: "cheques",
            businessId,
            firmId: row.firmId,
            title: referenceNo,
            status: "ACTIVE" as const,
            payload: {
              chequeNo: referenceNo,
              chequeType: ["sale-invoices", "payment-in"].includes(row.resource)
                ? "Received"
                : "Issued",
              name: String(payload.category || payload.party || row.title),
              amount,
              date: String(payload.date || row.createdAt.toISOString().slice(0, 10)),
              party: String(payload.party || ""),
              sourceTransactionId: row.id,
              sourceResource: row.resource,
              status: "Pending",
              backfilled: true,
            } as Prisma.InputJsonValue,
          },
        ];
      });
      if (missing.length) await tx.appRecord.createMany({ data: missing });
    });
  }
  const rows = await db.appRecord.findMany({
    where: {
      resource,
      businessId,
      ...(resource === "cheques" ? { status: "ACTIVE" as const } : {}),
      ...(firmId ? { firmId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  if (resource === "parties") {
    const ledgerRecords = await db.appRecord.findMany({
      where: {
        businessId,
        status: "ACTIVE",
        resource: {
          in: [
            "sale-invoices",
            "sale-returns",
            "purchase-bills",
            "purchase-returns",
            "payment-in",
            "payment-out",
          ],
        },
        ...(firmId ? { firmId } : {}),
      },
      select: { resource: true, payload: true },
    });
    const recordsByParty = groupPartyRecords(rows, ledgerRecords);
    const partiesWithBalance = rows.map((party) => {
      const payload = party.payload as Record<string, unknown>;
      const balance = calculatePartyBalance(
        payload.openingBalance,
        recordsByParty.get(party.id) || [],
      );
      return { ...party, payload: { ...payload, balance, currentBalance: balance } };
    });
    return NextResponse.json({ data: partiesWithBalance });
  }
  return NextResponse.json({ data: rows });
}
export async function POST(req: Request, ctx: Ctx) {
  const { resource } = await ctx.params;
  if (!allowed.has(resource))
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid record", details: parsed.error.flatten() },
      { status: 400 },
    );
  const d = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(d.businessId);
  if (writeDenied) return writeDenied;
  if (lineItemResources.has(resource) && hasInvalidLineItems(d.payload))
    return NextResponse.json(
      { error: "Every item must have a quantity greater than zero." },
      { status: 400 },
    );
  const membership = await access(d.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (resource === "purchase-returns") {
    const returnError = await validatePurchaseReturn(d.businessId, d.payload);
    if (returnError) return NextResponse.json({ error: returnError }, { status: 400 });
  }
  if (d.firmId) {
    const firm = await db.firm.findFirst({ where: { id: d.firmId, businessId: d.businessId } });
    if (!firm)
      return NextResponse.json({ error: "Firm does not belong to this business" }, { status: 400 });
  }
  let row;
  if (resource === "sale-invoices") {
    const normalizedInvoiceNo = String(d.payload.invoiceNo || d.title)
      .trim()
      .toLocaleLowerCase();
    row = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sale-invoice-number:${d.businessId}`} )::bigint)`;
      const records = await tx.appRecord.findMany({
        where: {
          businessId: d.businessId,
          resource: { in: ["sale-invoices", "sale-invoice-number-reservations"] },
        },
        select: { resource: true, title: true, payload: true },
      });
      const duplicate = records.some((record) => {
        if (record.resource !== "sale-invoices") return false;
        const payload = record.payload as Record<string, unknown>;
        return [record.title, String(payload.invoiceNo || "")].some(
          (number) => number.trim().toLocaleLowerCase() === normalizedInvoiceNo,
        );
      });
      const reservation = records.find(
        (record) =>
          record.resource === "sale-invoice-number-reservations" &&
          record.title.trim().toLocaleLowerCase() === normalizedInvoiceNo,
      );
      const reservationPayload = reservation?.payload as Record<string, unknown> | undefined;
      const reservationMismatch =
        Boolean(reservation) &&
        String(reservationPayload?.reservationToken || "") !== String(d.invoiceNumberToken || "");

      if (duplicate || reservationMismatch) return null;

      return tx.appRecord.create({
        data: {
          resource,
          businessId: d.businessId,
          firmId: d.firmId || null,
          title: d.title,
          payload: {
            ...d.payload,
            createdByUserId: membership.user.id,
            createdByName: membership.user.name,
          } as Prisma.InputJsonValue,
          status: d.status || "ACTIVE",
        },
      });
    });
    if (!row) {
      return NextResponse.json(
        {
          error: "This invoice number is already used or reserved. Please use a different number.",
        },
        { status: 409 },
      );
    }
  } else {
    row = await db.appRecord.create({
      data: {
        resource,
        businessId: d.businessId,
        firmId: d.firmId || null,
        title: d.title,
        payload: {
          ...d.payload,
          createdByUserId: membership.user.id,
          createdByName: membership.user.name,
        } as Prisma.InputJsonValue,
        status: d.status || "ACTIVE",
      },
    });
  }
  if (resource === "purchase-bills" || resource === "sale-invoices")
    await syncCatalogPriceFromLines(
      d.businessId,
      d.firmId,
      d.payload,
      resource === "purchase-bills" ? "purchasePrice" : "salePrice",
    );
  if (resource === "sale-invoices" && d.payload.sourceDeliveryChallanId) {
    const sourceDeliveryChallanId = String(d.payload.sourceDeliveryChallanId);
    const source = await db.appRecord.findFirst({
      where: {
        id: sourceDeliveryChallanId,
        businessId: d.businessId,
        resource: "delivery-challans",
      },
      select: { id: true, payload: true },
    });
    if (source) {
      const sourcePayload = source.payload as Record<string, unknown>;
      await db.appRecord.update({
        where: { id: source.id },
        data: {
          payload: {
            ...sourcePayload,
            convertedToSale: row.id,
            convertedToInvoiceNo: String(d.payload.invoiceNo || d.title),
            convertedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
    }
  }
  if (transactionResources.has(resource)) {
    await db.appRecord.create({
      data: {
        resource: "transaction-history",
        businessId: d.businessId,
        firmId: d.firmId || null,
        title: `Created ${row.title}`,
        payload: { transactionId: row.id, event: "Created", at: new Date().toISOString() },
      },
    });
  }
  return NextResponse.json({ data: row }, { status: 201 });
}
