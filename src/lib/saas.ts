import { db } from "@/lib/db";

const trialPlanName = "Free Trial";
const trialLengthDays = 14;

export function isSuperAdminEmail(email: string) {
  const configured = (process.env.SUPER_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLocaleLowerCase())
    .filter(Boolean);
  return configured.includes(email.trim().toLocaleLowerCase());
}

async function ensureStarterPlan() {
  return db.plan.upsert({
    where: { name: trialPlanName },
    create: {
      name: trialPlanName,
      description: "14-day trial",
      pricePaise: 0,
      durationDays: trialLengthDays,
      isActive: true,
    },
    update: {},
  });
}

export async function getBusinessSubscription(businessId: string) {
  const business = await db.business.findUnique({
    where: { id: businessId },
    select: { id: true },
  });
  if (!business) return null;

  let subscription = await db.subscription.findUnique({
    where: { businessId },
    include: { plan: true },
  });
  if (!subscription) {
    const plan = await ensureStarterPlan();
    const startsAt = new Date();
    const expiresAt = new Date(startsAt.getTime() + trialLengthDays * 24 * 60 * 60 * 1000);
    await db.subscription.upsert({
      where: { businessId },
      create: { businessId, planId: plan.id, status: "TRIAL", startsAt, expiresAt },
      update: {},
    });
    subscription = await db.subscription.findUnique({
      where: { businessId },
      include: { plan: true },
    });
  }
  if (!subscription) return null;

  const isExpired = subscription.status !== "SUSPENDED" && subscription.expiresAt <= new Date();
  return {
    ...subscription,
    effectiveStatus:
      subscription.status === "SUSPENDED"
        ? "SUSPENDED"
        : isExpired
          ? "EXPIRED"
          : subscription.status,
    isReadOnly: subscription.status === "SUSPENDED" || isExpired,
  };
}

export function planRequestErrorMessage() {
  return "Your plan has expired. Your business data is read-only until a plan is activated.";
}
