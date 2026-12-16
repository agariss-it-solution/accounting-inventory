import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("history"), businessId: z.string().min(1) }),
  z.object({ action: z.literal("delete"), businessId: z.string().min(1) }),
  z.object({
    action: z.literal("update"),
    businessId: z.string().min(1),
    date: z.string().min(1),
    principalAmount: z.number().finite().nonnegative(),
    chargesAmount: z.number().finite().nonnegative(),
    description: z.string().optional(),
  }),
]);
const dateValue = (value: string) => value.slice(0, 10);

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid loan transaction action." }, { status: 400 });
  const input = parsed.data;
  if (input.action !== "history") {
    const writeDenied = await requireBusinessWriteAccess(input.businessId);
    if (writeDenied) return writeDenied;
  }
  const membership = await requireBusinessAccess(input.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const transaction = await db.appRecord.findFirst({
    where: { id, businessId: input.businessId, resource: "loan-transactions", status: "ACTIVE" },
  });
  if (!transaction)
    return NextResponse.json({ error: "Loan transaction not found." }, { status: 404 });
  if (input.action === "history") {
    const entries = await db.appRecord.findMany({
      where: { businessId: input.businessId, resource: "transaction-history", status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
    const events = entries
      .filter((entry) => (entry.payload as Record<string, unknown>).transactionId === id)
      .map((entry) => ({ id: entry.id, payload: entry.payload }));
    return NextResponse.json({
      data: events.length
        ? events
        : [{ id: `created-${id}`, payload: { event: "Created", at: transaction.createdAt } }],
    });
  }

  const oldPayload = transaction.payload as Record<string, unknown>;
  const loanId = String(oldPayload.loanAccountId || "");
  const loan = await db.appRecord.findFirst({
    where: {
      id: loanId,
      businessId: input.businessId,
      resource: "loan-accounts",
      status: "ACTIVE",
    },
  });
  if (!loan) return NextResponse.json({ error: "Linked loan account not found." }, { status: 404 });
  const loanPayload = loan.payload as Record<string, unknown>;
  const type = String(oldPayload.type || transaction.title);
  const linkedRecords = await db.appRecord.findMany({
    where: {
      businessId: input.businessId,
      firmId: transaction.firmId,
      resource: { in: ["bank-transactions", "cashbook"] },
      status: "ACTIVE",
    },
  });
  const linked = linkedRecords.filter((row) => {
    const payload = row.payload as Record<string, unknown>;
    if (type === "EMI Paid")
      return payload.sourceResource === "loan-transactions" && payload.sourceTransactionId === id;
    if (payload.sourceResource !== "loan-accounts" || payload.sourceTransactionId !== loanId)
      return false;
    const label = String(payload.name || row.title).toLowerCase();
    return type === "Processing Fee"
      ? label.startsWith("processing fee")
      : type === "Opening Loan"
        ? label.startsWith("opening loan")
        : false;
  });

  if (input.action === "delete") {
    const oldPrincipal = Number(oldPayload.principalAmount || 0);
    let nextOutstanding = Number(
      loanPayload.outstandingPrincipal ?? loanPayload.currentBalance ?? 0,
    );
    if (type === "EMI Paid") nextOutstanding += oldPrincipal;
    if (type === "Opening Loan") nextOutstanding = Math.max(0, nextOutstanding - oldPrincipal);
    await db.$transaction([
      db.appRecord.update({ where: { id }, data: { status: "ARCHIVED" } }),
      ...(linked.length
        ? [
            db.appRecord.updateMany({
              where: { id: { in: linked.map((row) => row.id) } },
              data: { status: "ARCHIVED" },
            }),
          ]
        : []),
      ...(["EMI Paid", "Opening Loan"].includes(type)
        ? [
            db.appRecord.update({
              where: { id: loan.id },
              data: {
                payload: {
                  ...loanPayload,
                  currentBalance: nextOutstanding,
                  outstandingPrincipal: nextOutstanding,
                } as Prisma.InputJsonValue,
              },
            }),
          ]
        : []),
      db.appRecord.create({
        data: {
          resource: "transaction-history",
          businessId: input.businessId,
          firmId: transaction.firmId,
          title: `Deleted ${type}`,
          payload: {
            transactionId: id,
            event: "Deleted",
            at: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      }),
    ]);
    return NextResponse.json({ data: { success: true } });
  }

  const oldPrincipal = Number(oldPayload.principalAmount || 0);
  const oldCharges = Number(oldPayload.interestAmount || 0) + Number(oldPayload.chargesAmount || 0);
  const totalAmount = input.principalAmount + input.chargesAmount;
  let nextOutstanding = Number(loanPayload.outstandingPrincipal ?? loanPayload.currentBalance ?? 0);
  if (type === "EMI Paid") {
    nextOutstanding += oldPrincipal - input.principalAmount;
    if (
      input.principalAmount >
      Number(loanPayload.outstandingPrincipal ?? loanPayload.currentBalance ?? 0) + oldPrincipal
    )
      return NextResponse.json(
        { error: "Principal payment cannot exceed the outstanding loan balance." },
        { status: 400 },
      );
  }
  if (type === "Opening Loan") nextOutstanding += input.principalAmount - oldPrincipal;
  const updatedPayload = {
    ...oldPayload,
    date: dateValue(input.date),
    principalAmount: input.principalAmount,
    interestAmount: type === "Processing Fee" ? 0 : input.chargesAmount,
    chargesAmount: type === "Processing Fee" ? input.chargesAmount : 0,
    totalAmount,
    description: input.description?.trim() || "",
  };
  const relatedUpdates = linked.map((row) => {
    const payload = row.payload as Record<string, unknown>;
    return db.appRecord.update({
      where: { id: row.id },
      data: {
        payload: {
          ...payload,
          amount: totalAmount,
          date: dateValue(input.date),
          description: input.description?.trim() || "",
        } as Prisma.InputJsonValue,
      },
    });
  });
  const updateRows = [
    db.appRecord.update({
      where: { id },
      data: { payload: updatedPayload as Prisma.InputJsonValue },
    }),
    ...relatedUpdates,
    ...(["EMI Paid", "Opening Loan"].includes(type)
      ? [
          db.appRecord.update({
            where: { id: loan.id },
            data: {
              payload: {
                ...loanPayload,
                currentBalance: nextOutstanding,
                outstandingPrincipal: nextOutstanding,
              } as Prisma.InputJsonValue,
            },
          }),
        ]
      : []),
    db.appRecord.create({
      data: {
        resource: "transaction-history",
        businessId: input.businessId,
        firmId: transaction.firmId,
        title: `Updated ${type}`,
        payload: {
          transactionId: id,
          event: "Updated",
          at: new Date().toISOString(),
          previous: { principalAmount: oldPrincipal, chargesAmount: oldCharges },
          current: { principalAmount: input.principalAmount, chargesAmount: input.chargesAmount },
        } as Prisma.InputJsonValue,
      },
    }),
  ];
  const [updated] = await db.$transaction(updateRows);
  return NextResponse.json({ data: updated });
}
