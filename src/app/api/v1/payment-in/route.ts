import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const requestSchema = z.object({
  businessId: z.string().min(1),
  firmId: z.string().optional().nullable(),
  partyId: z.string().min(1),
  party: z.string().min(1),
  receiptNo: z.string().min(1),
  date: z.string().min(1),
  paymentType: z.string().min(1),
  amount: z.coerce.number().positive(),
  notes: z.string().optional(),
  linkToInvoices: z.boolean().optional(),
});

const number = (value: unknown) => Number(value) || 0;

export async function GET(request: Request) {
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const rows = await db.appRecord.findMany({
    where: { businessId, resource: "payment-in" },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a party and a received amount greater than zero." },
      { status: 400 },
    );
  const data = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(data.businessId);
  if (writeDenied) return writeDenied;
  const access = await requireBusinessAccess(data.businessId);
  if (!access) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const party = await db.appRecord.findFirst({
    where: { id: data.partyId, businessId: data.businessId, resource: "parties", status: "ACTIVE" },
  });
  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });
  if (data.firmId) {
    const firm = await db.firm.findFirst({
      where: { id: data.firmId, businessId: data.businessId },
    });
    if (!firm)
      return NextResponse.json({ error: "Firm does not belong to this business" }, { status: 400 });
  }

  const invoiceRows =
    data.linkToInvoices === false
      ? []
      : await db.appRecord.findMany({
          where: { businessId: data.businessId, resource: "sale-invoices", status: "ACTIVE" },
          orderBy: { createdAt: "asc" },
        });
  const partyKey = party.title.trim().toLowerCase();
  const outstanding = invoiceRows.filter((row) => {
    const payload = row.payload as Record<string, unknown>;
    const sameParty =
      payload.partyId === party.id ||
      String(payload.party || "")
        .trim()
        .toLowerCase() === partyKey;
    const due = number(payload.due ?? number(payload.total) - number(payload.paid));
    return sameParty && due > 0;
  });

  let remaining = data.amount;
  const allocations: { invoiceId: string; invoiceNo: string; amount: number }[] = [];
  const updates: { id: string; payload: Record<string, unknown> }[] = [];
  for (const row of outstanding) {
    if (remaining <= 0) break;
    const payload = row.payload as Record<string, unknown>;
    const due = Math.max(0, number(payload.due ?? number(payload.total) - number(payload.paid)));
    const applied = Math.min(due, remaining);
    if (!applied) continue;
    remaining -= applied;
    allocations.push({
      invoiceId: row.id,
      invoiceNo: String(payload.invoiceNo || row.title),
      amount: applied,
    });
    updates.push({
      id: row.id,
      payload: {
        ...payload,
        paid: number(payload.paid) + applied,
        due: due - applied,
        paymentStatus: due - applied <= 0 ? "Paid" : "Partially Paid",
      },
    });
  }

  const payment = await db.$transaction(async (tx) => {
    for (const update of updates) {
      await tx.appRecord.update({
        where: { id: update.id },
        data: { payload: update.payload as Prisma.InputJsonValue },
      });
    }
    const paymentRow = await tx.appRecord.create({
      data: {
        businessId: data.businessId,
        firmId: data.firmId || null,
        resource: "payment-in",
        title: data.receiptNo,
        payload: {
          kind: "payment-in",
          partyId: party.id,
          party: party.title,
          phone: String((party.payload as Record<string, unknown>).phone || ""),
          receiptNo: data.receiptNo,
          date: data.date,
          paymentType: data.paymentType,
          totalAmount: data.amount,
          received: data.amount,
          appliedAmount: data.amount - remaining,
          advanceAmount: remaining,
          allocations,
          notes: data.notes || "",
          createdByUserId: access.user.id,
          createdByName: access.user.name,
        } as Prisma.InputJsonValue,
        status: "ACTIVE",
      },
    });
    await tx.appRecord.create({
      data: {
        businessId: data.businessId,
        firmId: data.firmId || null,
        resource: "transaction-history",
        title: `Received payment ${data.receiptNo}`,
        payload: {
          transactionId: paymentRow.id,
          event: "Payment received",
          at: new Date().toISOString(),
          partyId: party.id,
        } as Prisma.InputJsonValue,
      },
    });
    return paymentRow;
  });
  return NextResponse.json({ data: payment }, { status: 201 });
}
