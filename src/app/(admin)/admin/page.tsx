"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  X,
  AlertTriangle,
  RotateCcw,
  LayoutDashboard,
  Building2,
  UsersRound,
  Tags,
  CreditCard,
  ClipboardList,
  Activity,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";

type Plan = {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  durationDays: number;
  maxUsers: number | null;
  maxFirms: number | null;
  isActive: boolean;
};
type User = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  memberships: Array<{ business: { name: string } }>;
};
type Business = {
  id: string;
  name: string;
  createdAt: string;
  subscription?: { status: string; expiresAt: string; plan: { id: string; name: string } } | null;
  memberships: Array<{ role: string; user: { id: string; name: string; email: string } }>;
};
type RequestRow = {
  id: string;
  status: string;
  business: { name: string };
  plan: { name: string };
  requester: { name: string; email: string };
  createdAt: string;
};
type AdminData = {
  stats: {
    users: number;
    businesses: number;
    activeSubscriptions: number;
    pendingRequests: number;
  };
  users: User[];
  businesses: Business[];
  plans: Plan[];
  requests: RequestRow[];
};
type PaymentRow = {
  id: string;
  amountPaise: number;
  status: string;
  createdAt: string;
  business: { name: string };
  plan: { name: string };
  payer: { name: string; email: string };
  razorpayPaymentId: string | null;
  refunds: Array<{
    id: string;
    amountPaise: number;
    status: string;
    reason: string | null;
    createdAt: string;
  }>;
};
type PaymentData = {
  payments: PaymentRow[];
  grossPaise: number;
  refundedPaise: number;
  netPaise: number;
};
type AdminAction =
  | { kind: "expire"; businessId: string; businessName: string }
  | { kind: "refund"; payment: PaymentRow; remainingPaise: number };
const tabs = [
  "Overview",
  "Businesses",
  "Users",
  "Plans",
  "Subscriptions",
  "Payments",
  "Requests",
  "Logs",
] as const;
const tabIcons = {
  Overview: LayoutDashboard,
  Businesses: Building2,
  Users: UsersRound,
  Plans: Tags,
  Subscriptions: RefreshCw,
  Payments: CreditCard,
  Requests: ClipboardList,
  Logs: Activity,
};

