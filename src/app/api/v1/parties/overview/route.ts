import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  calculatePartyBalance,
  formatPartyTransaction,
  groupPartyRecords,
} from "@/lib/partyLedger";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || "";
  const firmId = url.searchParams.get("firmId");
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const [parties, records] = await Promise.all([
    db.appRecord.findMany({
      where: { businessId, resource: "parties", status: "ACTIVE", ...(firmId ? { firmId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, title: true, payload: true, status: true, createdAt: true },
    }),
    db.appRecord.findMany({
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
            "expenses",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, resource: true, title: true, payload: true, createdAt: true },
    }),
  ]);

  const activeParties = parties.filter((party) => party.status === "ACTIVE");
  const recordsByParty = groupPartyRecords(activeParties, records);
  const balances = Object.fromEntries(
    activeParties.map((party) => [
      party.id,
      calculatePartyBalance(
        (party.payload as Record<string, unknown>).openingBalance,
        recordsByParty.get(party.id) || [],
      ),
    ]),
  );

  const firstParty = parties[0];
  const firstPartyRecords =
    firstParty?.status === "ACTIVE" ? recordsByParty.get(firstParty.id) || [] : [];
  const initialActivity =
    firstParty?.status === "ACTIVE"
      ? {
          party: firstParty,
          balance: balances[firstParty.id] || 0,
          transactions: firstPartyRecords.map(formatPartyTransaction),
        }
      : null;

  return NextResponse.json({ data: { parties, balances, initialActivity } });
}
