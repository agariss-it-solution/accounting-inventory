import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  sourceTransactionId: z.string().min(1),
  bankAccountId: z.string().nullable(),
  bankAccountName: z.string().nullable().optional(),
  amount: z.number().finite().nonnegative(),
  billAmount: z.number().finite().nonnegative(),
  date: z.string().min(1),
  direction: z.enum(["in", "out", "expense"]),
  description: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid bank payment." }, { status: 400 });
  const input = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(input.businessId);
  if (writeDenied) return writeDenied;
  const membership = await requireBusinessAccess(input.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const source = await db.appRecord.findFirst({
    where: {
      id: input.sourceTransactionId,
      businessId: input.businessId,
      resource:
        input.direction === "in"
          ? "sale-invoices"
          : input.direction === "expense"
            ? "expenses"
            : "purchase-bills",
    },
  });
  if (!source)
    return NextResponse.json({ error: "The saved bill could not be found." }, { status: 404 });

  let account: { id: string; title: string } | null = null;
  if ((input.bankAccountId || input.bankAccountName) && input.billAmount > 0) {
    account = await db.appRecord.findFirst({
      where: {
        ...(input.bankAccountId
          ? { id: input.bankAccountId }
          : { title: input.bankAccountName || undefined }),
        businessId: input.businessId,
        firmId: source.firmId,
        resource: "bank-accounts",
        status: "ACTIVE",
      },
      select: { id: true, title: true },
    });
    if (!account)
      return NextResponse.json(
        { error: "The selected bank account could not be found." },
        { status: 400 },
      );
  }

  const previous = await db.appRecord.findMany({
    where: {
      businessId: input.businessId,
      firmId: source.firmId,
      resource: "bank-transactions",
      status: "ACTIVE",
    },
  });
  const linked = previous.filter(
    (row) =>
      String((row.payload as Record<string, unknown>).sourceTransactionId || "") === source.id,
  );
  const paidAmount = Math.min(input.amount, input.billAmount);
  const unpaidAmount = Math.max(0, input.billAmount - paidAmount);
  const label =
    input.direction === "in" ? "Sale" : input.direction === "expense" ? "Expense" : "Purchase";
  const baseTitle = input.description?.trim() || `${label} ${source.title}`;
  const next = account
    ? [
        ...(paidAmount > 0
          ? [
              {
                resource: "bank-transactions",
                businessId: input.businessId,
                firmId: source.firmId,
                title: baseTitle,
                status: "ACTIVE" as const,
                payload: {
                  bankAccountId: account.id,
                  transactionType: input.direction === "in" ? "Deposit" : "Withdraw",
                  amount: paidAmount,
                  date: input.date,
                  name: baseTitle,
                  sourceTransactionId: source.id,
                  sourceResource: source.resource,
                  paymentStatus: unpaidAmount > 0 ? "Partial" : "Paid",
                  createdByUserId: membership.user.id,
                  createdByName: membership.user.name,
                } as Prisma.InputJsonValue,
              },
            ]
          : []),
        ...(unpaidAmount > 0
          ? [
              {
                resource: "bank-transactions",
                businessId: input.businessId,
                firmId: source.firmId,
                title: `${baseTitle} (Unpaid)`,
                status: "ACTIVE" as const,
                payload: {
                  bankAccountId: account.id,
                  transactionType: "Unpaid",
                  amount: unpaidAmount,
                  date: input.date,
                  name: `${baseTitle} (Unpaid)`,
                  sourceTransactionId: source.id,
                  sourceResource: source.resource,
                  paymentStatus: "Unpaid",
                  createdByUserId: membership.user.id,
                  createdByName: membership.user.name,
                } as Prisma.InputJsonValue,
              },
            ]
          : []),
      ]
    : [];

  const records = await db.$transaction(async (tx) => {
    if (linked.length)
      await tx.appRecord.updateMany({
        where: { id: { in: linked.map((row) => row.id) } },
        data: { status: "ARCHIVED" },
      });
    return next.length ? tx.appRecord.createMany({ data: next }).then(() => []) : [];
  });
  return NextResponse.json({ data: records });
}
