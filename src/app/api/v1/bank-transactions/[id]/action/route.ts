import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    businessId?: string;
    bankAccountId?: string;
  } | null;
  if (!body?.businessId || !["history", "delete"].includes(body.action || ""))
    return NextResponse.json({ error: "Invalid bank transaction action." }, { status: 400 });
  if (!(await requireBusinessAccess(body.businessId)))
    return NextResponse.json({ error: "Business access denied." }, { status: 403 });
  if (body.action !== "history") {
    const writeDenied = await requireBusinessWriteAccess(body.businessId);
    if (writeDenied) return writeDenied;
  }

  const isOpeningBalance = id.startsWith("opening-");
  const transactionId = isOpeningBalance ? "" : id;
  const openingAccountId =
    body.bankAccountId || (isOpeningBalance ? id.slice("opening-".length) : "");
  const transaction = transactionId
    ? await db.appRecord.findFirst({
        where: {
          id: transactionId,
          businessId: body.businessId,
          resource: "bank-transactions",
          status: "ACTIVE",
        },
      })
    : null;
  const account = openingAccountId
    ? await db.appRecord.findFirst({
        where: {
          id: openingAccountId,
          businessId: body.businessId,
          resource: "bank-accounts",
          status: "ACTIVE",
        },
      })
    : null;
  if ((!transactionId && !account) || (transactionId && !transaction))
    return NextResponse.json({ error: "Bank transaction not found." }, { status: 404 });

  if (body.action === "history") {
    const targetId = isOpeningBalance ? openingAccountId : transactionId;
    const entries = await db.appRecord.findMany({
      where: { businessId: body.businessId, resource: "transaction-history", status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
    const events = entries
      .filter((entry) => (entry.payload as Record<string, unknown>).transactionId === targetId)
      .map((entry) => ({ id: entry.id, payload: entry.payload }));
    const createdAt = transaction?.createdAt || account?.createdAt;
    return NextResponse.json({
      data: events.length
        ? events
        : createdAt
          ? [
              {
                id: `created-${targetId}`,
                payload: { event: "Created", at: createdAt.toISOString() },
              },
            ]
          : [],
    });
  }

  if (isOpeningBalance && account) {
    const payload = account.payload as Record<string, unknown>;
    await db.$transaction([
      db.appRecord.update({
        where: { id: account.id },
        data: { payload: { ...payload, openingBalance: 0 } as Prisma.InputJsonValue },
      }),
      db.appRecord.create({
        data: {
          resource: "transaction-history",
          businessId: body.businessId,
          firmId: account.firmId,
          title: "Deleted Opening Balance",
          payload: {
            transactionId: account.id,
            event: "Opening Balance removed",
            at: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      }),
    ]);
  } else if (transaction) {
    await db.$transaction([
      db.appRecord.update({ where: { id: transaction.id }, data: { status: "ARCHIVED" } }),
      db.appRecord.create({
        data: {
          resource: "transaction-history",
          businessId: body.businessId,
          firmId: transaction.firmId,
          title: `Deleted ${transaction.title}`,
          payload: {
            transactionId: transaction.id,
            event: "Deleted",
            at: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      }),
    ]);
  }
  return NextResponse.json({ data: { success: true } });
}
