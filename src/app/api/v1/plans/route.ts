import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { getBusinessSubscription } from "@/lib/saas";

const requestSchema = z.object({ businessId: z.string().min(1), planId: z.string().min(1) });

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const [plans, subscription, pendingRequest] = await Promise.all([
    db.plan.findMany({ where: { isActive: true }, orderBy: [{ pricePaise: "asc" }, { durationDays: "asc" }] }),
    getBusinessSubscription(businessId),
    db.planRequest.findFirst({
      where: { businessId, status: "PENDING" },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return NextResponse.json({ data: { plans, subscription, pendingRequest } });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Select a valid plan." }, { status: 400 });
  const { businessId, planId } = parsed.data;
  const access = await requireBusinessAccess(businessId);
  if (!access) return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const plan = await db.plan.findFirst({ where: { id: planId, isActive: true } });
  if (!plan) return NextResponse.json({ error: "This plan is no longer available." }, { status: 404 });
  const pending = await db.planRequest.findFirst({ where: { businessId, status: "PENDING" } });
  if (pending)
    return NextResponse.json({ error: "A plan request is already waiting for review." }, { status: 409 });

  const planRequest = await db.planRequest.create({
    data: { businessId, planId, requestedBy: user.id },
    include: { plan: true },
  });
  return NextResponse.json({ data: planRequest }, { status: 201 });
}
