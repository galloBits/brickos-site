import measured from "./parcel-counties.json";

// What County Scraper can search, safe to import from the browser. Only
// counties whose official public layer was measured to include owner names are
// listed. Regenerate the CO/NC/ID numbers with scripts/measure-parcel-coverage.mjs.

export type Signal = "out_of_state" | "estate" | "trust" | "company" | "long_hold";

export const SIGNALS: { id: Signal; label: string; help: string }[] = [
  { id: "out_of_state", label: "Out-of-state owner", help: "Tax bill mails to another state" },
  { id: "estate", label: "Estate or heirs", help: "Owner name says estate of, heirs, or deceased" },
  { id: "long_hold", label: "Long hold", help: "Last recorded sale or deed was before 2010" },
  { id: "company", label: "Company-owned", help: "Owner is an LLC, corporation, or partnership" },
  { id: "trust", label: "Trust-owned", help: "Owner name includes a trust" },
];

export function isSignal(v: unknown): v is Signal {
  return SIGNALS.some((s) => s.id === v);
}

export type County = { name: string; mail: boolean; sale: boolean };

// Florida Department of Revenue county numbers run alphabetically from 11.
const FLORIDA = [
  "Alachua", "Baker", "Bay", "Bradford", "Brevard", "Broward", "Calhoun", "Charlotte", "Citrus", "Clay", "Collier",
  "Columbia", "Miami-Dade", "DeSoto", "Dixie", "Duval", "Escambia", "Flagler", "Franklin", "Gadsden", "Gilchrist",
  "Glades", "Gulf", "Hamilton", "Hardee", "Hendry", "Hernando", "Highlands", "Hillsborough", "Holmes", "Indian River",
  "Jackson", "Jefferson", "Lafayette", "Lake", "Lee", "Leon", "Levy", "Liberty", "Madison", "Manatee", "Marion",
  "Martin", "Monroe", "Nassau", "Okaloosa", "Okeechobee", "Orange", "Osceola", "Palm Beach", "Pasco", "Pinellas",
  "Polk", "Putnam", "St. Johns", "St. Lucie", "Santa Rosa", "Sarasota", "Seminole", "Sumter", "Suwannee", "Taylor",
  "Union", "Volusia", "Wakulla", "Walton", "Washington",
];

export function floridaCode(county: string): number {
  return FLORIDA.indexOf(county) + 11;
}

export const COVERAGE: Record<string, { name: string; counties: County[] }> = {
  AZ: { name: "Arizona", counties: [{ name: "Maricopa", mail: true, sale: true }] },
  CO: { name: "Colorado", counties: measured.CO },
  // Florida's roll only carries sales from roughly the last two years, so a
  // missing sale date can't be read as a long hold.
  FL: { name: "Florida", counties: FLORIDA.map((name) => ({ name, mail: true, sale: false })) },
  GA: { name: "Georgia", counties: [{ name: "Gwinnett", mail: true, sale: false }] },
  ID: { name: "Idaho", counties: measured.ID },
  NC: { name: "North Carolina", counties: measured.NC },
  TX: {
    name: "Texas",
    counties: [
      { name: "Bexar", mail: true, sale: false },
      { name: "Dallas", mail: true, sale: false },
      { name: "Harris", mail: true, sale: true },
    ],
  },
};

export const COUNTY_COUNT = Object.values(COVERAGE).reduce((n, s) => n + s.counties.length, 0);

// Parcels are public in these states, but we found no official layer with owner names.
export const NO_OWNER_DATA = ["California", "Nevada", "Oregon", "Utah", "Virginia", "Washington"];

export function findCounty(state: unknown, county: unknown): County | undefined {
  if (typeof state !== "string" || !Object.hasOwn(COVERAGE, state)) return undefined;
  return COVERAGE[state].counties.find((c) => c.name === county);
}

export function signalAvailable(county: County, signal: Signal): boolean {
  if (signal === "out_of_state") return county.mail;
  if (signal === "long_hold") return county.sale;
  return true;
}

export type ParcelLead = {
  id: string;
  parcelId: string;
  owner: string;
  address: string;
  city: string;
  mailAddress: string;
  mailCity: string;
  mailState: string;
  value: number | null;
  lastSale: string; // YYYY-MM-DD, or ""
  landUse: string;
  signals: Signal[];
};

export type ParcelPage = {
  rows: ParcelLead[];
  cursor: number | null; // pass back to continue; null when the county is exhausted
  progress: number | null; // share of the county searched so far, when known
};
