import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const createSchema = z.object({
  action: z.literal("create"),
  businessId: z.string().min(1),
  firmId: z.string().nullable(),
  accountName: z.string().min(1),
  lenderBank: z.string().optional(),
  accountNumber: z.string().optional(),
  description: z.string().optional(),
  currentBalance: z.number().finite().positive(),
  asOfDate: z.string().min(1),
  receivedFrom: z.string().min(1),
  interestRate: z.number().finite().nonnegative().optional(),
  termMonths: z.number().int().nonnegative().optional(),
  processingFee: z.number().finite().nonnegative().optional(),
  processingFeePaidFrom: z.string().optional(),
});
const paymentSchema = z
  .object({
    action: z.literal("payment"),
    businessId: z.string().min(1),
    loanAccountId: z.string().min(1),
    principalAmount: z.number().finite().nonnegative(),
    interestAmount: z.number().finite().nonnegative(),
    date: z.string().min(1),
    paidFrom: z.string().min(1),
    description: z.string().optional(),
  })
  .refine((value) => value.principalAmount + value.interestAmount > 0, {
    message: "Enter a principal or interest amount.",
  });
const loanActionSchema = z
  .object({
    action: z.enum(["take-more-loan", "charges-on-loan"]),
    businessId: z.string().min(1),
    loanAccountId: z.string().min(1),
    amount: z.number().finite().positive(),
    date: z.string().min(1),
    paidFrom: z.string().min(1),
    transactionName: z.string().optional(),
    description: z.string().optional(),
  })
  .refine((value) => value.action !== "charges-on-loan" || !!value.transactionName?.trim(), {
    message: "Enter a transaction type name.",
  });
