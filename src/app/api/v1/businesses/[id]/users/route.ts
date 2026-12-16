import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: Context) {
  const { id } = await context.params;
  if (!(await requireBusinessAccess(id))) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const memberships = await db.membership.findMany({ where: { businessId: id }, include: { user: { select: { id: true, name: true, email: true } } } });
  return NextResponse.json({ data: memberships.map((membership) => membership.user) });
}
