import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const planSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().max(300).optional().nullable(),
  pricePaise: z.number().int().min(0).max(100000000),
  durationDays: z.number().int().min(1).max(3650),
  maxUsers: z.number().int().min(1).max(100000).optional().nullable(),
  maxFirms: z.number().int().min(1).max(100000).optional().nullable(),
});

export async function POST(request: Request) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const parsed = planSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Enter a valid name, price and plan duration." }, { status: 400 });
  try {
    const plan = await db.plan.create({ data: parsed.data });
    return NextResponse.json({ data: plan }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A plan with this name already exists." }, { status: 409 });
  }
}
