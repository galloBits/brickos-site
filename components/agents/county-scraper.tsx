"use client";

import { useRef, useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { NO_OWNER_DATA, type ParcelLead, type ParcelPage, type Signal } from "@/lib/parcel-coverage";
import { CountyFields, mailingOf, propertyOf, signalLabel, useCountyChoice } from "./county-fields";
import { ResultsTable } from "./csv-workbench";
import type { Lead } from "./lead-actions";
import { btnCls, formatDate, ghostBtnCls, money } from "./ui";

type Search = { state: string; county: string; signal: Signal };

export function CountyScraper() {
  const choice = useCountyChoice();
  const { state, countyName, signal, usable } = choice;
  const [ran, setRan] = useState<Search | null>(null);
  const [rows, setRows] = useState<ParcelLead[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function fetchPage(search: Search, from: number, existing: ParcelLead[]) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/agents/county-scraper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...search, cursor: from }),
      });
      const data = await res.json().catch(() => ({ error: "The search timed out. Please try again." }));
      if (!res.ok || data.error) throw new Error(data.error ?? "Something went wrong");
      const page = data as ParcelPage;
      setRows([...existing, ...page.rows]);
      setCursor(page.cursor);
      setProgress(page.progress);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function search() {
    const next = { state, county: countyName, signal };
    setRan(next);
    setRows([]);
    setCursor(null);
    setProgress(null);
    fetchPage(next, 0, []);
  }

  // Column names match what Absentee Mapper, Portfolio Stalker and LLC Unmasker auto-detect.
  function exportCsv() {
    if (!ran) return;
    downloadCsv(
      `${ran.county}-${ran.state}-${ran.signal}.csv`.toLowerCase().replace(/[^a-z0-9.]+/g, "-"),
      ["owner_name", "situs_address", "situs_city", "situs_state", "mail_address", "mail_city", "mail_state", "market_value", "last_sale", "land_use", "parcel_id", "signals"],
      rows.map((r) => [r.owner, r.address, r.city, ran.state, r.mailAddress, r.mailCity, r.mailState, r.value ?? "", r.lastSale, r.landUse, r.parcelId, r.signals.map(signalLabel).join("; ")]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-sm text-white/60 max-w-[640px] space-y-2">
        <p>Pick a county and a lead type. This searches the official public parcel records live and lists the owners that match.</p>
        <p className="text-white/40">
          Records are as current as each county publishes them, often yearly. Tax delinquency isn&apos;t in these records; use Tax Delinquent Hunter for that. Verify ownership before you make an offer.
        </p>
      </div>

      <CountyFields choice={choice} />

      <button onClick={search} disabled={busy || !usable} className={btnCls}>
        {busy ? "SEARCHING…" : "SEARCH COUNTY →"}
      </button>
      {error && <p className="text-red-400 text-sm">{error}</p>}

      {ran && !(busy && rows.length === 0) && (rows.length > 0 || !error) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-xs">
              <span className="text-accent">{rows.length.toLocaleString()}</span> matches in {ran.county} County, {ran.state}
              {cursor !== null ? (progress !== null ? ` · ${Math.max(1, Math.round(progress * 100))}% of county searched` : " so far · more available") : " · whole county searched"}
            </div>
            <div className="flex gap-3">
              {cursor !== null && (
                <button className={ghostBtnCls} disabled={busy} onClick={() => fetchPage(ran, cursor, rows)}>
                  {busy ? "LOADING…" : "LOAD MORE"}
                </button>
              )}
              <button className={ghostBtnCls} disabled={rows.length === 0} onClick={exportCsv}>
                EXPORT CSV
              </button>
            </div>
          </div>
          {rows.length > 0 && (
            <ResultsTable
              headers={["Owner", "Property", "Mailing address", "Signals", "Value", "Last sale / deed", "Land use"]}
              rows={rows.map((r) => [r.owner, propertyOf(r), mailingOf(r), r.signals.map(signalLabel).join(", "), r.value ? money(r.value) : "", r.lastSale ? formatDate(r.lastSale) : "", r.landUse])}
              leads={rows.map((r): Lead => ({
                name: r.owner,
                property: propertyOf(r),
                notes: `${r.signals.map(signalLabel).join(", ")}. ${ran.county} County, ${ran.state}, parcel ${r.parcelId}.${mailingOf(r) ? ` Mails to ${mailingOf(r)}.` : ""}`,
              }))}
            />
          )}
        </div>
      )}

      <p className="font-mono text-[11px] text-white/40">
        Not available yet: {NO_OWNER_DATA.join(", ")}. We haven&apos;t found official public layers there that include owner names.
      </p>
    </div>
  );
}
