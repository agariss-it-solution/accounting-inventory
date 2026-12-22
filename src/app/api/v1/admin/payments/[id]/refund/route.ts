import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { razorpayRequest } from "@/lib/razorpay";

const schema = z.object({
  amountPaise: z.number().int().min(100).optional(),
  reason: z.string().max(200).optional(),
});
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Enter a valid refund amount." }, { status: 400 });
  const idempotencyKey = `vfrefund_${randomUUID().replaceAll("-", "")}`;
  const reservation = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plan-refund:${id}`} )::bigint)`;
    const payment = await tx.planPayment.findUnique({ where: { id }, include: { refunds: true } });
    if (!payment || payment.status !== "CAPTURED" || !payment.razorpayPaymentId)
      return { error: "Only captured payments can be refunded.", status: 409 as const };
    const refunded = payment.refunds
      .filter((r) => r.status !== "FAILED")
      .reduce((sum, r) => sum + r.amountPaise, 0);
    const amountPaise = parsed.data.amountPaise ?? payment.amountPaise - refunded;
    if (amountPaise < 100 || amountPaise + refunded > payment.amountPaise)
      return { error: "Refund exceeds the remaining captured amount.", status: 400 as const };
    const refund = await tx.planRefund.create({
      data: { paymentId: id, idempotencyKey, amountPaise, reason: parsed.data.reason || null },
    });
    return { payment, refund, amountPaise };
  });
  if ("error" in reservation)
    return NextResponse.json({ error: reservation.error }, { status: reservation.status });
  const { payment, refund, amountPaise } = reservation;
  const razorpayPaymentId = payment.razorpayPaymentId;
  if (!razorpayPaymentId) {
    await db.planRefund.update({ where: { id: refund.id }, data: { status: "FAILED" } });
    return NextResponse.json({ error: "This payment has no Razorpay payment ID." }, { status: 409 });
  }
  try {
    const result = await razorpayRequest<{ id: string; status: "pending" | "processed" }>(
      `/payments/${encodeURIComponent(razorpayPaymentId)}/refund`,
      {
        method: "POST",
        headers: { "X-Refund-Idempotency": idempotencyKey },
        body: JSON.stringify({
          amount: amountPaise,
          notes: {
            reason: parsed.data.reason || "Super Admin refund",
            vyaparflowRefundId: refund.id,
          },
        }),
      },
    );
    const updated = await db.planRefund.update({
      where: { id: refund.id },
      data: {
        razorpayRefundId: result.id,
        status: result.status === "processed" ? "PROCESSED" : "PENDING",
      },
    });
    return NextResponse.json({ data: updated }, { status: 201 });
  } catch (error) {
    await db.planRefund.update({ where: { id: refund.id }, data: { status: "FAILED" } });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Razorpay refund failed." },
      { status: 502 },
    );
  }
}
