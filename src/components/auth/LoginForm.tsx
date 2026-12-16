"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, Check, Eye, EyeOff, ShieldCheck } from "lucide-react";

const passwordRule = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export default function Login({ initialRegister = false }: { initialRegister?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [businessName, setBusinessName] = useState(""),
    [register, setRegister] = useState(initialRegister),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [showPassword, setShowPassword] = useState(false);
  const passwordChecks = [
    { label: "8 or more characters", complete: password.length >= 8 },
    { label: "One uppercase letter", complete: /[A-Z]/.test(password) },
    { label: "One lowercase letter", complete: /[a-z]/.test(password) },
    { label: "One number", complete: /\d/.test(password) },
    { label: "One special character", complete: /[^A-Za-z0-9]/.test(password) },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (register && !passwordRule.test(password)) {
      setError(
        "Use at least 8 characters with uppercase, lowercase, a number, and a special character.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`/api/v1/auth/${register ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          register ? { name, email, password, businessName } : { email, password },
        ),
      });
      let j;
      const contentType = r.headers.get("content-type");
      if (!contentType?.includes("application/json")) {
        throw new Error(`Server returned invalid content type: ${contentType}`);
      }
      try {
        j = await r.json();
      } catch (parseError) {
        console.error("Failed to parse JSON:", parseError);
        console.error("Response status:", r.status);
        throw new Error("Server error: Invalid JSON response");
      }
      if (!r.ok) throw Error(j.error || `Request failed (${r.status})`);
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3f5f8] px-4 py-8 text-[#202b38]">
      <div className="grid w-full max-w-[980px] overflow-hidden rounded-2xl border border-[#dce2ea] bg-white shadow-[0_24px_60px_rgba(24,51,89,0.16)] lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="hidden flex-col justify-between bg-[#24384d] p-10 text-white lg:flex">
          <div>
            <div className="flex items-center gap-2 text-xl font-bold">
              <span className="grid h-8 w-8 place-items-center rounded border border-white/60 text-sm">
                V
              </span>{" "}
              VyaparFlow
            </div>
            <div className="mt-20">
              <p className="text-sm font-medium text-[#b9cadb]">BUSINESS MANAGEMENT, SIMPLIFIED</p>
              <h2 className="mt-4 text-4xl font-semibold leading-tight">
                Keep every part of your business in flow.
              </h2>
              <p className="mt-5 max-w-sm text-[15px] leading-7 text-[#c9d6e3]">
                Manage sales, purchases, payments, inventory, and reports from one secure workspace.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-[#c9d6e3]">
            <ShieldCheck size={18} /> Your data is protected and private.
          </div>
        </aside>
        <div className="p-7 sm:p-10">
          <div className="mb-8 flex items-center gap-2 text-xl font-bold text-[#202b38]">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-[#47698c] text-sm text-white">
              <Building2 size={17} />
            </span>
            Vyapar<span className="text-[#47698c]">Flow</span>
          </div>
          <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-[#47698c]">
            BUSINESS MANAGEMENT
          </div>
          <h1 className="m-0 text-[30px] font-bold tracking-tight">
            {register ? "Create your workspace" : "Welcome back"}
          </h1>
          <p className="mb-7 mt-2 text-[15px] leading-6 text-[#64748b]">
            {register
              ? "Set up your business account to get started."
              : "Sign in to continue to your business workspace."}
          </p>
          <form className="space-y-4" onSubmit={submit}>
            {register && (
              <>
                <label className="block space-y-1.5 text-sm font-medium text-[#334e68]">
                  Your name
                  <input
                    className="h-11 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none placeholder:text-[#94a3b8] focus:border-[#47698c] focus:ring-2 focus:ring-[#e6eef7]"
                    placeholder="Enter your name"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-[#334e68]">
                  Business name
                  <input
                    className="h-11 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none placeholder:text-[#94a3b8] focus:border-[#47698c] focus:ring-2 focus:ring-[#e6eef7]"
                    placeholder="Enter your business name"
                    autoComplete="organization"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </label>
              </>
            )}
            <label className="block space-y-1.5 text-sm font-medium text-[#334e68]">
              Email address
              <input
                className="h-11 w-full rounded-md border border-[#dce2ea] px-3 text-sm font-normal outline-none placeholder:text-[#94a3b8] focus:border-[#47698c] focus:ring-2 focus:ring-[#e6eef7]"
                type="email"
                placeholder="you@business.com"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-[#334e68]">
              Password
              <div className="relative">
                <input
                  className="h-11 w-full rounded-md border border-[#dce2ea] px-3 pr-11 text-sm font-normal outline-none placeholder:text-[#94a3b8] focus:border-[#47698c] focus:ring-2 focus:ring-[#e6eef7]"
                  type={showPassword ? "text" : "password"}
                  minLength={register ? 8 : 1}
                  pattern={
                    register ? "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}" : undefined
                  }
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={register ? "Create a secure password" : "Enter your password"}
                  autoComplete={register ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#64748b] hover:text-[#47698c]"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {register && (
                <div className="grid grid-cols-1 gap-1.5 pt-1 text-[13px] font-normal sm:grid-cols-2">
                  {passwordChecks.map((requirement) => (
                    <span
                      key={requirement.label}
                      className={`flex items-center gap-1.5 ${requirement.complete ? "text-emerald-700" : "text-[#64748b]"}`}
                    >
                      <span
                        className={`grid h-4 w-4 place-items-center rounded-full border ${requirement.complete ? "border-emerald-600 bg-emerald-600 text-white" : "border-[#b8c4d1] text-transparent"}`}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                      {requirement.label}
                    </span>
                  ))}
                </div>
              )}
            </label>
            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}
            <button
              className="h-11 w-full rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3c5b7b] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={busy}
            >
              {busy ? "Please wait..." : register ? "Create account" : "Sign in"}
            </button>
          </form>
          <button
            className="mt-5 w-full rounded-md border-0 bg-transparent px-2 py-2 text-sm font-medium text-[#47698c] hover:bg-[#f1f6fb]"
            onClick={() => {
              router.push(register ? "/login" : "/signup");
              setError("");
            }}
          >
            {register ? "Already have an account? Sign in" : "New to VyaparFlow? Create an account"}
          </button>
        </div>
      </div>
    </main>
  );
}
