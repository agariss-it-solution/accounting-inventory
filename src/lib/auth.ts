import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getBusinessSubscription, isSuperAdminEmail, planRequestErrorMessage } from "@/lib/saas";

const cookieName = process.env.SESSION_COOKIE_NAME || "vf_session";
const adminCookieName = process.env.ADMIN_SESSION_COOKIE_NAME || `${cookieName}_admin`;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function secureCookieFor(request: Request) {
  const secureOverride = process.env.SESSION_COOKIE_SECURE?.trim().toLowerCase();
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase();
  if (secureOverride === "true") return true;
  if (secureOverride === "false") return false;
  return forwardedProtocol
    ? forwardedProtocol === "https"
    : new URL(request.url).protocol === "https:";
}

async function createSessionForCookie(userId: string, request: Request, name: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  await db.session.create({ data: { userId, tokenHash: hash(token), expiresAt } });
  const jar = await cookies();
  jar.set(name, token, {
    httpOnly: true,
    secure: secureCookieFor(request),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}
export async function createSession(userId: string, request: Request) {
  await createSessionForCookie(userId, request, cookieName);
}
export async function createSuperAdminSession(userId: string, request: Request) {
  await createSessionForCookie(userId, request, adminCookieName);
}
async function userFromCookie(name: string) {
  const jar = await cookies();
  const token = jar.get(name)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  return session.user;
}
export async function currentUser() {
  const user = await userFromCookie(cookieName);
  return user && !isSuperAdminEmail(user.email) ? user : null;
}
export async function currentSuperAdminUser() {
  const user = await userFromCookie(adminCookieName);
  return user && isSuperAdminEmail(user.email) ? user : null;
}
export async function destroySuperAdminSession() {
  const jar = await cookies();
  const token = jar.get(adminCookieName)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
  jar.delete(adminCookieName);
}
export async function requireBusinessAccess(businessId: string) {
  const user = await currentUser();
  if (!user) return null;
  const membership = await db.membership.findUnique({
    where: { userId_businessId: { userId: user.id, businessId } },
  });
  return membership ? { user, membership } : null;
}

export async function requireBusinessWriteAccess(businessId: string) {
  const access = await requireBusinessAccess(businessId);
  if (!access) return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (isSuperAdminEmail(access.user.email)) return null;

  const subscription = await getBusinessSubscription(businessId);
  if (!subscription)
    return NextResponse.json({ error: "Business subscription not found" }, { status: 404 });
  if (subscription.isReadOnly)
    return NextResponse.json(
      {
        error: planRequestErrorMessage(),
        code: "PLAN_EXPIRED",
        status: subscription.effectiveStatus,
        planName: subscription.plan.name,
        expiresAt: subscription.expiresAt,
      },
      { status: 402 },
    );
  return null;
}

export async function requireSuperAdminAccess() {
  const user = await currentSuperAdminUser();
  if (!user)
    return {
      user: null,
      response: NextResponse.json({ error: "Unauthenticated" }, { status: 401 }),
    };
  if (!isSuperAdminEmail(user.email))
    return {
      user: null,
      response: NextResponse.json({ error: "Super-admin access required" }, { status: 403 }),
    };
  return { user, response: null };
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
  jar.delete(cookieName);
}
