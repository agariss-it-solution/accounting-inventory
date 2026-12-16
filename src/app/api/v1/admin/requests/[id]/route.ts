import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ status: z.enum(["APPROVED", "REJECTED"]) });
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request status." }, { status: 400 });

  const planRequest = await db.planRequest.findUnique({ where: { id }, include: { plan: true } });
  if (!planRequest) return NextResponse.json({ error: "Plan request not found." }, { status: 404 });
  if (planRequest.status !== "PENDING")
    return NextResponse.json({ error: "This request has already been reviewed." }, { status: 409 });

  if (parsed.data.status === "APPROVED") {
    const startsAt = new Date();
    const expiresAt = new Date(startsAt.getTime() + planRequest.plan.durationDays * 86400000);
    await db.$transaction([
      db.subscription.upsert({
        where: { businessId: planRequest.businessId },
        create: {
          businessId: planRequest.businessId,
          planId: planRequest.planId,
          status: "ACTIVE",
          startsAt,
          expiresAt,
        },
        update: { planId: planRequest.planId, status: "ACTIVE", startsAt, expiresAt },
      }),
      db.planRequest.update({ where: { id }, data: { status: "APPROVED" } }),
    ]);
  } else {
    await db.planRequest.update({ where: { id }, data: { status: "REJECTED" } });
  }
  return NextResponse.json({ data: { id, status: parsed.data.status } });
}
