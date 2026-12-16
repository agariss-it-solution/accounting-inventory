import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  markPlanPaymentCaptured,
  markPlanPaymentFailed,
  razorpayConfig,
  updateRefundStatus,
  verifyHmac,
} from "@/lib/razorpay";

export async function POST(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") || "";
  const eventId = request.headers.get("x-razorpay-event-id") || "";
  const secret = razorpayConfig().webhookSecret;
  if (!secret || !eventId || !verifyHmac(raw, signature, secret))
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  if (await db.razorpayWebhookEvent.findUnique({ where: { eventId } }))
    return NextResponse.json({ received: true });
  const body = JSON.parse(raw) as {
    event?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; error_description?: string } };
      refund?: { entity?: { id?: string; status?: string } };
    };
  };
  const payment = body.payload?.payment?.entity;
  if (body.event === "payment.captured" && payment?.id && payment.order_id)
    await markPlanPaymentCaptured(payment.order_id, payment.id);
  if (body.event === "payment.failed" && payment?.order_id)
    await markPlanPaymentFailed(payment.order_id, payment.error_description);
  const refund = body.payload?.refund?.entity;
  if ((body.event === "refund.processed" || body.event === "refund.failed") && refund?.id)
    await updateRefundStatus(refund.id, body.event === "refund.processed" ? "PROCESSED" : "FAILED");
  await db.razorpayWebhookEvent.create({ data: { eventId, event: body.event || "unknown" } });
  return NextResponse.json({ received: true });
}
