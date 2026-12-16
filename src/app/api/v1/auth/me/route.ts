import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  return NextResponse.json({ data: { id: user.id, name: user.name, email: user.email } });
}
