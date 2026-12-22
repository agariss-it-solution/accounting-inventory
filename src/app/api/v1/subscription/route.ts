import { NextResponse } from "next/server";
import { currentUser, requireBusinessAccess } from "@/lib/auth";
import { getBusinessSubscription, isSuperAdminEmail } from "@/lib/saas";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const businessId = new URL(request.url).searchParams.get("businessId") || "";
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });

  const subscription = await getBusinessSubscription(businessId);
  if (!subscription) return NextResponse.json({ error: "Business not found" }, { status: 404 });
  return NextResponse.json({
    data: {
      id: subscription.id,
      status: subscription.effectiveStatus,
      plan: subscription.plan,
      startsAt: subscription.startsAt,
      expiresAt: subscription.expiresAt,
      isTrial: subscription.status === "TRIAL" || subscription.plan.name === "Free Trial",
      isReadOnly: subscription.isReadOnly,
      isSuperAdmin: isSuperAdminEmail(user.email),
    },
  });
}
