import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  firmId: z.string().nullable().optional(),
  records: z
    .array(
      z.object({
        resource: z.enum(["bank-transactions", "cashbook"]),
        title: z.string().min(1),
        payload: z.record(z.string(), z.unknown()),
      }),
    )
    .min(1)
    .max(2),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid bank transfer." }, { status: 400 });
  const data = parsed.data;
  const writeDenied = await requireBusinessWriteAccess(data.businessId);
  if (writeDenied) return writeDenied;
  const membership = await requireBusinessAccess(data.businessId);
  if (!membership) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (data.firmId) {
    const firm = await db.firm.findFirst({
      where: { id: data.firmId, businessId: data.businessId },
    });
    if (!firm)
      return NextResponse.json({ error: "Firm does not belong to this business" }, { status: 400 });
  }

  const accountIds = [
    ...new Set(
      data.records
        .flatMap(({ payload }) => [payload.bankAccountId, payload.counterAccountId])
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  if (accountIds.length) {
    const accounts = await db.appRecord.findMany({
      where: {
        id: { in: accountIds },
        businessId: data.businessId,
        resource: "bank-accounts",
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (accounts.length !== accountIds.length)
      return NextResponse.json(
        { error: "A selected bank account could not be found." },
        { status: 400 },
      );
  }

  const rows = await db.$transaction(
    data.records.map(({ resource, title, payload }) =>
      db.appRecord.create({
        data: {
          resource,
          businessId: data.businessId,
          firmId: data.firmId || null,
          title,
          payload: {
            ...payload,
            createdByUserId: membership.user.id,
            createdByName: membership.user.name,
          } as Prisma.InputJsonValue,
          status: "ACTIVE",
        },
      }),
    ),
  );
  return NextResponse.json({ data: rows }, { status: 201 });
}
