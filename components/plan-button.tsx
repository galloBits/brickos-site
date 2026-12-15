"use client";

import { useState } from "react";
import Link from "next/link";

type Plan = { planType: "agent"; agentSlugs: string[] } | { planType: "bundle"; bundleId: string } | { planType: "full" };

// Starts Stripe checkout for one plan. Signed-out visitors create an account
// first and come back to `returnTo`.
export function PlanButton({
  plan,
  label,
  signedIn,
  returnTo,
  primary = false,
}: {
  plan: Plan;
  label: string;
  signedIn: boolean;
  returnTo: string;
  primary?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cls = `block w-full text-center px-4 py-3 font-mono text-xs tracking-widest transition disabled:opacity-50 ${
    primary
      ? "text-black font-bold bg-accent hover:brightness-110"
      : "border border-white/15 hover:border-accent hover:text-accent"
  }`;

  if (!signedIn) {
    return (
      <Link href={`/signup?next=${encodeURIComponent(returnTo)}`} className={cls}>
        {label}
      </Link>
    );
  }

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error ?? "Checkout failed. Please try again.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <div>
      <button onClick={checkout} disabled={loading} className={cls}>
        {loading ? "REDIRECTING…" : label}
      </button>
      {error && <p className="mt-3 text-red-400 text-sm">{error}</p>}
    </div>
  );
}
