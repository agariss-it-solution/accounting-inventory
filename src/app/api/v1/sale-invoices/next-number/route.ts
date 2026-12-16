import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";

const NUMBER_SPACE = 9_000;

export async function POST(request: Request) {
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!businessId) {
    return NextResponse.json({ error: "Business ID is required." }, { status: 400 });
  }
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;

  if (!(await requireBusinessAccess(businessId))) {
    return NextResponse.json({ error: "Business access denied." }, { status: 403 });
  }

  try {
    const invoiceNo = await db.$transaction(async (tx) => {
      // Serialize allocation for this business so simultaneous forms cannot get the same number.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sale-invoice-number:${businessId}`} )::bigint)`;

      const records = await tx.appRecord.findMany({
        where: {
          businessId,
          resource: { in: ["sale-invoices", "sale-invoice-number-reservations"] },
        },
        select: { title: true, payload: true },
      });
      const usedNumbers = new Set<string>();

      for (const record of records) {
        const payload = record.payload as Record<string, unknown>;
        for (const candidate of [record.title, String(payload?.invoiceNo || "")]) {
          const normalized = candidate.trim().toUpperCase();
          if (/^S-\d{4}$/.test(normalized)) usedNumbers.add(normalized);
        }
      }

      const start = randomInt(NUMBER_SPACE);
      for (let offset = 0; offset < NUMBER_SPACE; offset += 1) {
        const digits = String(1000 + ((start + offset) % NUMBER_SPACE));
        const candidate = `S-${digits}`;
        if (usedNumbers.has(candidate)) continue;

        const reservationToken = randomUUID();
        await tx.appRecord.create({
          data: {
            businessId,
            resource: "sale-invoice-number-reservations",
            title: candidate,
            payload: { invoiceNo: candidate, reservationToken },
          },
        });
        return { invoiceNo: candidate, reservationToken };
      }

      return null;
    });

    if (!invoiceNo) {
      return NextResponse.json(
        { error: "All available four-digit sale numbers have been used." },
        { status: 409 },
      );
    }

    return NextResponse.json({ data: invoiceNo });
  } catch (error) {
    console.error("Could not reserve a sale invoice number:", error);
    return NextResponse.json(
      { error: "Could not generate a unique sale invoice number." },
      { status: 500 },
    );
  }
}
