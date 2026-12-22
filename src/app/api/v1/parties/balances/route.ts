import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculatePartyBalance, groupPartyRecords } from "@/lib/partyLedger";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || "";
  const firmId = url.searchParams.get("firmId");
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const [parties, records] = await Promise.all([
    db.appRecord.findMany({
      where: { businessId, resource: "parties", status: "ACTIVE", ...(firmId ? { firmId } : {}) },
      select: { id: true, title: true, payload: true },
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
          ],
        },
      },
      select: { resource: true, payload: true },
    }),
  ]);
  const recordsByParty = groupPartyRecords(parties, records);
  const data = Object.fromEntries(
    parties.map((party) => [
      party.id,
      calculatePartyBalance(
        (party.payload as Record<string, unknown>).openingBalance,
        recordsByParty.get(party.id) || [],
      ),
    ]),
  );
  return NextResponse.json({ data });
}
