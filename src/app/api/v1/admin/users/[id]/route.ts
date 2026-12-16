import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ isActive: z.boolean() });
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid account status." }, { status: 400 });
  if (id === access.user?.id && !parsed.data.isActive)
    return NextResponse.json({ error: "You cannot disable your own super-admin account." }, { status: 400 });
  const user = await db.user.update({
    where: { id },
    data: { isActive: parsed.data.isActive },
    select: { id: true, name: true, email: true, isActive: true },
  }).catch(() => null);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (!parsed.data.isActive) await db.session.deleteMany({ where: { userId: id } });
  return NextResponse.json({ data: user });
}
