import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

export function razorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  return { keyId, keySecret, webhookSecret };
}

export async function razorpayRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { keyId, keySecret } = razorpayConfig();
  if (!keyId || !keySecret) throw new Error("Razorpay API keys are not configured.");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: { description?: string; reason?: string };
  } & T;
  if (!response.ok)
    throw new Error(body.error?.description || `Razorpay request failed (${response.status}).`);
  return body;
}

export function verifyHmac(message: string | Buffer, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(message).digest();
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function markPlanPaymentCaptured(razorpayOrderId: string, razorpayPaymentId: string) {
  const payment = await db.planPayment.findUnique({
    where: { razorpayOrderId },
    include: { plan: true },
  });
  if (!payment || (payment.razorpayPaymentId && payment.razorpayPaymentId !== razorpayPaymentId))
    throw new Error("Payment order does not match an Agariss Bill Desk subscription purchase.");

  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plan-business:${payment.businessId}`} )::bigint)`;
    const latest = await tx.planPayment.findUnique({
      where: { id: payment.id },
      include: { plan: true },
    });
    if (!latest) throw new Error("Subscription payment was not found.");
    if (latest.status === "CAPTURED") return latest;

    await tx.planPayment.update({
      where: { id: latest.id },
      data: { status: "CAPTURED", razorpayPaymentId, capturedAt: new Date(), failureReason: null },
    });
    const existing = await tx.subscription.findUnique({ where: { businessId: latest.businessId } });
    const now = new Date();
    const startsAt = existing && existing.expiresAt > now ? existing.expiresAt : now;
    const expiresAt = new Date(startsAt.getTime() + latest.plan.durationDays * 86_400_000);
    await tx.subscription.upsert({
      where: { businessId: latest.businessId },
      create: {
        businessId: latest.businessId,
        planId: latest.planId,
        status: "ACTIVE",
        startsAt,
        expiresAt,
      },
      update: { planId: latest.planId, status: "ACTIVE", startsAt, expiresAt },
    });
    return latest;
  });
}

export async function markPlanPaymentFailed(razorpayOrderId: string, reason?: string) {
  await db.planPayment.updateMany({
    where: { razorpayOrderId, status: "CREATED" },
    data: { status: "FAILED", failureReason: reason?.slice(0, 500) || "Payment failed." },
  });
}

export async function updateRefundStatus(
  razorpayRefundId: string,
  status: "PENDING" | "PROCESSED" | "FAILED",
) {
  await db.planRefund.updateMany({ where: { razorpayRefundId }, data: { status } });
}
