import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { getBusinessSubscription } from "@/lib/saas";
const passwordRule = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const schema = z.object({
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(8),
  businessName: z.string().min(2),
});
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid registration details", details: parsed.error.flatten() },
      { status: 400 },
    );
  if (!passwordRule.test(parsed.data.password))
    return NextResponse.json(
      {
        error:
          "Password must have at least 8 characters, including uppercase, lowercase, a number, and a special character.",
      },
      { status: 400 },
    );
  const { name, email, password, businessName } = parsed.data;
  if (await db.user.findUnique({ where: { email } }))
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash,
      memberships: {
        create: {
          role: "OWNER",
          business: { create: { name: businessName, firms: { create: { name: "Main Firm" } } } },
        },
      },
    },
  });
  const membership = await db.membership.findFirst({ where: { userId: user.id } });
  if (membership) await getBusinessSubscription(membership.businessId);
  await createSession(user.id, req);
  return NextResponse.json(
    { data: { id: user.id, name: user.name, email: user.email } },
    { status: 201 },
  );
}
