import { NextResponse } from "next/server";
import { destroySuperAdminSession } from "@/lib/auth";

export async function POST() {
  await destroySuperAdminSession();
  return NextResponse.json({ data: { success: true } });
}
