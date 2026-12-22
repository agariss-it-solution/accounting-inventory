import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  calculatePartyBalance,
  formatPartyTransaction,
  groupPartyRecords,
} from "@/lib/partyLedger";

type Context = { params: Promise<{ id: string }> };
const number = (value: unknown) => Number(value) || 0;

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const party = await db.appRecord.findFirst({
    where: { id, businessId, resource: "parties", status: "ACTIVE" },
    select: { id: true, title: true, payload: true },
  });
  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  const records = await db.appRecord.findMany({
    where: {
      businessId,
      status: "ACTIVE",
      resource: {
        in: [
          "sale-invoices",
          "sale-returns",
          "purchase-bills",
          "purchase-returns",
          "payment-in",
          "payment-out",
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, resource: true, title: true, payload: true, createdAt: true },
  });
  const partyRecords = groupPartyRecords([party], records).get(id) || [];
  const transactions = partyRecords.map(formatPartyTransaction);
  const balance = calculatePartyBalance(
    (party.payload as Record<string, unknown>).openingBalance,
    partyRecords,
  );
  return NextResponse.json({ data: { party, balance, transactions } });
}
