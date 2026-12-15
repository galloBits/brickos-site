"use client";

import { useState } from "react";
import { COVERAGE, SIGNALS, signalAvailable, type ParcelLead, type Signal } from "@/lib/parcel-coverage";
import { Field, inputCls } from "./ui";

export const signalLabel = (id: Signal) => SIGNALS.find((x) => x.id === id)!.label;
export const propertyOf = (r: ParcelLead) => [r.address || `Parcel ${r.parcelId}`, r.city].filter(Boolean).join(", ");
export const mailingOf = (r: ParcelLead) => [r.mailAddress, r.mailCity, r.mailState].filter(Boolean).join(", ");

export function useCountyChoice() {
  const [state, setState] = useState("FL");
  const [countyName, setCountyName] = useState("Hillsborough");
  const [signal, setSignal] = useState<Signal>("out_of_state");
  const county = COVERAGE[state].counties.find((c) => c.name === countyName);
  const usable = !!county && signalAvailable(county, signal);
  return { state, setState, countyName, setCountyName, signal, setSignal, county, usable };
}

// State, county and lead type pickers, shared by the full tool and the free search.
export function CountyFields({ choice }: { choice: ReturnType<typeof useCountyChoice> }) {
  const { state, setState, countyName, setCountyName, signal, setSignal, county, usable } = choice;
  const counties = COVERAGE[state].counties;
  return (
    <>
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
    </>
  );
}
