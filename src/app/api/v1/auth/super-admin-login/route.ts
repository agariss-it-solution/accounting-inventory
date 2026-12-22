import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { createSuperAdminSession } from "@/lib/auth";
import { isSuperAdminEmail } from "@/lib/saas";

const schema = z.object({ email: z.email(), password: z.string().min(1) });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Enter your admin email and password." }, { status: 400 });

  const email = parsed.data.email.trim();
  if (!isSuperAdminEmail(email))
    return NextResponse.json(
      {
        error:
          "Invalid Super Admin email or password, or this email is not enabled for admin access.",
      },
      { status: 401 },
    );

  const configuredPassword = process.env.SUPER_ADMIN_PASSWORD;
  if (!configuredPassword)
    return NextResponse.json(
      {
        error:
          "Super Admin password is not configured. Add SUPER_ADMIN_PASSWORD to .env and restart the server.",
      },
      { status: 503 },
    );
  const configuredBuffer = Buffer.from(configuredPassword, "utf8");
  const submittedBuffer = Buffer.from(parsed.data.password, "utf8");
  const passwordMatches =
    configuredBuffer.length === submittedBuffer.length &&
    timingSafeEqual(configuredBuffer, submittedBuffer);
  if (!passwordMatches)
    return NextResponse.json(
      {
        error:
          "Invalid Super Admin email or password, or this email is not enabled for admin access.",
      },
      { status: 401 },
    );

  let user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const passwordHash = await bcrypt.hash(configuredPassword, 12);
    user = await db.user
      .create({ data: { name: "Super Admin", email, passwordHash } })
      .catch(() => db.user.findUnique({ where: { email } }));
  }
  if (!user || !user.isActive)
    return NextResponse.json(
      { error: "This Super Admin account is disabled. Ask an active admin to re-enable it." },
      { status: 401 },
    );

  await createSuperAdminSession(user.id, request);
  return NextResponse.json({ data: { id: user.id, name: user.name, email: user.email } });
}
