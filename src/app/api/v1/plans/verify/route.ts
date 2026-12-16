import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  markPlanPaymentCaptured,
  markPlanPaymentFailed,
  razorpayConfig,
  razorpayRequest,
  verifyHmac,
} from "@/lib/razorpay";

const schema = z.object({
  businessId: z.string(),
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });
  const {
    businessId,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = parsed.data;
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const payment = await db.planPayment.findFirst({
    where: { businessId, payerId: user.id, razorpayOrderId: orderId },
  });
  const { keySecret } = razorpayConfig();
  if (!payment || !keySecret || !verifyHmac(`${orderId}|${paymentId}`, signature, keySecret))
    return NextResponse.json(
      { error: "Payment signature could not be verified." },
      { status: 400 },
    );
  try {
    const remote = await razorpayRequest<{
      id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
    }>(`/payments/${encodeURIComponent(paymentId)}`);
    if (
      remote.order_id !== orderId ||
      remote.amount !== payment.amountPaise ||
      remote.currency !== payment.currency
    )
      return NextResponse.json(
        { error: "Payment details do not match the order." },
        { status: 400 },
      );
    if (remote.status === "failed") {
      await markPlanPaymentFailed(orderId, "Payment failed at Razorpay.");
      return NextResponse.json({ error: "Payment failed." }, { status: 402 });
    }
    if (remote.status !== "captured")
      return NextResponse.json(
        { error: "Payment is still processing. Refresh in a moment." },
        { status: 409 },
      );
    await markPlanPaymentCaptured(orderId, paymentId);
    return NextResponse.json({ data: { activated: true } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Payment verification failed." },
      { status: 502 },
    );
  }
}
