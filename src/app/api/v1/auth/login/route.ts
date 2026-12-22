import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { isSuperAdminEmail } from "@/lib/saas";
const schema = z.object({ email: z.email(), password: z.string().min(1) });
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  // Super Admin credentials are accepted only by the dedicated /admin sign-in.
  if (isSuperAdminEmail(parsed.data.email))
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (
    !user ||
    !user.isActive ||
    !(await bcrypt.compare(parsed.data.password, user.passwordHash))
  )
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  await createSession(user.id, req);
  return NextResponse.json({ data: { id: user.id, name: user.name, email: user.email } });
}
