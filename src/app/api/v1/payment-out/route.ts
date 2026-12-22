import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  firmId: z.string().optional().nullable(),
  partyId: z.string().min(1),
  party: z.string().min(1),
  receiptNo: z.string().min(1),
  date: z.string().min(1),
  paymentType: z.string().min(1),
  amount: z.coerce.number().positive(),
  notes: z.string().optional(),
});
const number = (value: unknown) => Number(value) || 0;

export async function GET(request: Request) {
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const data = await db.appRecord.findMany({
    where: { businessId, resource: "payment-out" },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a supplier and paid amount greater than zero." },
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
  const bills = await db.appRecord.findMany({
    where: { businessId: data.businessId, resource: "purchase-bills", status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
  });
  const partyKey = party.title.trim().toLowerCase();
  let remaining = data.amount;
  const allocations: { billId: string; billNo: string; amount: number }[] = [];
  const updates: { id: string; payload: Record<string, unknown> }[] = [];
  for (const bill of bills) {
    const payload = bill.payload as Record<string, unknown>;
    const sameParty =
      payload.partyId === party.id ||
      String(payload.party || "")
        .trim()
        .toLowerCase() === partyKey;
    const due = Math.max(0, number(payload.due ?? number(payload.total) - number(payload.paid)));
    if (!sameParty || due <= 0 || remaining <= 0) continue;
    const applied = Math.min(due, remaining);
    remaining -= applied;
    allocations.push({
      billId: bill.id,
      billNo: String(payload.invoiceNo || bill.title),
      amount: applied,
    });
    updates.push({
      id: bill.id,
      payload: {
        ...payload,
        paid: number(payload.paid) + applied,
        due: due - applied,
        paymentStatus: due - applied <= 0 ? "Paid" : "Partially Paid",
      },
    });
  }
  const payment = await db.$transaction(async (tx) => {
    for (const update of updates)
      await tx.appRecord.update({
        where: { id: update.id },
        data: { payload: update.payload as Prisma.InputJsonValue },
      });
    const row = await tx.appRecord.create({
      data: {
        businessId: data.businessId,
        firmId: data.firmId || null,
        resource: "payment-out",
        title: data.receiptNo,
        payload: {
          kind: "payment-out",
          partyId: party.id,
          party: party.title,
          phone: String((party.payload as Record<string, unknown>).phone || ""),
          receiptNo: data.receiptNo,
          date: data.date,
          paymentType: data.paymentType,
          totalAmount: data.amount,
          received: data.amount,
          paid: data.amount,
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
        title: `Paid ${data.receiptNo}`,
        payload: {
          transactionId: row.id,
          event: "Payment made",
          at: new Date().toISOString(),
          partyId: party.id,
        } as Prisma.InputJsonValue,
      },
    });
    return row;
  });
  return NextResponse.json({ data: payment }, { status: 201 });
}
