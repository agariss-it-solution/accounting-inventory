import { NextResponse } from "next/server";
import { requireSuperAdminAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { isSuperAdminEmail } from "@/lib/saas";

export async function GET() {
  const access = await requireSuperAdminAccess();
  if (access.response) return access.response;

  const [users, businesses, plans, requests] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        memberships: {
          select: {
            role: true,
            business: {
              select: { id: true, name: true, subscription: { include: { plan: true } } },
            },
          },
        },
      },
    }),
    db.business.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        memberships: {
          select: { role: true, user: { select: { id: true, name: true, email: true } } },
        },
        subscription: { include: { plan: true } },
      },
    }),
    db.plan.findMany({ orderBy: [{ isActive: "desc" }, { pricePaise: "asc" }] }),
    db.planRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        business: { select: { id: true, name: true } },
        plan: true,
        requester: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  // Super-admin identities are for console access, not customer accounts.
  const customerUsers = users.filter((user) => !isSuperAdminEmail(user.email));

  const now = Date.now();
  const activeSubscriptions = businesses.filter(
    (business) =>
      business.subscription &&
      business.subscription.status !== "SUSPENDED" &&
      business.subscription.expiresAt.getTime() > now,
  ).length;
  return NextResponse.json({
    data: {
      users: customerUsers,
      businesses,
      plans,
      requests,
      stats: {
        users: customerUsers.length,
        businesses: businesses.length,
        activeSubscriptions,
        pendingRequests: requests.filter((request) => request.status === "PENDING").length,
      },
    },
  });
}
