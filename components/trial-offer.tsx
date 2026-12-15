"use client";

import { useState } from "react";
import Link from "next/link";
import { deviceLocation } from "@/lib/device-location";
import { btnCls } from "./agents/ui";

const RETURN_TO = "/county-scraper?trial=1#free-search";

// Shown to visitors outside the covered states once they've used their free search.
export function TrialOffer({ signedIn, days, price }: { signedIn: boolean; days: number; price: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const location = await deviceLocation();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planType: "agent", agentSlugs: ["county-scraper"], trial: true, location }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error ?? "Couldn't start the trial. Please try again.");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="border border-accent p-6 max-w-[680px] space-y-4">
      <h3 className="font-serif text-2xl">Keep searching with a {days}-day free trial</h3>
      <p className="text-white/70">
        You&apos;re outside the states we cover, so these counties may be new to you, and one search isn&apos;t much to go
        on. The trial gives you {days} days of full access to compare counties and export lists before you pay. People
        already working in these states know their counties, so they start with a paid plan.
      </p>
      <p className="text-white/70">
        A card is required. After {days} days you&apos;ll be charged {price} a month until you cancel. Cancel from your
        dashboard before the trial ends and you pay nothing.
      </p>
      {signedIn ? (
        <button onClick={start} disabled={busy} className={btnCls}>
          {busy ? "STARTING…" : `START ${days}-DAY FREE TRIAL →`}
        </button>
      ) : (
        <Link href={`/signup?next=${encodeURIComponent(RETURN_TO)}`} className={`inline-block ${btnCls}`}>
          CREATE ACCOUNT TO START TRIAL →
        </Link>
      )}
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <p className="text-sm text-white/60">
        One trial per customer.{" "}
        <Link href="/county-scraper/terms" className="text-accent underline">
          Certain conditions apply
        </Link>
        .
      </p>
    </div>
  );
}
