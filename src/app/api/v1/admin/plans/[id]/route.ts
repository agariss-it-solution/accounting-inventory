import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().max(300).nullable().optional(),
  pricePaise: z.number().int().min(0).max(100000000).optional(),
  durationDays: z.number().int().min(1).max(3650).optional(),
  maxUsers: z.number().int().min(1).max(100000).nullable().optional(),
  maxFirms: z.number().int().min(1).max(100000).nullable().optional(),
  isActive: z.boolean().optional(),
});
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid plan details." }, { status: 400 });
  try {
    const plan = await db.plan.update({ where: { id }, data: parsed.data });
    return NextResponse.json({ data: plan });
  } catch {
    return NextResponse.json({ error: "Could not update this plan." }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const { id } = await context.params;
  const plan = await db.plan.update({ where: { id }, data: { isActive: false } }).catch(() => null);
  if (!plan) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  return NextResponse.json({ data: plan });
}
