import { NextResponse } from "next/server";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const payments = await db.planPayment.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      business: { select: { id: true, name: true } },
      plan: { select: { name: true } },
      payer: { select: { name: true, email: true } },
      refunds: { orderBy: { createdAt: "desc" } },
    },
  });
  const grossPaise = payments
    .filter((p) => p.status === "CAPTURED")
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const refundedPaise = payments.reduce(
    (sum, p) =>
      sum +
      p.refunds
        .filter((r) => r.status === "PROCESSED")
        .reduce((total, r) => total + r.amountPaise, 0),
    0,
  );
  return NextResponse.json({
    data: { payments, grossPaise, refundedPaise, netPaise: grossPaise - refundedPaise },
  });
}
