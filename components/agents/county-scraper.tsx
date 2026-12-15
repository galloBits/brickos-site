"use client";

import { useRef, useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { COVERAGE, NO_OWNER_DATA, SIGNALS, signalAvailable, type ParcelLead, type ParcelPage, type Signal } from "@/lib/parcel-coverage";
import { ResultsTable } from "./csv-workbench";
import type { Lead } from "./lead-actions";
import { btnCls, Field, formatDate, ghostBtnCls, inputCls, money } from "./ui";

const signalLabel = (id: Signal) => SIGNALS.find((x) => x.id === id)!.label;

type Search = { state: string; county: string; signal: Signal };

export function CountyScraper() {
  const [state, setState] = useState("FL");
  const [countyName, setCountyName] = useState("Hillsborough");
  const [signal, setSignal] = useState<Signal>("out_of_state");
  const [ran, setRan] = useState<Search | null>(null);
  const [rows, setRows] = useState<ParcelLead[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const counties = COVERAGE[state].counties;
  const county = counties.find((c) => c.name === countyName);
  const usable = !!county && signalAvailable(county, signal);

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

  const property = (r: ParcelLead) => [r.address || `Parcel ${r.parcelId}`, r.city].filter(Boolean).join(", ");
  const mailing = (r: ParcelLead) => [r.mailAddress, r.mailCity, r.mailState].filter(Boolean).join(", ");

  return (
    <div className="space-y-6">
      <div className="text-sm text-white/60 max-w-[640px] space-y-2">
        <p>Pick a county and a lead type. This searches the official public parcel records live and lists the owners that match.</p>
        <p className="text-white/40">
          Records are as current as each county publishes them, often yearly. Tax delinquency isn&apos;t in these records; use Tax Delinquent Hunter for that. Verify ownership before you make an offer.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Field label="STATE">
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setCountyName(COVERAGE[e.target.value].counties[0].name);
            }}
            className={inputCls}
          >
            {Object.entries(COVERAGE).map(([code, c]) => (
              <option key={code} value={code}>
                {c.name} ({c.counties.length} {c.counties.length === 1 ? "county" : "counties"})
              </option>
            ))}
          </select>
        </Field>
        <Field label="COUNTY (TYPE TO SEARCH)">
          <input list="county-options" value={countyName} onFocus={(e) => e.target.select()} onChange={(e) => setCountyName(e.target.value)} className={inputCls} />
          <datalist id="county-options">
            {counties.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
        </Field>
        <Field label="LEAD TYPE">
          <select value={signal} onChange={(e) => setSignal(e.target.value as Signal)} className={inputCls}>
            {SIGNALS.map((x) => (
              <option key={x.id} value={x.id} disabled={!!county && !signalAvailable(county, x.id)}>
                {x.label}
                {county && !signalAvailable(county, x.id) ? " (not published here)" : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="font-mono text-[11px] text-white/50">
        {!county
          ? `Choose a supported ${COVERAGE[state].name} county from the list.`
          : usable
            ? SIGNALS.find((x) => x.id === signal)!.help
            : `${county.name} County doesn't publish what "${signalLabel(signal)}" needs. Choose another lead type.`}
      </p>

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
              rows={rows.map((r) => [r.owner, property(r), mailing(r), r.signals.map(signalLabel).join(", "), r.value ? money(r.value) : "", r.lastSale ? formatDate(r.lastSale) : "", r.landUse])}
              leads={rows.map((r): Lead => ({
                name: r.owner,
                property: property(r),
                notes: `${r.signals.map(signalLabel).join(", ")}. ${ran.county} County, ${ran.state}, parcel ${r.parcelId}.${mailing(r) ? ` Mails to ${mailing(r)}.` : ""}`,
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