export default function SuperAdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [needsAdminLogin, setNeedsAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview");
  const [busy, setBusy] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState("");
  const [businessSearch, setBusinessSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [message, setMessage] = useState("");
  const [paymentData, setPaymentData] = useState<PaymentData | null>(null);
  const [paymentSearch, setPaymentSearch] = useState("");
  const [adminAction, setAdminAction] = useState<AdminAction | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    price: "",
    durationDays: "30",
    maxUsers: "1",
    maxFirms: "1",
  });
  const [subscriptionForm, setSubscriptionForm] = useState({
    businessId: "",
    planId: "",
    durationDays: "",
  });

  const load = useCallback(async () => {
    const response = await fetch("/api/v1/admin");
    const body = await response.json();
    if (!response.ok) {
      if ([401, 403].includes(response.status)) {
        setNeedsAdminLogin(true);
        setMessage(body.error || "Super Admin session is not authorized. Please sign in again.");
        return null;
      }
      setMessage(body.error || "Could not load the admin dashboard.");
      return null;
    }
    setNeedsAdminLogin(false);
    setData(body.data);
    return body.data as AdminData;
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!data || (tab !== "Payments" && tab !== "Overview" && tab !== "Logs")) return;
    let cancelled = false;
    fetch("/api/v1/admin/payments")
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || `Server returned ${response.status}.`);
        if (!body.data) throw new Error("The server response did not include payment data.");
        if (cancelled) return;
        setPaymentData(body.data);
        setMessage("");
      })
      .catch((error) => {
        if (cancelled) return;
        setPaymentData(null);
        setMessage(
          error instanceof Error
            ? `Payment ledger could not be loaded: ${error.message}`
            : "Payment ledger could not be loaded. Check the server response, database migration and Prisma Client.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [tab, data]);

  const signInAsAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/auth/super-admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Super-admin sign-in failed.");
      setAdminPassword("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Super-admin sign-in failed.");
    } finally {
      setLoginBusy(false);
    }
  };

  const signOutAdmin = async () => {
    await fetch("/api/v1/auth/super-admin-logout", { method: "POST" }).catch(() => undefined);
    setData(null);
    setNeedsAdminLogin(true);
    setMessage("");
    setAdminPassword("");
  };

  const mutate = async (url: string, method: string, body: unknown) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Action failed.");
      await load();
      setMessage("Saved successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };
  const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;
  const date = (value?: string) => (value ? new Date(value).toLocaleDateString("en-IN") : "—");
  const subscriptionLabel = (business: Business) => {
    const subscription = business.subscription;
    if (!subscription) return "No plan";
    if (subscription.status === "SUSPENDED") return "Suspended";
    if (new Date(subscription.expiresAt).getTime() <= Date.now()) return "Expired";
    return subscription.status;
  };

  const activityRows = [
    ...(data?.users ?? []).map((user) => ({
      id: `user-${user.id}`,
      date: user.createdAt,
      event: "Customer account created",
      subject: `${user.name} · ${user.email}`,
      status: user.isActive ? "Enabled" : "Disabled",
    })),
    ...(data?.businesses ?? []).map((business) => ({
      id: `business-${business.id}`,
      date: business.createdAt,
      event: "Business created",
      subject: business.name,
      status: subscriptionLabel(business),
    })),
    ...(data?.requests ?? []).map((request) => ({
      id: `request-${request.id}`,
      date: request.createdAt,
      event: "Plan request",
      subject: `${request.business.name} · ${request.plan.name} · ${request.requester.email}`,
      status: request.status,
    })),
    ...(paymentData?.payments ?? []).map((payment) => ({
      id: `payment-${payment.id}`,
      date: payment.createdAt,
      event: "Plan payment",
      subject: `${payment.business.name} · ${payment.plan.name} · ${payment.payer.email} · ${money(payment.amountPaise)}`,
      status: payment.status,
    })),
    ...(paymentData?.payments ?? []).flatMap((payment) =>
      payment.refunds.map((refund) => ({
        id: `refund-${refund.id}`,
        date: refund.createdAt,
        event: "Payment refund",
        subject: `${payment.business.name} · ${payment.payer.email} · ${money(refund.amountPaise)}${refund.reason ? ` · ${refund.reason}` : ""}`,
        status: refund.status,
      })),
    ),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 200);

  if (!data && needsAdminLogin)
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#f3f6fa] px-4 py-8 sm:px-8">
        <section className="relative grid w-full max-w-[1000px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_28px_90px_rgba(30,50,80,0.14)] md:min-h-[600px] md:grid-cols-[0.92fr_1.08fr]">
          <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#20364c] via-[#294c6b] to-[#385f82] p-8 text-white sm:p-10">
            <div
              aria-hidden="true"
              className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full border border-white/10"
            />
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-white/10 font-bold">
                  V
                </span>
                <div>
                  <p className="font-semibold tracking-wide">VyaparFlow</p>
                  <p className="text-xs text-blue-100/75">Administration console</p>
                </div>
              </div>
              <div className="mt-16 max-w-sm sm:mt-24">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-blue-100">
                  <ShieldCheck size={15} /> Secure admin access
                </p>
                <h1 className="mt-5 text-3xl font-semibold leading-tight sm:text-[38px]">
                  Your SaaS business, all in one place.
                </h1>
                <p className="mt-4 text-sm leading-6 text-blue-50/80">
                  Manage customers, subscriptions and plans from your private administration
                  workspace.
                </p>
              </div>
            </div>
            <p className="relative mt-12 flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-blue-100/75">
              <ShieldCheck size={15} /> Only approved administrator accounts can sign in.
            </p>
          </aside>
          <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-14">
            <div className="mb-5 grid h-12 w-12 place-items-center rounded-xl bg-[#edf3f8] text-[#47698c]">
              <KeyRound size={22} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[.14em] text-[#47698c]">
              VyaparFlow secure access
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">
              Super Admin sign in
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter an approved admin email and the Super Admin password configured for this server.
            </p>
            <form className="mt-6 space-y-4" onSubmit={signInAsAdmin}>
              <label className="block text-sm font-medium text-slate-700">
                Admin email
                <input
                  required
                  type="email"
                  autoComplete="username"
                  value={adminEmail}
                  onChange={(event) => setAdminEmail(event.target.value)}
                  className="mt-2 h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-normal text-slate-900 outline-none transition focus:border-[#47698c] focus:ring-4 focus:ring-[#47698c]/10"
                  placeholder="you@company.com"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Password
                <span className="relative mt-2 block">
                  <input
                    required
                    type={showAdminPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 pr-12 font-normal text-slate-900 outline-none transition focus:border-[#47698c] focus:ring-4 focus:ring-[#47698c]/10"
                    placeholder="Super Admin password"
                  />
                  <button
                    type="button"
                    aria-label={showAdminPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowAdminPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-slate-400 hover:text-slate-700"
                  >
                    {showAdminPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
              {message && (
                <p
                  role="alert"
                  className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
                >
                  {message}
                </p>
              )}
              <button
                disabled={loginBusy}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#47698c] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3c5b7b] disabled:cursor-wait disabled:opacity-60"
              >
                {loginBusy ? (
                  "Signing in..."
                ) : (
                  <>
                    Sign in to Super Admin{" "}
                    <ArrowRight
                      size={17}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </form>
            <p className="mt-6 text-center text-xs leading-5 text-slate-400">
              Administrator access is restricted to approved accounts.
            </p>
          </div>
        </section>
      </main>
    );
  if (!data)
    return (
      <main className="grid min-h-screen place-items-center bg-[#f3f5f8] p-6 text-sm text-slate-500">
        {message || "Loading admin dashboard…"}
      </main>
    );
  return (
    <div className="min-h-screen overflow-auto bg-[#f4f6fa] text-slate-900">
      <div className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] backdrop-blur lg:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#52799e] to-[#304f6e] font-bold text-white shadow-sm">
            V
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">VyaparFlow</p>
            <p className="text-[11px] text-slate-500">SaaS administration</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Admin session active
          </span>
          <button
            onClick={() => void signOutAdmin()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </div>
      <main className="min-h-[calc(100vh-68px)] w-full p-4 sm:p-5 lg:p-6">
        <div className="w-full space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#52799e]">
                VyaparFlow SaaS administration
              </p>
              <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-slate-900">
                Super Admin
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage customer accounts, subscriptions, plans and payments.
              </p>
            </div>
            <button
              disabled={busy}
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> Refresh data
            </button>
          </header>
          <div className="grid min-h-[calc(100vh-230px)] w-full items-stretch gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="min-h-[calc(100vh-230px)] overflow-hidden rounded-lg bg-[#202f41] text-white lg:sticky lg:top-[88px]">
              <div className="border-b border-white/10 px-4 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-slate-400">
                  Workspace
                </p>
                <p className="mt-1 text-sm font-semibold text-white">Administration</p>
              </div>
              <nav aria-label="Super Admin sections" className="space-y-1 p-2.5">
                {tabs.map((item) => {
                  const Icon = tabIcons[item];
                  return (
                    <button
                      key={item}
                      onClick={() => setTab(item)}
                      aria-current={tab === item ? "page" : undefined}
                      className={`flex w-full items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-left text-sm font-medium transition ${tab === item ? "border-[#9fc4e5] bg-white/10 text-white" : "border-transparent text-slate-300 hover:bg-white/5 hover:text-white"}`}
                    >
                      <Icon size={17} strokeWidth={1.9} />
                      <span>{item}</span>
                      {item === "Requests" && data.stats.pendingRequests > 0 && (
                        <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {data.stats.pendingRequests}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="mx-4 mb-4 mt-5 border-t border-white/10 pt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-slate-400">
                  SaaS health
                </p>
                <p className="mt-1.5 text-xs leading-5 text-slate-300">
                  {data.stats.activeSubscriptions} active subscriptions across{" "}
                  {data.stats.businesses} businesses.
                </p>
              </div>
            </aside>
            <div className="min-w-0 space-y-5">
              {message && (
                <div
                  role="status"
                  className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
                >
                  {message}
                </div>
              )}
              {tab === "Overview" && (
                <>
                  <div className="grid overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: "Users",
                        value: data.stats.users,
                        note: "Registered accounts",
                        Icon: UsersRound,
                        iconStyle: "bg-blue-50 text-blue-700",
                      },
                      {
                        label: "Businesses",
                        value: data.stats.businesses,
                        note: "Customer workspaces",
                        Icon: Building2,
                        iconStyle: "bg-violet-50 text-violet-700",
                      },
                      {
                        label: "Active subscriptions",
                        value: data.stats.activeSubscriptions,
                        note: "Currently with access",
                        Icon: RefreshCw,
                        iconStyle: "bg-emerald-50 text-emerald-700",
                      },
                      {
                        label: "Pending requests",
                        value: data.stats.pendingRequests,
                        note: "Awaiting review",
                        Icon: ClipboardList,
                        iconStyle: "bg-amber-50 text-amber-700",
                      },
                    ].map(({ label, value, note, Icon, iconStyle }) => (
                      <article
                        key={label}
                        className="border-b border-slate-100 p-5 transition-colors hover:bg-slate-50/60 sm:border-r xl:border-b-0 [&:nth-child(2n)]:sm:border-r-0 xl:[&:nth-child(2n)]:border-r xl:[&:last-child]:border-r-0"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-slate-500">{label}</p>
                            <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight text-slate-900">
                              {value}
                            </p>
                            <p className="mt-2 text-xs text-slate-400">{note}</p>
                          </div>
                          <span
                            className={`grid h-11 w-11 place-items-center rounded-xl ${iconStyle}`}
                          >
                            <Icon size={20} strokeWidth={1.8} />
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                  <section className="overflow-hidden border-y border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                      <div>
                        <h2 className="font-semibold text-slate-900">Subscription revenue</h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Based on payments recorded through Razorpay.
                        </p>
                      </div>
                      <button
                        onClick={() => setTab("Payments")}
                        className="inline-flex items-center gap-1 text-sm font-medium text-[#47698c] hover:text-[#2f506e]"
                      >
                        Open payment ledger <ArrowUpRight size={15} />
                      </button>
                    </div>
                    <div className="grid divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      {[
                        {
                          label: "Gross collected",
                          amount: paymentData?.grossPaise,
                          tone: "text-slate-900",
                        },
                        {
                          label: "Refunded",
                          amount: paymentData?.refundedPaise,
                          tone: "text-rose-700",
                        },
                        {
                          label: "Net revenue",
                          amount: paymentData?.netPaise,
                          tone: "text-emerald-700",
                        },
                      ].map((metric) => (
                        <div key={metric.label} className="px-5 py-4">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            {metric.label}
                          </p>
                          <p
                            className={`mt-1.5 text-2xl font-semibold tracking-tight ${metric.tone}`}
                          >
                            {metric.amount === undefined ? "—" : money(metric.amount)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="overflow-hidden border-y border-slate-200 bg-white">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                      <div>
                        <h2 className="font-semibold text-slate-900">Recent businesses</h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Latest customer workspaces and plan status.
                        </p>
                      </div>
                      <button
                        onClick={() => setTab("Businesses")}
                        className="inline-flex items-center gap-1 text-sm font-medium text-[#47698c] hover:text-[#2f506e]"
                      >
                        View all <ArrowUpRight size={15} />
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] text-left text-sm">
                        <thead className="border-b bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="p-3">Business</th>
                            <th className="p-3">Plan</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Expires</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.businesses.slice(0, 8).map((business) => {
                            const status = subscriptionLabel(business);
                            const owner =
                              business.memberships.find((membership) => membership.role === "OWNER")
                                ?.user || business.memberships[0]?.user;
                            return (
                              <tr
                                key={business.id}
                                className="border-b last:border-0 transition hover:bg-slate-50/70"
                              >
                                <td className="p-3.5">
                                  <span className="font-medium text-slate-900">
                                    {business.name}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-slate-400">
                                    {owner?.email || "No owner assigned"}
                                  </span>
                                </td>
                                <td className="p-3.5">{business.subscription?.plan.name || "—"}</td>
                                <td className="p-3.5">
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${status === "ACTIVE" || status === "TRIAL" ? "bg-emerald-50 text-emerald-700" : status === "Suspended" || status === "Expired" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}
                                  >
                                    {status}
                                  </span>
                                </td>
                                <td className="p-3.5 text-slate-600">
                                  {date(business.subscription?.expiresAt)}
                                </td>
                              </tr>
                            );
                          })}
                          {data.businesses.length === 0 && (
                            <tr>
                              <td colSpan={4} className="p-10 text-center text-sm text-slate-500">
                                No customer businesses yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
              {tab === "Businesses" && (
                <section className="overflow-hidden border-y border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
                    <div>
                      <h2 className="font-semibold text-slate-900">Customer businesses</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        View owners, plans, expiry and account access.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={businessSearch}
                      onChange={(event) => setBusinessSearch(event.target.value)}
                      placeholder="Search business or owner..."
                      className="h-10 w-full max-w-sm rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#47698c]"
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="p-3">Business</th>
                          <th className="p-3">Owner</th>
                          <th className="p-3">Users</th>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Expires</th>
                          <th className="p-3">Manage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.businesses
                          .filter((business) => {
                            const owner =
                              business.memberships.find((membership) => membership.role === "OWNER")
                                ?.user || business.memberships[0]?.user;
                            return `${business.name} ${owner?.name || ""} ${owner?.email || ""}`
                              .toLowerCase()
                              .includes(businessSearch.toLowerCase());
                          })
                          .map((business) => {
                            const owner =
                              business.memberships.find((membership) => membership.role === "OWNER")
                                ?.user || business.memberships[0]?.user;
                            const status = subscriptionLabel(business);
                            return (
                              <tr key={business.id} className="border-t">
                                <td className="p-3 font-medium text-slate-900">{business.name}</td>
                                <td className="p-3">
                                  {owner ? (
                                    <>
                                      {owner.name}
                                      <span className="block text-xs text-slate-500">
                                        {owner.email}
                                      </span>
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="p-3">{business.memberships.length}</td>
                                <td className="p-3">{business.subscription?.plan.name || "—"}</td>
                                <td className="p-3">
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${status === "ACTIVE" || status === "TRIAL" ? "bg-emerald-50 text-emerald-700" : status === "Suspended" || status === "Expired" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}
                                  >
                                    {status}
                                  </span>
                                </td>
                                <td className="p-3">{date(business.subscription?.expiresAt)}</td>
                                <td className="space-x-2 whitespace-nowrap p-3">
                                  <button
                                    disabled={busy}
                                    onClick={() => {
                                      setSubscriptionForm({
                                        businessId: business.id,
                                        planId: business.subscription?.plan.id || "",
                                        durationDays: "",
                                      });
                                      setTab("Subscriptions");
                                    }}
                                    className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                                  >
                                    {business.subscription ? "Manage plan" : "Assign plan"}
                                  </button>
                                  {business.subscription && status !== "Expired" && (
                                    <button
                                      disabled={busy}
                                      onClick={() =>
                                        setAdminAction({
                                          kind: "expire",
                                          businessId: business.id,
                                          businessName: business.name,
                                        })
                                      }
                                      className="rounded border border-amber-200 px-3 py-1.5 text-xs text-amber-800"
                                    >
                                      Expire now
                                    </button>
                                  )}
                                  {business.subscription &&
                                    business.subscription.status !== "SUSPENDED" && (
                                      <button
                                        disabled={busy}
                                        onClick={() =>
                                          void mutate("/api/v1/admin/subscriptions", "POST", {
                                            businessId: business.id,
                                            action: "suspend",
                                          })
                                        }
                                        className="rounded border border-rose-200 px-3 py-1.5 text-xs text-rose-700"
                                      >
                                        Suspend
                                      </button>
                                    )}
                                </td>
                              </tr>
                            );
                          })}
                        {data.businesses.filter((business) =>
                          `${business.name} ${business.memberships.map((membership) => `${membership.user.name} ${membership.user.email}`).join(" ")}`
                            .toLowerCase()
                            .includes(businessSearch.toLowerCase()),
                        ).length === 0 && (
                          <tr>
                            <td colSpan={7} className="p-8 text-center text-sm text-slate-500">
                              No matching businesses.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {tab === "Users" && (
                <section className="overflow-x-auto border-y border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
                    <div>
                      <h2 className="font-semibold text-slate-900">User accounts</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Search accounts and control sign-in access.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(event) => setUserSearch(event.target.value)}
                      placeholder="Search name, email or business..."
                      className="h-10 w-full max-w-sm rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#47698c]"
                    />
                  </div>
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-3">User</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Business</th>
                        <th className="p-3">Joined</th>
                        <th className="p-3">Access</th>
                        <th className="p-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.users
                        .filter((user) =>
                          `${user.name} ${user.email} ${user.memberships.map((membership) => membership.business.name).join(" ")}`
                            .toLowerCase()
                            .includes(userSearch.toLowerCase()),
                        )
                        .map((user) => (
                          <tr key={user.id} className="border-t">
                            <td className="p-3 font-medium">{user.name}</td>
                            <td className="p-3">{user.email}</td>
                            <td className="p-3">
                              {user.memberships
                                .map((membership) => membership.business.name)
                                .join(", ") || "—"}
                            </td>
                            <td className="p-3">{date(user.createdAt)}</td>
                            <td className="p-3">{user.isActive ? "Enabled" : "Disabled"}</td>
                            <td className="p-3">
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void mutate(`/api/v1/admin/users/${user.id}`, "PATCH", {
                                    isActive: !user.isActive,
                                  })
                                }
                                className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                              >
                                {user.isActive ? "Disable" : "Enable"}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </section>
              )}
              {tab === "Plans" && (
                <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                  <section className="overflow-x-auto border-y border-slate-200 bg-white">
                    <table className="w-full min-w-[680px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Price</th>
                          <th className="p-3">Duration</th>
                          <th className="p-3">Limits</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.plans.map((plan) => (
                          <tr key={plan.id} className="border-t">
                            <td className="p-3 font-medium">{plan.name}</td>
                            <td className="p-3">{money(plan.pricePaise)}</td>
                            <td className="p-3">{plan.durationDays} days</td>
                            <td className="p-3">
                              {plan.maxUsers ?? "Unlimited"} users · {plan.maxFirms ?? "Unlimited"}{" "}
                              firms
                            </td>
                            <td className="p-3">{plan.isActive ? "Active" : "Inactive"}</td>
                            <td className="space-x-2 p-3">
                              <button
                                disabled={busy}
                                onClick={() => {
                                  setEditingPlanId(plan.id);
                                  setPlanForm({
                                    name: plan.name,
                                    description: plan.description || "",
                                    price: String(plan.pricePaise / 100),
                                    durationDays: String(plan.durationDays),
                                    maxUsers: String(plan.maxUsers ?? 1),
                                    maxFirms: String(plan.maxFirms ?? 1),
                                  });
                                }}
                                className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                              >
                                Edit
                              </button>
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void mutate(`/api/v1/admin/plans/${plan.id}`, "PATCH", {
                                    isActive: !plan.isActive,
                                  })
                                }
                                className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                              >
                                {plan.isActive ? "Deactivate" : "Activate"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                  <form
                    className="space-y-3 border-l-2 border-slate-200 bg-white p-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const payload = {
                        ...planForm,
                        pricePaise: Math.round(Number(planForm.price || 0) * 100),
                        durationDays: Number(planForm.durationDays),
                        maxUsers: Number(planForm.maxUsers),
                        maxFirms: Number(planForm.maxFirms),
                      };
                      void mutate(
                        editingPlanId
                          ? `/api/v1/admin/plans/${editingPlanId}`
                          : "/api/v1/admin/plans",
                        editingPlanId ? "PATCH" : "POST",
                        payload,
                      ).then(() => {
                        setEditingPlanId("");
                        setPlanForm({
                          name: "",
                          description: "",
                          price: "",
                          durationDays: "30",
                          maxUsers: "1",
                          maxFirms: "1",
                        });
                      });
                    }}
                  >
                    <h2 className="font-semibold">{editingPlanId ? "Edit plan" : "Create plan"}</h2>
                    {(
                      [
                        ["name", "Plan name"],
                        ["description", "Description"],
                        ["price", "Price (₹)"],
                        ["durationDays", "Duration (days)"],
                        ["maxUsers", "User limit"],
                        ["maxFirms", "Firm limit"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="block text-xs font-medium text-slate-600">
                        {label}
                        <input
                          required={key !== "description"}
                          type={key === "name" || key === "description" ? "text" : "number"}
                          min={key === "price" ? "0" : "1"}
                          value={planForm[key]}
                          onChange={(event) =>
                            setPlanForm((current) => ({ ...current, [key]: event.target.value }))
                          }
                          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        />
                      </label>
                    ))}
                    <button
                      disabled={busy}
                      className="w-full rounded-md bg-[#47698c] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {editingPlanId ? "Save changes" : "Create plan"}
                    </button>
                    {editingPlanId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlanId("");
                          setPlanForm({
                            name: "",
                            description: "",
                            price: "",
                            durationDays: "30",
                            maxUsers: "1",
                            maxFirms: "1",
                          });
                        }}
                        className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-600"
                      >
                        Cancel edit
                      </button>
                    )}
                  </form>
                </div>
              )}
              {tab === "Subscriptions" && (
                <div className="space-y-4">
                  <form
                    className="flex flex-wrap items-end gap-3 border-y border-slate-200 bg-white px-4 py-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void mutate("/api/v1/admin/subscriptions", "POST", {
                        ...subscriptionForm,
                        durationDays: subscriptionForm.durationDays
                          ? Number(subscriptionForm.durationDays)
                          : undefined,
                      });
                    }}
                  >
                    <label className="min-w-[220px] flex-1 text-xs text-slate-600">
                      Business
                      <CustomSelect
                        required
                        value={subscriptionForm.businessId}
                        onChange={(event) =>
                          setSubscriptionForm((v) => ({ ...v, businessId: event.target.value }))
                        }
                        className="mt-1 w-full rounded border p-2 text-sm"
                      >
                        <option value="">Select business</option>
                        {data.businesses.map((business) => (
                          <option key={business.id} value={business.id}>
                            {business.name}
                          </option>
                        ))}
                      </CustomSelect>
                    </label>
                    <label className="min-w-[200px] flex-1 text-xs text-slate-600">
                      Plan
                      <CustomSelect
                        required
                        value={subscriptionForm.planId}
                        onChange={(event) =>
                          setSubscriptionForm((v) => ({ ...v, planId: event.target.value }))
                        }
                        className="mt-1 w-full rounded border p-2 text-sm"
                      >
                        <option value="">Select plan</option>
                        {data.plans
                          .filter((plan) => plan.isActive)
                          .map((plan) => (
                            <option key={plan.id} value={plan.id}>
                              {plan.name}
                            </option>
                          ))}
                      </CustomSelect>
                    </label>
                    <label className="w-40 text-xs text-slate-600">
                      Custom days
                      <input
                        type="number"
                        min="1"
                        value={subscriptionForm.durationDays}
                        onChange={(event) =>
                          setSubscriptionForm((v) => ({ ...v, durationDays: event.target.value }))
                        }
                        className="mt-1 w-full rounded border p-2 text-sm"
                        placeholder="Plan default"
                      />
                    </label>
                    <button
                      disabled={busy}
                      className="rounded-md bg-[#47698c] px-4 py-2 text-sm text-white"
                    >
                      Activate
                    </button>
                  </form>
                  <div className="overflow-x-auto border-y border-slate-200 bg-white">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="p-3">Business</th>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Expires</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.businesses.map((business) => (
                          <tr key={business.id} className="border-t">
                            <td className="p-3">{business.name}</td>
                            <td className="p-3">{business.subscription?.plan.name || "—"}</td>
                            <td className="p-3">{business.subscription?.status || "—"}</td>
                            <td className="p-3">{date(business.subscription?.expiresAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {tab === "Payments" && (
                <section className="overflow-x-auto border-y border-slate-200 bg-white">
                  <div className="grid divide-y divide-slate-100 border-b border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    {[
                      ["Gross payments", paymentData?.grossPaise ?? 0],
                      ["Refunded", paymentData?.refundedPaise ?? 0],
                      ["Net revenue", paymentData?.netPaise ?? 0],
                    ].map(([label, amount]) => (
                      <div key={String(label)} className="px-5 py-4">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          {label}
                        </p>
                        <p className="mt-1.5 text-xl font-semibold text-slate-900">
                          {money(Number(amount))}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <h2 className="font-semibold">Customer payments &amp; refunds</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Captured subscription charges, status and refund history.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={paymentSearch}
                      onChange={(event) => setPaymentSearch(event.target.value)}
                      placeholder="Search user, business, plan..."
                      className="h-10 w-full max-w-sm rounded-md border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <table className="w-full min-w-[950px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Business / Plan</th>
                        <th className="p-3">Payment</th>
                        <th className="p-3">Amount</th>
                        <th className="p-3">Date</th>
                        <th className="p-3">Refunds</th>
                        <th className="p-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(paymentData?.payments || [])
                        .filter((p) =>
                          `${p.payer.name} ${p.payer.email} ${p.business.name} ${p.plan.name}`
                            .toLowerCase()
                            .includes(paymentSearch.toLowerCase()),
                        )
                        .map((p) => {
                          const refunded = p.refunds
                            .filter((r) => r.status !== "FAILED")
                            .reduce((sum, r) => sum + r.amountPaise, 0);
                          const remaining = p.amountPaise - refunded;
                          return (
                            <tr key={p.id} className="border-t">
                              <td className="p-3">
                                {p.payer.name}
                                <span className="block text-xs text-slate-500">
                                  {p.payer.email}
                                </span>
                              </td>
                              <td className="p-3">
                                {p.business.name}
                                <span className="block text-xs text-slate-500">{p.plan.name}</span>
                              </td>
                              <td className="p-3">
                                {p.status}
                                <span className="block max-w-40 truncate text-xs text-slate-400">
                                  {p.razorpayPaymentId || "—"}
                                </span>
                              </td>
                              <td className="p-3 font-medium">{money(p.amountPaise)}</td>
                              <td className="p-3">{date(p.createdAt)}</td>
                              <td className="p-3">
                                {p.refunds.length
                                  ? p.refunds
                                      .map((r) => `${money(r.amountPaise)} ${r.status}`)
                                      .join(", ")
                                  : "—"}
                              </td>
                              <td className="p-3">
                                {p.status === "CAPTURED" && remaining >= 100 ? (
                                  <button
                                    disabled={busy}
                                    onClick={() => {
                                      setRefundAmount("");
                                      setRefundReason("");
                                      setAdminAction({
                                        kind: "refund",
                                        payment: p,
                                        remainingPaise: remaining,
                                      });
                                    }}
                                    className="rounded border border-rose-200 px-3 py-1.5 text-xs text-rose-700"
                                  >
                                    Refund
                                  </button>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      {!paymentData?.payments.length && (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-sm text-slate-500">
                            No subscription payments recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </section>
              )}
              {tab === "Requests" && (
                <section className="overflow-x-auto border-y border-slate-200 bg-white">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-3">Business</th>
                        <th className="p-3">Requested plan</th>
                        <th className="p-3">Requested by</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.requests.map((request) => (
                        <tr key={request.id} className="border-t">
                          <td className="p-3">{request.business.name}</td>
                          <td className="p-3">{request.plan.name}</td>
                          <td className="p-3">
                            {request.requester.name}
                            <span className="block text-xs text-slate-500">
                              {request.requester.email}
                            </span>
                          </td>
                          <td className="p-3">{request.status}</td>
                          <td className="space-x-2 p-3">
                            {request.status === "PENDING" && (
                              <>
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    void mutate(`/api/v1/admin/requests/${request.id}`, "PATCH", {
                                      status: "APPROVED",
                                    })
                                  }
                                  className="rounded bg-emerald-600 px-3 py-1.5 text-xs text-white"
                                >
                                  Approve
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    void mutate(`/api/v1/admin/requests/${request.id}`, "PATCH", {
                                      status: "REJECTED",
                                    })
                                  }
                                  className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
              {tab === "Logs" && (
                <section className="overflow-hidden border-y border-slate-200 bg-white">
                  <div className="border-b border-slate-200 p-4">
                    <h2 className="font-semibold text-slate-900">Recent activity</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Recent account, business, plan request, payment and refund records.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="p-3">Date</th>
                          <th className="p-3">Event</th>
                          <th className="p-3">Details</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activityRows.map((row) => (
                          <tr key={row.id} className="border-t border-slate-100">
                            <td className="whitespace-nowrap p-3 text-slate-600">
                              {new Date(row.date).toLocaleString("en-IN")}
                            </td>
                            <td className="p-3 font-medium text-slate-800">{row.event}</td>
                            <td className="p-3 text-slate-600">{row.subject}</td>
                            <td className="p-3">{row.status}</td>
                          </tr>
                        ))}
                        {activityRows.length === 0 && (
                          <tr>
                            <td colSpan={4} className="p-8 text-center text-sm text-slate-500">
                              No activity records found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>
      {adminAction && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setAdminAction(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-action-title"
            className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
          >
            <header className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div className="flex gap-3">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${adminAction.kind === "expire" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}
                >
                  {adminAction.kind === "expire" ? (
                    <AlertTriangle size={19} />
                  ) : (
                    <RotateCcw size={19} />
                  )}
                </span>
                <div>
                  <h2 id="admin-action-title" className="text-lg font-semibold text-slate-900">
                    {adminAction.kind === "expire" ? "Expire subscription" : "Refund payment"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {adminAction.kind === "expire"
                      ? "Review the effect before changing access."
                      : "Choose the amount to send back through Razorpay."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                disabled={busy}
                onClick={() => setAdminAction(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </header>
            {adminAction.kind === "expire" ? (
              <div className="px-6 py-5">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="font-medium text-slate-900">{adminAction.businessName}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Its subscription will expire immediately. The customer can still view existing
                    information, but cannot save new bills or other entries until a plan is active.
                  </p>
                </div>
                <footer className="mt-6 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setAdminAction(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const action = adminAction;
                      if (action.kind !== "expire") return;
                      void mutate("/api/v1/admin/subscriptions", "POST", {
                        businessId: action.businessId,
                        action: "expire",
                      }).then(() => setAdminAction(null));
                    }}
                    className="rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {busy ? "Applying…" : "Expire plan now"}
                  </button>
                </footer>
              </div>
            ) : (
              <form
                className="px-6 py-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (adminAction.kind !== "refund") return;
                  const amountPaise = refundAmount.trim()
                    ? Math.round(Number(refundAmount) * 100)
                    : undefined;
                  if (
                    amountPaise !== undefined &&
                    (!Number.isFinite(amountPaise) ||
                      amountPaise < 100 ||
                      amountPaise > adminAction.remainingPaise)
                  ) {
                    setMessage("Enter a valid refund amount within the remaining balance.");
                    return;
                  }
                  const paymentId = adminAction.payment.id;
                  void mutate(`/api/v1/admin/payments/${paymentId}/refund`, "POST", {
                    amountPaise,
                    reason: refundReason.trim(),
                  }).then(() => setAdminAction(null));
                }}
              >
                <div className="rounded-xl bg-slate-50 p-4 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Customer</span>
                    <span className="text-right font-medium text-slate-900">
                      {adminAction.payment.payer.name}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between gap-3">
                    <span className="text-slate-500">Payment amount</span>
                    <span className="font-medium text-slate-900">
                      {money(adminAction.payment.amountPaise)}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between gap-3">
                    <span className="text-slate-500">Remaining refundable</span>
                    <span className="font-semibold text-emerald-700">
                      {money(adminAction.remainingPaise)}
                    </span>
                  </div>
                </div>
                <label className="mt-4 block text-sm font-medium text-slate-700">
                  Refund amount (₹)
                  <input
                    type="number"
                    min="1"
                    max={(adminAction.remainingPaise / 100).toFixed(2)}
                    step="0.01"
                    value={refundAmount}
                    onChange={(event) => setRefundAmount(event.target.value)}
                    placeholder={`Leave blank for full ${money(adminAction.remainingPaise)}`}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#47698c] focus:ring-4 focus:ring-[#47698c]/10"
                  />
                </label>
                <label className="mt-4 block text-sm font-medium text-slate-700">
                  Reason <span className="font-normal text-slate-400">(optional)</span>
                  <textarea
                    maxLength={200}
                    rows={3}
                    value={refundReason}
                    onChange={(event) => setRefundReason(event.target.value)}
                    placeholder="Add a short note for this refund"
                    className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#47698c] focus:ring-4 focus:ring-[#47698c]/10"
                  />
                </label>
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Razorpay may take time to process the refund. The status will update in this
                  payment ledger.
                </p>
                <footer className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setAdminAction(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    {busy ? "Sending…" : "Confirm refund"}
                  </button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
