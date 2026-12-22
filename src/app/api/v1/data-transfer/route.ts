import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { currentUser, requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { TRANSFER_RESOURCES } from "@/lib/dataTransfer";
import { createExcelWorkbook } from "@/lib/excelExport";

const supported = new Set<string>(TRANSFER_RESOURCES);
type TransferRecord = {
  id?: string;
  sourceId?: string;
  resource: string;
  firmId?: string | null;
  title: string;
  status?: "ACTIVE" | "ARCHIVED";
  payload: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
};
type TransferBundle = {
  format: "vyaparflow-data";
  version: 1;
  exportedAt?: string;
  business?: { id?: string; name?: string; legalName?: string | null; gstin?: string | null };
  firms?: { id?: string; name: string; gstin?: string | null; stateCode?: string | null }[];
  records: TransferRecord[];
};

function csvCell(value: unknown) {
  const text =
    value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}
const fieldLabels: Record<string, string> = {
  baseUnit: "Base Unit",
  salePrice: "Sale Price",
  purchasePrice: "Purchase Price",
  minimumStock: "Minimum Stock",
  currentStock: "Current Stock",
  openingStock: "Opening Stock",
  itemCode: "Item Code",
  partyName: "Party Name",
  invoiceNo: "Invoice No.",
  billNo: "Bill No.",
  expenseNo: "Expense No.",
  orderNo: "Order No.",
  referenceNo: "Reference No.",
  paymentType: "Payment Type",
  paymentMode: "Payment Mode",
  paymentStatus: "Payment Status",
  gstin: "GSTIN",
  hsn: "HSN/SAC",
  hsnSac: "HSN/SAC",
  sac: "SAC",
  taxRate: "Tax Rate",
  taxAmount: "Tax Amount",
  discountPercent: "Discount %",
  dueDate: "Due Date",
  balanceDue: "Balance Due",
  accountNo: "Account No.",
  ifscCode: "IFSC Code",
  bankName: "Bank Name",
  accountHolderName: "Account Holder Name",
  isService: "Service Item",
  isInclusiveTax: "Tax Inclusive",
};
function userFieldLabel(field: string) {
  if (fieldLabels[field]) return fieldLabels[field];
  return field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\bhsn\b/gi, "HSN")
    .replace(/\bsac\b/gi, "SAC")
    .replace(/\bgst\b/gi, "GST")
    .replace(/\b(id|sku|mrp|tcs|tds|cgst|sgst|igst)\b/gi, (word) => word.toUpperCase())
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function isInternalField(field: string) {
  return (
    field === "id" ||
    /Id$/.test(field) ||
    /_id$/i.test(field) ||
    /^(deletedAt|updatedAt)$/i.test(field)
  );
}
function recordNameLabel(resource: string) {
  const labels: Record<string, string> = {
    parties: "Party Name",
    items: "Item Name",
    "sale-invoices": "Invoice No.",
    "purchase-bills": "Bill No.",
    expenses: "Expense No.",
    "sale-orders": "Order No.",
    "purchase-orders": "Order No.",
    "bank-accounts": "Account Name",
    "loan-accounts": "Account Name",
    "expense-categories": "Category Name",
    "item-categories": "Category Name",
    "sale-returns": "Credit Note No.",
    "purchase-returns": "Debit Note No.",
    "payment-in": "Receipt No.",
    "payment-out": "Payment No.",
    cashbook: "Entry No.",
    "bank-transactions": "Transaction No.",
    "loan-transactions": "Transaction No.",
    cheques: "Cheque No.",
    "stock-adjustments": "Adjustment No.",
    estimates: "Estimate No.",
    "proforma-invoices": "Proforma Invoice No.",
  };
  return labels[resource] || "Name / Reference";
}
function remapReferences(value: unknown, idMap: Map<string, string>, fieldName = ""): unknown {
  if (typeof value === "string")
    return /(?:^id$|ids?$)/i.test(fieldName) ? idMap.get(value) || value : value;
  if (Array.isArray(value)) return value.map((entry) => remapReferences(entry, idMap, fieldName));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, remapReferences(entry, idMap, key)]),
    );
  return value;
}
function comparable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(comparable).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${comparable((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const url = new URL(req.url);
  const businessId = url.searchParams.get("businessId") || "";
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const format = url.searchParams.get("format") || "json";
  const resource = url.searchParams.get("resource") || "";
  if (format === "preview") {
    if (resource === "all") {
      const counts = await db.appRecord.groupBy({
        by: ["resource"],
        where: { businessId, resource: { in: [...supported] } },
        _count: { _all: true },
      });
      return NextResponse.json({
        data: {
          resources: counts.map((entry) => ({
            resource: entry.resource,
            count: entry._count._all,
          })),
        },
      });
    }
    if (!supported.has(resource))
      return NextResponse.json(
        { error: "Select a supported data type for the preview." },
        { status: 400 },
      );
    const rawLimit = Number(url.searchParams.get("limit") || 50);
    const rawOffset = Number(url.searchParams.get("offset") || 0);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const [total, rows, firms] = await Promise.all([
      db.appRecord.count({ where: { businessId, resource } }),
      db.appRecord.findMany({
        where: { businessId, resource },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      db.firm.findMany({ where: { businessId }, select: { id: true, name: true } }),
    ]);
    const firmNames = new Map(firms.map((firm) => [firm.id, firm.name]));
    return NextResponse.json({
      data: {
        resource,
        total,
        offset,
        limit,
        records: rows.map((row) => ({
          id: row.id,
          title: row.title,
          status: row.status,
          createdAt: row.createdAt.toISOString(),
          firm: firmNames.get(row.firmId || "") || "",
          payload: row.payload,
        })),
      },
    });
  }
  if (format === "csv" || format === "xlsx") {
    if (!supported.has(resource))
      return NextResponse.json(
        { error: "Select a supported data type for export." },
        { status: 400 },
      );
    const [rows, firms] = await Promise.all([
      db.appRecord.findMany({ where: { businessId, resource }, orderBy: { createdAt: "asc" } }),
      db.firm.findMany({ where: { businessId }, select: { id: true, name: true } }),
    ]);
    const preferredFields = [
      "date",
      "invoiceNo",
      "billNo",
      "expenseNo",
      "orderNo",
      "party",
      "partyName",
      "name",
      "itemName",
      "category",
      "categoryName",
      "description",
      "paymentMode",
      "paymentType",
      "quantity",
      "qty",
      "unit",
      "price",
      "salePrice",
      "purchasePrice",
      "discount",
      "taxRate",
      "taxAmount",
      "total",
      "paid",
      "received",
      "due",
      "balance",
    ];
    const preferredOrder = new Map(preferredFields.map((key, index) => [key, index]));
    const keys = [
      ...new Set(
        rows.flatMap((row) => Object.keys((row.payload || {}) as Record<string, unknown>)),
      ),
    ]
      .filter((key) => !isInternalField(key))
      .sort(
        (a, b) =>
          (preferredOrder.get(a) ?? Number.MAX_SAFE_INTEGER) -
            (preferredOrder.get(b) ?? Number.MAX_SAFE_INTEGER) || a.localeCompare(b),
      );
    const firmNames = new Map(firms.map((firm) => [firm.id, firm.name]));
    const headers = [
      recordNameLabel(resource),
      "Status",
      "Firm",
      "Created Date",
      ...keys.map(userFieldLabel),
    ];
    if (format === "xlsx") {
      const workbook = createExcelWorkbook({
        headers,
        sheetName: resource,
        rows: rows.map((row) => {
          const payload = (row.payload || {}) as Record<string, unknown>;
          return [
            row.title,
            row.status,
            firmNames.get(row.firmId || "") || "",
            row.createdAt,
            ...keys.map((key) => payload[key]),
          ];
        }),
      });
      return new Response(workbook as BodyInit, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="agariss-bill-desk-${resource}.xlsx"`,
        },
      });
    }
    const lines = [
      headers.map(csvCell).join(","),
      ...rows.map((row) => {
        const payload = (row.payload || {}) as Record<string, unknown>;
        return [
          row.title,
          row.status,
          firmNames.get(row.firmId || "") || "",
          row.createdAt.toISOString(),
          ...keys.map((key) => payload[key]),
        ]
          .map(csvCell)
          .join(",");
      }),
    ];
    return new Response(`\uFEFF${lines.join("\r\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="agariss-bill-desk-${resource}.csv"`,
      },
    });
  }
  if (format !== "json")
    return NextResponse.json({ error: "Format must be json, csv or xlsx." }, { status: 400 });
  const [business, firms, records] = await Promise.all([
    db.business.findUnique({
      where: { id: businessId },
      select: { id: true, name: true, legalName: true, gstin: true },
    }),
    db.firm.findMany({ where: { businessId }, orderBy: { createdAt: "asc" } }),
    db.appRecord.findMany({
      where: { businessId, resource: { in: [...supported] } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const bundle: TransferBundle = {
    format: "vyaparflow-data",
    version: 1,
    exportedAt: new Date().toISOString(),
    business: business || undefined,
    firms: firms.map((firm) => ({
      id: firm.id,
      name: firm.name,
      gstin: firm.gstin,
      stateCode: firm.stateCode,
    })),
    records: records.map((row) => ({
      id: row.id,
      sourceId: row.id,
      resource: row.resource,
      firmId: row.firmId,
      title: row.title,
      status: row.status,
      payload: row.payload as Record<string, unknown>,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  };
  return NextResponse.json(bundle, {
    headers: { "Content-Disposition": 'attachment; filename="agariss-bill-desk-business-data.json"' },
  });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as
    (Partial<TransferBundle> & { businessId?: string; records?: TransferRecord[] }) | null;
  const businessId = body?.businessId || "";
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const isArchive = body?.format === "vyaparflow-data" && body.version === 1;
  if (!body || !Array.isArray(body.records) || (body.format && !isArchive))
    return NextResponse.json(
      { error: "The import data is not a valid Agariss Bill Desk archive or mapped record list." },
      { status: 400 },
    );
  const bad = body.records.find(
    (record) =>
      !record ||
      !supported.has(record.resource) ||
      typeof record.title !== "string" ||
      !record.title.trim() ||
      !record.payload ||
      typeof record.payload !== "object" ||
      Array.isArray(record.payload),
  );
  if (bad)
    return NextResponse.json(
      {
        error:
          "The archive contains an invalid record or an unsupported data type. No data was imported.",
      },
      { status: 400 },
    );
  const incomingRecords = body.records;
  const incomingFirms = body.firms || [];

  try {
    const result = await db.$transaction(
      async (tx) => {
        const firms = await tx.firm.findMany({ where: { businessId } });
        const firmMap = new Map<string, string>();
        for (const incoming of incomingFirms) {
          const normalizedGstin = String(incoming.gstin || "")
            .replace(/\s/g, "")
            .toLocaleUpperCase();
          const existing = firms.find(
            (firm) =>
              firm.name.trim().toLocaleLowerCase() === incoming.name.trim().toLocaleLowerCase() &&
              String(firm.gstin || "")
                .replace(/\s/g, "")
                .toLocaleUpperCase() === normalizedGstin,
          );
          const target =
            existing ||
            (await tx.firm.create({
              data: {
                businessId,
                name: incoming.name,
                gstin: incoming.gstin || null,
                stateCode: incoming.stateCode || null,
              },
            }));
          if (incoming.id) firmMap.set(incoming.id, target.id);
        }
        const existingRecords = await tx.appRecord.findMany({
          where: { businessId, resource: { in: [...supported] } },
          select: {
            id: true,
            resource: true,
            firmId: true,
            title: true,
            payload: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        const existingById = new Map(existingRecords.map((record) => [record.id, record]));
        const existingBySignature = new Map(
          existingRecords.map((record) => [
            `${record.resource}|${record.firmId || ""}|${record.title.trim().toLocaleLowerCase()}|${record.status}|${comparable(record.payload)}`,
            record,
          ]),
        );
        const idMap = new Map<string, string>();
        const firmFor = (sourceId?: string | null) =>
          sourceId
            ? firmMap.get(sourceId) || firms.find((firm) => firm.id === sourceId)?.id || null
            : null;
        const sourceIds = incomingRecords
          .map((record) => record.sourceId)
          .filter((id): id is string => Boolean(id));
        const globallyUsedIds = new Set<string>();
        for (let index = 0; index < sourceIds.length; index += 1000) {
          const idsUsedAnywhere = await tx.appRecord.findMany({
            where: { id: { in: sourceIds.slice(index, index + 1000) } },
            select: { id: true },
          });
          idsUsedAnywhere.forEach((record) => globallyUsedIds.add(record.id));
        }
        const reserved = new Set<string>(globallyUsedIds);
        const plans: {
          incoming: TransferRecord;
          id: string;
          firmId: string | null;
          skip: boolean;
        }[] = [];
        let skipped = 0;
        for (const incoming of incomingRecords) {
          const firmId = firmFor(incoming.firmId);
          const status = incoming.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE";
          const duplicate = existingBySignature.get(
            `${incoming.resource}|${firmId || ""}|${incoming.title.trim().toLocaleLowerCase()}|${status}|${comparable(incoming.payload)}`,
          );
          const collision = incoming.sourceId ? existingById.get(incoming.sourceId) : undefined;
          const sameIdRecord =
            collision &&
            collision.resource === incoming.resource &&
            collision.firmId === firmId &&
            collision.title === incoming.title &&
            collision.status === status &&
            comparable(collision.payload) === comparable(incoming.payload);
          const skip = Boolean(duplicate || sameIdRecord);
          const id = skip
            ? (duplicate || collision)!.id
            : incoming.sourceId && !reserved.has(incoming.sourceId)
              ? incoming.sourceId
              : randomUUID();
          if (!skip) reserved.add(id);
          if (incoming.sourceId) idMap.set(incoming.sourceId, id);
          plans.push({ incoming, id, firmId, skip });
          if (skip) skipped++;
        }
        const createPlans = plans.filter((plan) => !plan.skip);
        for (let index = 0; index < createPlans.length; index += 500) {
          const batch = createPlans.slice(index, index + 500);
          await tx.appRecord.createMany({
            data: batch.map(({ incoming, id, firmId }) => ({
              id,
              businessId,
              firmId,
              resource: incoming.resource,
              title: incoming.title.trim(),
              status: incoming.status === "ARCHIVED" ? ("ARCHIVED" as const) : ("ACTIVE" as const),
              payload: remapReferences(incoming.payload, idMap) as Prisma.InputJsonValue,
              ...(incoming.createdAt && Number.isFinite(Date.parse(incoming.createdAt))
                ? { createdAt: new Date(incoming.createdAt) }
                : {}),
              ...(incoming.updatedAt && Number.isFinite(Date.parse(incoming.updatedAt))
                ? { updatedAt: new Date(incoming.updatedAt) }
                : {}),
            })),
          });
        }
        return { imported: createPlans.length, skipped };
      },
      { maxWait: 10000, timeout: 600000 },
    );
    return NextResponse.json({ data: result });
  } catch (error) {
    console.error("Data import failed", error);
    return NextResponse.json(
      {
        error:
          "Import failed and no records were committed. Check that the file is valid and try again.",
      },
      { status: 400 },
    );
  }
}
