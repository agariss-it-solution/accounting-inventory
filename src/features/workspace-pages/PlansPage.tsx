"use client";

import { useEffect, useState } from "react";
import { useBusinessName } from "@/context/BusinessContext";
import PlanCheckoutButton from "@/features/billing/PlanCheckoutButton";

type Plan = {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  durationDays: number;
  maxUsers: number | null;
  maxFirms: number | null;
};
type Subscription = { status: string; expiresAt: string; plan: Plan; isReadOnly: boolean };

export default function PlansPage() {
  const { businessId } = useBusinessName();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [message, setMessage] = useState("");
  const load = () => {
    if (!businessId) return;
    fetch(`/api/v1/plans?businessId=${encodeURIComponent(businessId)}`)
      .then((response) => response.json())
      .then((body) => {
        setPlans(body.data?.plans || []);
        setSubscription(body.data?.subscription || null);
      })
      .catch(() => setMessage("Plans could not be loaded."));
  };
  useEffect(() => {
    load();
  }, [businessId]);
  return (
    <div className="h-full overflow-auto bg-[#f3f5f8] p-5 lg:p-7">
      <div className="mx-auto max-w-[1200px] space-y-5">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Plans & Pricing</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your Agariss Bill Desk subscription.</p>
        </header>
        {subscription && (
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">Current plan</p>
                <h2 className="mt-1 text-lg font-semibold">{subscription.plan.name}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Status: {subscription.status} · Expires:{" "}
                  {new Date(subscription.expiresAt).toLocaleDateString("en-IN")}
                </p>
              </div>
              <span
                className={`h-fit rounded-full px-3 py-1 text-xs font-medium ${subscription.isReadOnly ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
              >
                {subscription.isReadOnly ? "Expired" : "Active"}
              </span>
            </div>
          </section>
        )}
        {message && (
          <p
            role="status"
            className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700"
          >
            {message}
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className="flex flex-col rounded-lg border border-slate-200 bg-white p-5"
            >
              <h2 className="text-lg font-semibold text-slate-900">{plan.name}</h2>
              <p className="mt-2 min-h-10 text-sm text-slate-500">
                {plan.description || `${plan.durationDays} days of access`}
              </p>
              <p className="mt-4 text-3xl font-semibold text-slate-900">
                ₹{(plan.pricePaise / 100).toLocaleString("en-IN")}
                <span className="ml-1 text-sm font-normal text-slate-500">
                  / {plan.durationDays} days
                </span>
              </p>
              <ul className="my-5 space-y-2 text-sm text-slate-600">
                <li>Up to {plan.maxUsers ?? "unlimited"} users</li>
                <li>Up to {plan.maxFirms ?? "unlimited"} firms</li>
              </ul>
              {plan.pricePaise > 0 ? (
                <PlanCheckoutButton
                  businessId={businessId}
                  planId={plan.id}
                  onSuccess={() => {
                    setMessage("Payment received. Your plan is active.");
                    load();
                  }}
                  className="mt-auto w-full rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-50"
                />
              ) : (
                <p className="mt-auto rounded-md bg-slate-50 px-4 py-2.5 text-center text-sm font-medium text-slate-500">
                  Trial included with a new account
                </p>
              )}
            </article>
          ))}
        </div>
        {plans.length === 0 && (
          <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No plans are currently available.
          </div>
        )}
      </div>
    </div>
  );
}