const updateSchema = z.object({
  action: z.literal("update"),
  businessId: z.string().min(1),
  loanAccountId: z.string().min(1),
  accountName: z.string().min(1),
  lenderBank: z.string().optional(),
  accountNumber: z.string().optional(),
  description: z.string().optional(),
  interestRate: z.number().finite().nonnegative().optional(),
  termMonths: z.number().int().nonnegative().optional(),
});
const deleteSchema = z.object({
  action: z.literal("delete"),
  businessId: z.string().min(1),
  loanAccountId: z.string().min(1),
});
const dateValue = (value: string) => value.slice(0, 10);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const create = createSchema.safeParse(body);
  const payment = paymentSchema.safeParse(body);
  const loanAction = loanActionSchema.safeParse(body);
  const update = updateSchema.safeParse(body);
  const remove = deleteSchema.safeParse(body);
  if (
    !create.success &&
    !payment.success &&
    !loanAction.success &&
    !update.success &&
    !remove.success
  )
    return NextResponse.json({ error: "Invalid loan account request." }, { status: 400 });
  const businessId = create.success
    ? create.data.businessId
    : payment.success
      ? payment.data!.businessId
      : loanAction.success
        ? loanAction.data.businessId
        : update.success
          ? update.data.businessId
          : remove.data!.businessId;
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;
  const membership = await requireBusinessAccess(businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (update.success) {
    const loan = await db.appRecord.findFirst({
      where: {
        id: update.data.loanAccountId,
        businessId,
        resource: "loan-accounts",
        status: "ACTIVE",
      },
    });
    if (!loan) return NextResponse.json({ error: "Loan account not found." }, { status: 404 });
    const payload = loan.payload as Record<string, unknown>;
    const nextPayload = {
      ...payload,
      accountName: update.data.accountName.trim(),
      lenderBank: update.data.lenderBank?.trim() || "",
      accountNumber: update.data.accountNumber?.trim() || "",
      description: update.data.description?.trim() || "",
      interestRate: update.data.interestRate || 0,
      termMonths: update.data.termMonths || 0,
    };
    const result = await db.appRecord.update({
      where: { id: loan.id },
      data: {
        title: update.data.accountName.trim(),
        payload: nextPayload as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ data: result });
  }
  if (remove.success) {
    const loan = await db.appRecord.findFirst({
      where: {
        id: remove.data.loanAccountId,
        businessId,
        resource: "loan-accounts",
        status: "ACTIVE",
      },
    });
    if (!loan) return NextResponse.json({ error: "Loan account not found." }, { status: 404 });
    const linkedTransactions = await db.appRecord.findMany({
      where: {
        businessId,
        resource: "loan-transactions",
        status: "ACTIVE",
        payload: { path: ["loanAccountId"], equals: loan.id },
      },
      select: { id: true },
    });
    const relatedIds = [loan.id, ...linkedTransactions.map((row) => row.id)];
    await db.$transaction(async (tx) => {
      await tx.appRecord.updateMany({
        where: {
          businessId,
          status: "ACTIVE",
          resource: { in: ["loan-accounts", "loan-transactions", "cashbook", "bank-transactions"] },
          OR: [
            { id: { in: relatedIds } },
            ...relatedIds.map((id) => ({ payload: { path: ["sourceTransactionId"], equals: id } })),
          ],
        },
        data: { status: "ARCHIVED" },
      });
    });
    return NextResponse.json({ data: { success: true } });
  }
  if (loanAction.success) {
    const data = loanAction.data;
    const loan = await db.appRecord.findFirst({
      where: { id: data.loanAccountId, businessId, resource: "loan-accounts", status: "ACTIVE" },
    });
    if (!loan) return NextResponse.json({ error: "Loan account not found." }, { status: 404 });
    const bankId = data.paidFrom === "cash" ? null : data.paidFrom;
    if (bankId) {
      const bank = await db.appRecord.findFirst({
        where: { id: bankId, businessId, resource: "bank-accounts", status: "ACTIVE" },
        select: { id: true },
      });
      if (!bank)
        return NextResponse.json(
          { error: "Selected bank account could not be found." },
          { status: 400 },
        );
    }
    const takingMore = data.action === "take-more-loan";
    const transactionName = takingMore ? "Additional Loan" : data.transactionName!.trim();
    const result = await db.$transaction(async (tx) => {
      const current = await tx.appRecord.findFirst({
        where: { id: loan.id, businessId, resource: "loan-accounts", status: "ACTIVE" },
      });
      if (!current) throw new Error("Loan account not found.");
      const currentPayload = current.payload as Record<string, unknown>;
      const outstanding = Number(
        currentPayload.outstandingPrincipal ?? currentPayload.currentBalance ?? 0,
      );
      const nextOutstanding = takingMore ? outstanding + data.amount : outstanding;
      const transaction = await tx.appRecord.create({
        data: {
          resource: "loan-transactions",
          businessId,
          firmId: current.firmId,
          title: transactionName,
          status: "ACTIVE",
          payload: {
            loanAccountId: current.id,
            type: transactionName,
            date: dateValue(data.date),
            principalAmount: takingMore ? data.amount : 0,
            interestAmount: 0,
            chargesAmount: takingMore ? 0 : data.amount,
            totalAmount: data.amount,
            paidFrom: data.paidFrom,
            description: data.description?.trim() || transactionName,
          } as Prisma.InputJsonValue,
        },
      });
      if (takingMore)
        await tx.appRecord.update({
          where: { id: current.id },
          data: {
            payload: {
              ...currentPayload,
              currentBalance: nextOutstanding,
              outstandingPrincipal: nextOutstanding,
            } as Prisma.InputJsonValue,
          },
        });
      const title = `${transactionName} - ${current.title}`;
      await tx.appRecord.create({
        data: bankId
          ? {
              resource: "bank-transactions",
              businessId,
              firmId: current.firmId,
              title,
              status: "ACTIVE",
              payload: {
                bankAccountId: bankId,
                transactionType: takingMore ? "Deposit" : "Withdraw",
                amount: data.amount,
                date: dateValue(data.date),
                name: title,
                description: data.description?.trim() || transactionName,
                sourceResource: "loan-transactions",
                sourceTransactionId: transaction.id,
              } as Prisma.InputJsonValue,
            }
          : {
              resource: "cashbook",
              businessId,
              firmId: current.firmId,
              title,
              status: "ACTIVE",
              payload: {
                accountType: "Cash",
                transactionType: transactionName,
                amount: data.amount,
                date: dateValue(data.date),
                name: title,
                description: data.description?.trim() || transactionName,
                sourceResource: "loan-transactions",
                sourceTransactionId: transaction.id,
              } as Prisma.InputJsonValue,
            },
      });
      return { transaction, outstanding: nextOutstanding };
    });
    return NextResponse.json({ data: result }, { status: 201 });
  }
  const firmId = create.success ? create.data.firmId : null;
  if (firmId) {
    const firm = await db.firm.findFirst({
      where: { id: firmId, businessId },
      select: { id: true },
    });
    if (!firm)
      return NextResponse.json(
        { error: "Firm does not belong to this business." },
        { status: 400 },
      );
  }

  const accountIds = create.success
    ? [create.data.receivedFrom, create.data.processingFeePaidFrom || ""]
    : [payment.data!.paidFrom];
  const bankIds = accountIds.filter((id) => id && id !== "cash");
  if (bankIds.length) {
    const accounts = await db.appRecord.findMany({
      where: { id: { in: bankIds }, businessId, resource: "bank-accounts", status: "ACTIVE" },
      select: { id: true },
    });
    if (accounts.length !== new Set(bankIds).size)
      return NextResponse.json(
        { error: "A selected bank account could not be found." },
        { status: 400 },
      );
  }

  if (create.success) {
    const data = create.data;
    const result = await db.$transaction(async (tx) => {
      const loanAccount = await tx.appRecord.create({
        data: {
          resource: "loan-accounts",
          businessId: data.businessId,
          firmId: data.firmId,
          title: data.accountName.trim(),
          status: "ACTIVE",
          payload: {
            accountName: data.accountName.trim(),
            lenderBank: data.lenderBank?.trim() || "",
            accountNumber: data.accountNumber?.trim() || "",
            description: data.description?.trim() || "",
            currentBalance: data.currentBalance,
            outstandingPrincipal: data.currentBalance,
            asOfDate: dateValue(data.asOfDate),
            receivedFrom: data.receivedFrom,
            interestRate: data.interestRate || 0,
            termMonths: data.termMonths || 0,
            processingFee: data.processingFee || 0,
            processingFeePaidFrom: data.processingFeePaidFrom || "cash",
          } as Prisma.InputJsonValue,
        },
      });
      const transactionRows = [
        {
          resource: "loan-transactions",
          businessId: data.businessId,
          firmId: data.firmId,
          title: "Opening Loan",
          status: "ACTIVE" as const,
          payload: {
            loanAccountId: loanAccount.id,
            type: "Opening Loan",
            date: dateValue(data.asOfDate),
            principalAmount: data.currentBalance,
            interestAmount: 0,
            chargesAmount: 0,
            totalAmount: data.currentBalance,
            description: "Opening loan balance",
          } as Prisma.InputJsonValue,
        },
      ];
      if ((data.processingFee || 0) > 0)
        transactionRows.push({
          resource: "loan-transactions",
          businessId: data.businessId,
          firmId: data.firmId,
          title: "Processing Fee",
          status: "ACTIVE" as const,
          payload: {
            loanAccountId: loanAccount.id,
            type: "Processing Fee",
            date: dateValue(data.asOfDate),
            principalAmount: 0,
            interestAmount: 0,
            chargesAmount: data.processingFee || 0,
            totalAmount: data.processingFee || 0,
            paidFrom: data.processingFeePaidFrom || "cash",
            description: "Loan processing fee",
          } as Prisma.InputJsonValue,
        });
      await tx.appRecord.createMany({ data: transactionRows });
      const receivedBank = bankIds.includes(data.receivedFrom) ? data.receivedFrom : null;
      await tx.appRecord.create({
        data: receivedBank
          ? {
              resource: "bank-transactions",
              businessId: data.businessId,
              firmId: data.firmId,
              title: `Opening Loan - ${data.accountName.trim()}`,
              status: "ACTIVE",
              payload: {
                bankAccountId: receivedBank,
                transactionType: "Deposit",
                amount: data.currentBalance,
                date: dateValue(data.asOfDate),
                name: `Opening Loan - ${data.accountName.trim()}`,
                sourceResource: "loan-accounts",
                sourceTransactionId: loanAccount.id,
              } as Prisma.InputJsonValue,
            }
          : {
              resource: "cashbook",
              businessId: data.businessId,
              firmId: data.firmId,
              title: `Opening Loan - ${data.accountName.trim()}`,
              status: "ACTIVE",
              payload: {
                accountType: "Cash",
                transactionType: "Opening Loan",
                amount: data.currentBalance,
                date: dateValue(data.asOfDate),
                name: `Opening Loan - ${data.accountName.trim()}`,
                sourceResource: "loan-accounts",
                sourceTransactionId: loanAccount.id,
              } as Prisma.InputJsonValue,
            },
      });
      if ((data.processingFee || 0) > 0) {
        const fromId = data.processingFeePaidFrom || "cash";
        const feeBank = fromId !== "cash" ? fromId : null;
        await tx.appRecord.create({
          data: feeBank
            ? {
                resource: "bank-transactions",
                businessId: data.businessId,
                firmId: data.firmId,
                title: `Processing Fee - ${data.accountName.trim()}`,
                status: "ACTIVE",
                payload: {
                  bankAccountId: feeBank,
                  transactionType: "Withdraw",
                  amount: data.processingFee,
                  date: dateValue(data.asOfDate),
                  name: `Processing Fee - ${data.accountName.trim()}`,
                  sourceResource: "loan-accounts",
                  sourceTransactionId: loanAccount.id,
                } as Prisma.InputJsonValue,
              }
            : {
                resource: "cashbook",
                businessId: data.businessId,
                firmId: data.firmId,
                title: `Processing Fee - ${data.accountName.trim()}`,
                status: "ACTIVE",
                payload: {
                  accountType: "Cash",
                  transactionType: "Processing Fee",
                  amount: data.processingFee,
                  date: dateValue(data.asOfDate),
                  name: `Processing Fee - ${data.accountName.trim()}`,
                  sourceResource: "loan-accounts",
                  sourceTransactionId: loanAccount.id,
                } as Prisma.InputJsonValue,
              },
        });
      }
      return loanAccount;
    });
    return NextResponse.json({ data: result }, { status: 201 });
  }

  const data = payment.data!;
  const loan = await db.appRecord.findFirst({
    where: {
      id: data.loanAccountId,
      businessId: data.businessId,
      resource: "loan-accounts",
      status: "ACTIVE",
    },
  });
  if (!loan) return NextResponse.json({ error: "Loan account not found." }, { status: 404 });
  const totalAmount = data.principalAmount + data.interestAmount;
  const bankId = data.paidFrom !== "cash" ? data.paidFrom : null;
  let result: { transaction: Awaited<ReturnType<typeof db.appRecord.create>>; outstanding: number };
  try {
    result = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`loan-payment:${loan.id}`} )::bigint)`;
      const current = await tx.appRecord.findFirst({
        where: {
          id: loan.id,
          businessId: data.businessId,
          resource: "loan-accounts",
          status: "ACTIVE",
        },
      });
      if (!current) throw new Error("Loan account not found.");
      const accountPayload = current.payload as Record<string, unknown>;
      const outstanding = Number(
        accountPayload.outstandingPrincipal ?? accountPayload.currentBalance ?? 0,
      );
      if (data.principalAmount > outstanding)
        throw new Error("Principal payment cannot exceed the outstanding loan balance.");
      const nextOutstanding = Math.max(0, outstanding - data.principalAmount);
      const transaction = await tx.appRecord.create({
        data: {
          resource: "loan-transactions",
          businessId: data.businessId,
          firmId: current.firmId,
          title: "EMI Paid",
          status: "ACTIVE",
          payload: {
            loanAccountId: current.id,
            type: "EMI Paid",
            date: dateValue(data.date),
            principalAmount: data.principalAmount,
            interestAmount: data.interestAmount,
            chargesAmount: 0,
            totalAmount,
            paidFrom: data.paidFrom,
            description: data.description?.trim() || "Loan payment",
          } as Prisma.InputJsonValue,
        },
      });
      await tx.appRecord.update({
        where: { id: current.id },
        data: {
          payload: {
            ...accountPayload,
            currentBalance: nextOutstanding,
            outstandingPrincipal: nextOutstanding,
          } as Prisma.InputJsonValue,
        },
      });
      await tx.appRecord.create({
        data: bankId
          ? {
              resource: "bank-transactions",
              businessId: data.businessId,
              firmId: current.firmId,
              title: `Loan Payment - ${current.title}`,
              status: "ACTIVE",
              payload: {
                bankAccountId: bankId,
                transactionType: "Withdraw",
                amount: totalAmount,
                date: dateValue(data.date),
                name: `Loan Payment - ${current.title}`,
                description: data.description?.trim() || "Loan payment",
                sourceResource: "loan-transactions",
                sourceTransactionId: transaction.id,
              } as Prisma.InputJsonValue,
            }
          : {
              resource: "cashbook",
              businessId: data.businessId,
              firmId: current.firmId,
              title: `Loan Payment - ${current.title}`,
              status: "ACTIVE",
              payload: {
                accountType: "Cash",
                transactionType: "EMI Paid",
                amount: totalAmount,
                date: dateValue(data.date),
                name: `Loan Payment - ${current.title}`,
                description: data.description?.trim() || "Loan payment",
                sourceResource: "loan-transactions",
                sourceTransactionId: transaction.id,
              } as Prisma.InputJsonValue,
            },
      });
      return { transaction, outstanding: nextOutstanding };
    });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Could not save loan payment.";
    return NextResponse.json(
      { error: message },
      { status: message.includes("Loan account not found") ? 404 : 400 },
    );
  }
  return NextResponse.json({ data: result });
}
