"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { deviceLocation } from "@/lib/device-location";
import type { ParcelLead } from "@/lib/parcel-coverage";
import { CountyFields, mailingOf, propertyOf, signalLabel, useCountyChoice } from "./agents/county-fields";
import { ResultsTable } from "./agents/csv-workbench";
import { btnCls, money } from "./agents/ui";

type Result = { rows: ParcelLead[]; found: number; more: boolean; place: string };

// `trialOffer` appears once the free search has been used.
export function FreeCountySearch({ trialOffer }: { trialOffer: ReactNode }) {
  const choice = useCountyChoice();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const used = !!result && result.rows.length > 0;

  async function search() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const location = await deviceLocation();
      const res = await fetch("/api/county-scraper/free-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: choice.state, county: choice.countyName, signal: choice.signal, location }),
      });
      const data = await res.json().catch(() => ({ error: "The search timed out. Please try again." }));
      if (!res.ok || data.error) throw new Error(data.error ?? "Something went wrong");
      setResult({ ...data, place: `${choice.countyName} County, ${choice.state}` });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 max-w-[960px]">
      {!used && (
        <>
          <CountyFields choice={choice} />
          <button onClick={search} disabled={busy || !choice.usable} className={btnCls}>
            {busy ? "SEARCHING…" : "RUN MY FREE SEARCH →"}
          </button>
          <p className="text-sm text-white/60">
            {busy
              ? "Allow location if your browser asks. The search itself can take up to a minute."
              : "Your browser will ask to share your location. We use it once to confirm your state and don't save it."}{" "}
            <Link href="/county-scraper/terms" className="text-accent underline">
              Certain conditions apply
            </Link>
            .
          </p>
        </>
      )}
      {error && <p className="text-red-400 text-sm">{error}</p>}
      {result && !used && (
        <p className="text-sm text-white/70">
          No matches {result.more ? "in the first part of" : "in"} {result.place}. This didn&apos;t use up your free search,
          so try another county or lead type.
        </p>
      )}
      {result && used && (
        <>
          <p className="text-sm text-white/70">
            Showing {result.rows.length} of {result.found.toLocaleString()}
            {result.more ? "+" : ""} matches in {result.place}.{" "}
            <a href="#plans" className="text-accent underline">
              Subscribe to see and export them all
            </a>
          </p>
          <ResultsTable
            headers={["Owner", "Property", "Mailing address", "Signals", "Value"]}
            rows={result.rows.map((r) => [r.owner, propertyOf(r), mailingOf(r), r.signals.map(signalLabel).join(", "), r.value ? money(r.value) : ""])}
          />
          {trialOffer}
        </>
      )}
    </div>
  );
}
