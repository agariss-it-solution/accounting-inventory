import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { currentUser, requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { razorpayConfig, razorpayRequest } from "@/lib/razorpay";

const schema = z.object({ businessId: z.string().min(1), planId: z.string().min(1) });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Select a valid plan." }, { status: 400 });
  const { businessId, planId } = parsed.data;
  if (!(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const plan = await db.plan.findFirst({ where: { id: planId, isActive: true } });
  if (!plan || plan.pricePaise < 100)
    return NextResponse.json(
      { error: "This plan is unavailable or has an invalid price." },
      { status: 400 },
    );
  const { keyId } = razorpayConfig();
  if (!keyId)
    return NextResponse.json(
      { error: "Razorpay is not configured. Add test/live keys to .env first." },
      { status: 503 },
    );
  try {
    const order = await razorpayRequest<{ id: string; amount: number; currency: string }>(
      "/orders",
      {
        method: "POST",
        body: JSON.stringify({
          amount: plan.pricePaise,
          currency: "INR",
          receipt: `vf_${randomUUID().replaceAll("-", "")}`,
          notes: { businessId, planId, payerId: user.id },
        }),
      },
    );
    await db.planPayment.create({
      data: {
        businessId,
        planId,
        payerId: user.id,
        razorpayOrderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
      },
    });
    return NextResponse.json({
      data: {
        keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        planName: plan.name,
        payer: { name: user.name, email: user.email },
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not start checkout." },
      { status: 502 },
    );
  }
}
