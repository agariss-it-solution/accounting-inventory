import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  businessId: z.string().min(1),
  planId: z.string().min(1).optional(),
  durationDays: z.number().int().min(1).max(3650).optional(),
  action: z.enum(["suspend", "expire"]).optional(),
});

export async function POST(request: Request) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Select a business and plan." }, { status: 400 });
  if (parsed.data.action === "suspend") {
    const subscription = await db.subscription
      .update({
        where: { businessId: parsed.data.businessId },
        data: { status: "SUSPENDED" },
        include: { plan: true, business: { select: { id: true, name: true } } },
      })
      .catch(() => null);
    if (!subscription)
      return NextResponse.json(
        { error: "This business has no subscription to suspend." },
        { status: 404 },
      );
    return NextResponse.json({ data: subscription });
  }
  if (parsed.data.action === "expire") {
    const subscription = await db.subscription
      .update({
        where: { businessId: parsed.data.businessId },
        data: { expiresAt: new Date(Date.now() - 1000) },
        include: { plan: true, business: { select: { id: true, name: true } } },
      })
      .catch(() => null);
    if (!subscription)
      return NextResponse.json(
        { error: "This business has no subscription to expire." },
        { status: 404 },
      );
    return NextResponse.json({ data: subscription });
  }
  if (!parsed.data.planId)
    return NextResponse.json(
      { error: "Select a plan to activate this business." },
      { status: 400 },
    );
  const [business, plan] = await Promise.all([
    db.business.findUnique({ where: { id: parsed.data.businessId }, select: { id: true } }),
    db.plan.findUnique({ where: { id: parsed.data.planId } }),
  ]);
  if (!business || !plan)
    return NextResponse.json({ error: "Business or plan not found." }, { status: 404 });
  const startsAt = new Date();
  const expiresAt = new Date(
    startsAt.getTime() + (parsed.data.durationDays || plan.durationDays) * 24 * 60 * 60 * 1000,
  );
  const subscription = await db.subscription.upsert({
    where: { businessId: business.id },
    create: { businessId: business.id, planId: plan.id, status: "ACTIVE", startsAt, expiresAt },
    update: { planId: plan.id, status: "ACTIVE", startsAt, expiresAt },
    include: { plan: true, business: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ data: subscription });
}
