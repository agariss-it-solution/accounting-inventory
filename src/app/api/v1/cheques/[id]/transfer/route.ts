import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  accountId: z.string().min(1),
  date: z.string().min(1),
  description: z.string().optional(),
});
type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Choose a cash or bank account and transfer date." },
      { status: 400 },
    );
  const input = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(input.businessId);
  if (writeDenied) return writeDenied;
  const membership = await requireBusinessAccess(input.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const cheque = await db.appRecord.findFirst({
    where: { id, businessId: input.businessId, resource: "cheques", status: "ACTIVE" },
  });
  if (!cheque) return NextResponse.json({ error: "Cheque record not found." }, { status: 404 });
  const payload = cheque.payload as Record<string, unknown>;
  if (["cleared", "transferred"].includes(String(payload.status || "").toLowerCase()))
    return NextResponse.json(
      { error: "This cheque has already been transferred." },
      { status: 409 },
    );

  const incoming = String(payload.chequeType || "").toLowerCase() === "received";
  const accountType = input.accountId === "cash" ? "cash" : "bank";
  const account =
    accountType === "bank"
      ? await db.appRecord.findFirst({
          where: {
            id: input.accountId,
            businessId: input.businessId,
            firmId: cheque.firmId,
            resource: "bank-accounts",
            status: "ACTIVE",
          },
          select: { id: true, title: true },
        })
      : null;
  if (accountType === "bank" && !account)
    return NextResponse.json(
      { error: "The selected bank account could not be found." },
      { status: 400 },
    );

  const amount = Number(payload.amount || 0);
  if (!(amount > 0))
    return NextResponse.json(
      { error: "Cheque amount must be greater than zero." },
      { status: 400 },
    );
  const description =
    input.description?.trim() || `Cheque ${incoming ? "Deposit" : "Withdrawal"} ${cheque.title}`;
  const transactionResource = accountType === "cash" ? "cashbook" : "bank-transactions";
  const transactionPayload =
    accountType === "cash"
      ? {
          accountType: "Cash",
          transactionType: incoming ? "Cash In" : "Cash Out",
          amount,
          date: input.date,
          name: description,
          description,
          sourceChequeId: cheque.id,
        }
      : {
          bankAccountId: account!.id,
          transactionType: incoming ? "Deposit" : "Withdraw",
          amount,
          date: input.date,
          name: description,
          description,
          sourceChequeId: cheque.id,
        };

  const result = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cheque-transfer:${cheque.id}`} )::bigint)`;
    const transferRows = await tx.appRecord.findMany({
      where: { businessId: input.businessId, resource: transactionResource, status: "ACTIVE" },
      select: { payload: true },
    });
    if (
      transferRows.some(
        (row) =>
          String((row.payload as Record<string, unknown>).sourceChequeId || "") === cheque.id,
      )
    )
      return null;
    const transaction = await tx.appRecord.create({
      data: {
        resource: transactionResource,
        businessId: input.businessId,
        firmId: cheque.firmId,
        title: description,
        payload: {
          ...transactionPayload,
          createdByUserId: membership.user.id,
          createdByName: membership.user.name,
        } as Prisma.InputJsonValue,
        status: "ACTIVE",
      },
    });
    await tx.appRecord.update({
      where: { id: cheque.id },
      data: {
        payload: {
          ...payload,
          status: "Cleared",
          transferDate: input.date,
          transferAccount: account?.title || "Cash",
          transferDescription: description,
        } as Prisma.InputJsonValue,
      },
    });
    return transaction;
  });
  if (!result)
    return NextResponse.json(
      { error: "This cheque has already been transferred." },
      { status: 409 },
    );
  return NextResponse.json({ data: result }, { status: 201 });
}
