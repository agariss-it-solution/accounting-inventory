import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  sourceTransactionId: z.string().min(1),
  sourceResource: z.enum([
    "sale-invoices",
    "purchase-bills",
    "expenses",
    "payment-in",
    "payment-out",
  ]),
  isCheque: z.boolean(),
  referenceNo: z.string().optional(),
  amount: z.number().finite().nonnegative(),
  date: z.string().min(1),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid cheque payment." }, { status: 400 });
  const input = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(input.businessId);
  if (writeDenied) return writeDenied;
  const membership = await requireBusinessAccess(input.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const source = await db.appRecord.findFirst({
    where: {
      id: input.sourceTransactionId,
      businessId: input.businessId,
      resource: input.sourceResource,
    },
  });
  if (!source)
    return NextResponse.json(
      { error: "The saved transaction could not be found." },
      { status: 404 },
    );
  const previous = await db.appRecord.findMany({
    where: {
      businessId: input.businessId,
      firmId: source.firmId,
      resource: "cheques",
      status: "ACTIVE",
    },
  });
  const linked = previous.filter(
    (row) =>
      String((row.payload as Record<string, unknown>).sourceTransactionId || "") === source.id,
  );
  const referenceNo = input.referenceNo?.trim() || "";
  if (input.isCheque && input.amount > 0 && !referenceNo)
    return NextResponse.json({ error: "Enter the cheque reference number." }, { status: 400 });

  const record =
    input.isCheque && input.amount > 0
      ? {
          resource: "cheques",
          businessId: input.businessId,
          firmId: source.firmId,
          title: referenceNo,
          status: "ACTIVE" as const,
          payload: {
            chequeNo: referenceNo,
            chequeType: ["sale-invoices", "payment-in"].includes(input.sourceResource)
              ? "Received"
              : "Issued",
            name: String(
              (source.payload as Record<string, unknown>).category ||
                (source.payload as Record<string, unknown>).party ||
                source.title,
            ),
            amount: input.amount,
            date: input.date,
            party: String((source.payload as Record<string, unknown>).party || ""),
            sourceTransactionId: source.id,
            sourceResource: source.resource,
            status: "Pending",
            createdByUserId: membership.user.id,
            createdByName: membership.user.name,
          } as Prisma.InputJsonValue,
        }
      : null;

  const result = await db.$transaction(async (tx) => {
    if (linked.length)
      await tx.appRecord.updateMany({
        where: { id: { in: linked.map((row) => row.id) } },
        data: { status: "ARCHIVED" },
      });
    return record ? tx.appRecord.create({ data: record }) : null;
  });
  return NextResponse.json({ data: result });
}
