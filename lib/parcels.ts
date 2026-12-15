import "server-only";
import { floridaCode, type County, type ParcelLead, type ParcelPage, type Signal } from "./parcel-coverage";

// Live queries against official state/county ArcGIS parcel layers. The county
// and signal are whitelisted by the caller; nothing typed by a user reaches SQL.

const PAGE = 500;
const TIMEOUT_MS = 25_000;
const LONG_HOLD_BEFORE = 2010;
const DAY = 86_400;

type Attrs = Record<string, string | number | null>;

type Source = {
  url: string;
  oid: string;
  county?: (name: string) => string; // omitted for single-county layers
  owner: string;
  mailState: string;
  fields: string[];
  longHold?: string;
  exclude?: string; // SQL for accounts that aren't real estate
  upper?: boolean; // layer mixes upper and lower case owner names
  windowed?: boolean; // too large to scan in one query; walk it by id range
  read: (a: Attrs) => Omit<ParcelLead, "id" | "signals"> | null;
};

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim());
const join = (...v: unknown[]) => v.map(s).filter(Boolean).join(" ");
const num = (v: unknown) => {
  const n = Number(s(v).replace(/[$,]/g, ""));
  return s(v) && Number.isFinite(n) && n > 0 ? n : null;
};
function date(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  const d = new Date(typeof v === "number" ? v : s(v));
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1901 ? "" : d.toISOString().slice(0, 10);
}
const beforeCutoff = (field: string) => `${field} > DATE '1901-01-01' AND ${field} < DATE '${LONG_HOLD_BEFORE}-01-01'`;

const FL_USE: Record<string, string> = {
  "000": "Vacant residential", "001": "Single family", "002": "Mobile home", "003": "Multifamily 10+", "004": "Condo",
  "005": "Co-op", "008": "Multifamily under 10", "010": "Vacant commercial", "040": "Vacant industrial",
};

const SOURCES: Record<string, Source> = {
  "AZ/Maricopa": {
    url: "https://gis.mcassessor.maricopa.gov/arcgis/rest/services/Parcels/MapServer/0",
    oid: "OBJECTID",
    owner: "OWNER_NAME",
    mailState: "MAIL_STATE",
    fields: ["APN_DASH", "PHYSICAL_STREET_NUM", "PHYSICAL_STREET_DIR", "PHYSICAL_STREET_NAME", "PHYSICAL_STREET_TYPE", "PHYSICAL_CITY", "MAIL_ADDR1", "MAIL_ADDR2", "MAIL_CITY", "FCV_CUR", "DEED_DATE"],
    longHold: beforeCutoff("DEED_DATE"),
    read: (a) => ({
      parcelId: s(a.APN_DASH),
      owner: s(a.OWNER_NAME),
      address: join(a.PHYSICAL_STREET_NUM, a.PHYSICAL_STREET_DIR, a.PHYSICAL_STREET_NAME, a.PHYSICAL_STREET_TYPE),
      city: s(a.PHYSICAL_CITY),
      mailAddress: join(a.MAIL_ADDR1, a.MAIL_ADDR2),
      mailCity: s(a.MAIL_CITY),
      mailState: s(a.MAIL_STATE),
      value: num(a.FCV_CUR),
      lastSale: date(a.DEED_DATE),
      landUse: "",
    }),
  },
  CO: {
    url: "https://gis.colorado.gov/public/rest/services/Address_and_Parcel/Colorado_Public_Parcels/FeatureServer/0",
    oid: "OBJECTID",
    county: (c) => `countyName = '${c}'`,
    owner: "owner",
    mailState: "ownAddStt",
    upper: true,
    fields: ["parcel_id", "situsAdd", "sitAddCty", "ownerAdd", "ownAddCty", "apprValTot", "saleDate", "landUseDsc"],
    longHold: "(saleDate LIKE '%/19__' OR saleDate LIKE '%/200_')", // text, M/D/YYYY
    read: (a) => ({
      parcelId: s(a.parcel_id),
      owner: s(a.owner),
      address: s(a.situsAdd),
      city: s(a.sitAddCty),
      mailAddress: s(a.ownerAdd),
      mailCity: s(a.ownAddCty),
      mailState: s(a.ownAddStt),
      value: num(a.apprValTot),
      lastSale: date(a.saleDate),
      landUse: s(a.landUseDsc),
    }),
  },
  FL: {
    url: "https://services9.arcgis.com/Gh9awoU677aKree0/arcgis/rest/services/Florida_Statewide_Cadastral/FeatureServer/0",
    oid: "OBJECTID",
    county: (c) => `CO_NO = ${floridaCode(c)}`,
    owner: "OWN_NAME",
    mailState: "OWN_STATE",
    windowed: true,
    fields: ["PARCEL_ID", "PHY_ADDR1", "PHY_CITY", "OWN_ADDR1", "OWN_ADDR2", "OWN_CITY", "JV", "SALE_YR1", "SALE_MO1", "DOR_UC"],
    read: (a) => ({
      parcelId: s(a.PARCEL_ID),
      owner: s(a.OWN_NAME),
      address: s(a.PHY_ADDR1),
      city: s(a.PHY_CITY),
      mailAddress: join(a.OWN_ADDR1, a.OWN_ADDR2),
      mailCity: s(a.OWN_CITY),
      mailState: s(a.OWN_STATE),
      value: num(a.JV),
      lastSale: num(a.SALE_YR1) ? `${a.SALE_YR1}-${(s(a.SALE_MO1) || "1").padStart(2, "0")}-01` : "",
      landUse: FL_USE[s(a.DOR_UC).padStart(3, "0")] ?? (s(a.DOR_UC) ? `Use code ${s(a.DOR_UC)}` : ""),
    }),
  },
  "GA/Gwinnett": {
    url: "https://services3.arcgis.com/RfpmnkSAQleRbndX/arcgis/rest/services/FYT_Owner_Data/FeatureServer/1",
    oid: "OBJECTID",
    owner: "OWNER1",
    mailState: "MAILSTAT",
    fields: ["PIN", "LOCADDR", "LOCCITY", "MAILADDR", "MAILCITY", "TOTVAL1", "PCDESC"],
    read: (a) => ({
      parcelId: s(a.PIN),
      owner: s(a.OWNER1),
      address: s(a.LOCADDR),
      city: s(a.LOCCITY),
      mailAddress: s(a.MAILADDR),
      mailCity: s(a.MAILCITY),
      mailState: s(a.MAILSTAT),
      value: num(a.TOTVAL1),
      lastSale: "",
      landUse: s(a.PCDESC),
    }),
  },
  ID: {
    url: "https://services1.arcgis.com/CNPdEkvnGl65jCX8/arcgis/rest/services/Public_Idaho_Parcels_/FeatureServer/0",
    oid: "OBJECTID",
    county: (c) => `County = '${c}'`,
    owner: "OWNER1",
    mailState: "MAIL_STATE",
    upper: true,
    fields: ["PARCEL_ID", "SITE_ADD", "SITE_CITY", "MAIL_ADD1", "MAIL_ADD2", "MAIL_CITY", "VAL_TOTAL", "ASR_CATS"],
    read: (a) => ({
      parcelId: s(a.PARCEL_ID),
      owner: s(a.OWNER1),
      address: s(a.SITE_ADD),
      city: s(a.SITE_CITY),
      mailAddress: join(a.MAIL_ADD1, a.MAIL_ADD2),
      mailCity: s(a.MAIL_CITY),
      mailState: s(a.MAIL_STATE),
      value: num(a.VAL_TOTAL),
      lastSale: "",
      landUse: s(a.ASR_CATS),
    }),
  },
  NC: {
    url: "https://services.nconemap.gov/secure/rest/services/NC1Map_Parcels/FeatureServer/1",
    oid: "objectid",
    county: (c) => `cntyname = '${c}'`,
    owner: "ownname",
    mailState: "mstate",
    upper: true,
    fields: ["parno", "siteadd", "scity", "mailadd", "mcity", "parval", "saledate", "parusedesc"],
    longHold: beforeCutoff("saledate"),
    read: (a) => ({
      parcelId: s(a.parno),
      owner: s(a.ownname),
      address: s(a.siteadd),
      city: s(a.scity),
      mailAddress: s(a.mailadd),
      mailCity: s(a.mcity),
      mailState: s(a.mstate),
      value: num(a.parval),
      lastSale: date(a.saledate),
      landUse: s(a.parusedesc),
    }),
  },
  "TX/Bexar": {
    url: "https://maps.bexar.org/arcgis/rest/services/Parcels/MapServer/0",
    oid: "OBJECTID",
    owner: "Owner",
    mailState: "AddrSt",
    fields: ["PropID", "Situs", "AddrLn1", "AddrLn2", "AddrCity", "TotVal"],
    read: (a) => ({
      parcelId: s(a.PropID),
      owner: s(a.Owner),
      address: s(a.Situs),
      city: "",
      mailAddress: join(a.AddrLn1, a.AddrLn2),
      mailCity: s(a.AddrCity),
      mailState: s(a.AddrSt),
      value: num(a.TotVal),
      lastSale: "",
      landUse: "",
    }),
  },
  "TX/Dallas": {
    url: "https://maps.dcad.org/prdwa/rest/services/Property/ParcelQuery/MapServer/4",
    oid: "OBJECTID",
    owner: "OWNERNME1",
    mailState: "PSTLSTATE",
    exclude: "CLASSDSCRP NOT LIKE '%BPP%' AND CLASSDSCRP NOT LIKE '%CRAFT%' AND CLASSDSCRP NOT LIKE '%COMPANIES%' AND CLASSDSCRP NOT LIKE '%ROLLING%'",
    fields: ["PARCELID", "SITEADDRESS", "PSTLADDRESS", "PSTLCITY", "CNTASSDVAL", "CLASSDSCRP"],
    read: (a) => ({
      parcelId: s(a.PARCELID),
      owner: s(a.OWNERNME1),
      address: s(a.SITEADDRESS),
      city: "",
      mailAddress: s(a.PSTLADDRESS),
      mailCity: s(a.PSTLCITY),
      mailState: s(a.PSTLSTATE),
      value: num(a.CNTASSDVAL),
      lastSale: "",
      landUse: s(a.CLASSDSCRP),
    }),
  },
  "TX/Harris": {
    url: "https://www.gis.hctx.net/arcgis/rest/services/HCAD/Parcels/MapServer/0",
    oid: "OBJECTID",
    owner: "owner_name_1",
    mailState: "mail_state",
    fields: ["HCAD_NUM", "site_str_num", "site_str_name", "site_str_sfx", "site_city", "mail_addr_1", "mail_addr_2", "mail_city", "total_market_val", "new_owner_date", "confidential_flag"],
    longHold: beforeCutoff("new_owner_date"),
    read: (a) =>
      // Ten Y/N positions; any Y marks an owner entitled to confidentiality.
      !s(a.confidential_flag).includes("Y")
        ? {
            parcelId: s(a.HCAD_NUM),
            owner: s(a.owner_name_1),
            address: join(a.site_str_num, a.site_str_name, a.site_str_sfx),
            city: s(a.site_city),
            mailAddress: join(a.mail_addr_1, a.mail_addr_2),
            mailCity: s(a.mail_city),
            mailState: s(a.mail_state),
            value: num(a.total_market_val),
            lastSale: date(a.new_owner_date),
            landUse: "",
          }
        : null,
  },
};

const ESTATE = /\b(ESTATE OF|EST OF|HEIRS?|DECEASED)\b|\bESTATE$/;
const NOT_ESTATE = /REAL ESTATE|LIFE ESTATE/;
const TRUST = /\b(TRUST|TRUSTEES?)\b/;
const COMPANY = /\b(LLC|L L C|INC|CORP|CORPORATION|LP|LLP|LTD)\b/;

// Some Florida counties spell states out ("Florida", "New York").
const STATE_CODES: Record<string, string> = Object.fromEntries(
  "ALABAMA:AL,ALASKA:AK,ARIZONA:AZ,ARKANSAS:AR,CALIFORNIA:CA,COLORADO:CO,CONNECTICUT:CT,DELAWARE:DE,DISTRICT OF COLUMBIA:DC,FLORIDA:FL,GEORGIA:GA,HAWAII:HI,IDAHO:ID,ILLINOIS:IL,INDIANA:IN,IOWA:IA,KANSAS:KS,KENTUCKY:KY,LOUISIANA:LA,MAINE:ME,MARYLAND:MD,MASSACHUSETTS:MA,MICHIGAN:MI,MINNESOTA:MN,MISSISSIPPI:MS,MISSOURI:MO,MONTANA:MT,NEBRASKA:NE,NEVADA:NV,NEW HAMPSHIRE:NH,NEW JERSEY:NJ,NEW MEXICO:NM,NEW YORK:NY,NORTH CAROLINA:NC,NORTH DAKOTA:ND,OHIO:OH,OKLAHOMA:OK,OREGON:OR,PENNSYLVANIA:PA,RHODE ISLAND:RI,SOUTH CAROLINA:SC,SOUTH DAKOTA:SD,TENNESSEE:TN,TEXAS:TX,UTAH:UT,VERMONT:VT,VIRGINIA:VA,WASHINGTON:WA,WEST VIRGINIA:WV,WISCONSIN:WI,WYOMING:WY"
    .split(",")
    .map((pair) => pair.split(":")),
);
const stateCode = (v: string) => STATE_CODES[v.toUpperCase()] ?? v.toUpperCase();

function signalsFor(p: Omit<ParcelLead, "id" | "signals">, state: string): Signal[] {
  const owner = p.owner.toUpperCase().replace(/[.,]/g, "");
  const mail = p.mailState;
  const out: Signal[] = [];
  if (/^[A-Z]{2}$/.test(mail) && mail !== state) out.push("out_of_state");
  if (ESTATE.test(owner) && !NOT_ESTATE.test(owner)) out.push("estate");
  if (p.lastSale && Number(p.lastSale.slice(0, 4)) < LONG_HOLD_BEFORE && state !== "FL") out.push("long_hold");
  if (COMPANY.test(owner)) out.push("company");
  if (TRUST.test(owner)) out.push("trust");
  return out;
}

// Coarse server-side filter; signalsFor() then makes the precise call.
function signalSql(src: Source, state: string, signal: Signal): string {
  const owner = src.upper ? `UPPER(${src.owner})` : src.owner;
  const like = (...terms: string[]) => `(${terms.map((t) => `${owner} LIKE '${t}'`).join(" OR ")})`;
  switch (signal) {
    case "out_of_state":
      return [
        `${src.mailState} LIKE '__%'`,
        `${src.mailState} <> '${state}'`,
        ...(state === "FL" ? [`${src.mailState} <> 'FLORIDA'`, `${src.mailState} <> 'Florida'`] : []),
      ].join(" AND ");
    case "estate":
      return like("%ESTATE OF%", "%EST OF%", "%HEIR%", "%DECEASED%", "% ESTATE");
    case "trust":
      return like("%TRUST%");
    case "company":
      return like("%LLC%", "%L.L.C%", "% INC%", "% CORP%", "% LP%", "% LTD%", "% LLP%");
    case "long_hold":
      if (!src.longHold) throw new Error("long_hold not supported for this source");
      return src.longHold;
  }
}

export class ParcelSourceError extends Error {}

// Public servers drop the odd request, so try twice before giving up.
async function query(url: string, params: Record<string, string>, revalidate: number) {
  try {
    return await queryOnce(url, params, revalidate);
  } catch {
    return queryOnce(url, params, revalidate);
  }
}

async function queryOnce(url: string, params: Record<string, string>, revalidate: number) {
  const qs = new URLSearchParams({ f: "json", returnGeometry: "false", ...params });
  let data: { error?: unknown; features?: { attributes: Attrs }[]; exceededTransferLimit?: boolean };
  try {
    const res = await fetch(`${url}/query?${qs}`, { signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate } });
    data = await res.json();
  } catch (e) {
    throw new ParcelSourceError(e instanceof Error ? e.message : "request failed");
  }
  // ArcGIS reports failures as HTTP 200 with an error body.
  if (data.error || !data.features) throw new ParcelSourceError(JSON.stringify(data.error ?? "no features"));
  return { features: data.features, more: data.exceededTransferLimit === true };
}

export async function searchParcels(state: string, county: County, signal: Signal, after: number): Promise<ParcelPage> {
  const src = SOURCES[`${state}/${county.name}`] ?? SOURCES[state];
  if (!src) throw new Error(`No parcel source for ${state}/${county.name}`);
  const base = [src.county?.(county.name), src.exclude, signalSql(src, state, signal)].filter(Boolean).join(" AND ");
  const outFields = [src.oid, src.owner, src.mailState, ...src.fields].join(",");
  const oidOf = (a: Attrs) => Number(a[src.oid]);

  const toRows = (features: { attributes: Attrs }[]): ParcelLead[] =>
    features.flatMap(({ attributes }) => {
      const p = src.read(attributes);
      if (!p || !p.owner) return [];
      p.mailState = stateCode(p.mailState);
      const signals = signalsFor(p, state);
      return signals.includes(signal) ? [{ ...p, id: String(oidOf(attributes)), signals }] : [];
    });

  if (!src.windowed) {
    const { features, more } = await query(
      src.url,
      { where: `${base} AND ${src.oid} > ${after}`, outFields, orderByFields: src.oid, resultRecordCount: String(PAGE) },
      DAY,
    );
    const last = features.length ? oidOf(features[features.length - 1].attributes) : null;
    return { rows: toRows(features), cursor: last !== null && (more || features.length >= PAGE) ? last : null, progress: null };
  }

  // Windowed: find the county's id range, then read a few id windows at once.
  const range = await query(
    src.url,
    {
      where: src.county!(county.name),
      outStatistics: JSON.stringify([
        { statisticType: "min", onStatisticField: src.oid, outStatisticFieldName: "lo" },
        { statisticType: "max", onStatisticField: src.oid, outStatisticFieldName: "hi" },
      ]),
    },
    DAY,
  );
  const stats = Object.fromEntries(Object.entries(range.features[0]?.attributes ?? {}).map(([k, v]) => [k.toLowerCase(), Number(v)]));
  const { lo, hi } = stats;
  if (!lo || !hi) return { rows: [], cursor: null, progress: 1 };

  const WINDOW = 10_000;
  const PARALLEL = 3;
  const start = Math.max(after, lo - 1);
  const windows = Array.from({ length: PARALLEL }, (_, i) => start + i * WINDOW).filter((w) => w < hi);
  const pages = await Promise.allSettled(
    windows.map((w) =>
      query(
        src.url,
        { where: `${src.oid} > ${w} AND ${src.oid} <= ${w + WINDOW} AND ${base}`, outFields, orderByFields: src.oid, resultRecordCount: "2000" },
        DAY,
      ),
    ),
  );
  // Stop at the first window that failed or was cut off, so "load more"
  // resumes exactly there and no part of the county is silently skipped.
  const rows: ParcelLead[] = [];
  let reached = start;
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (page.status === "rejected") {
      if (i === 0) throw page.reason;
      break;
    }
    const { features, more } = page.value;
    rows.push(...toRows(features));
    reached = windows[i] + WINDOW;
    if (more && features.length) {
      reached = oidOf(features[features.length - 1].attributes);
      break;
    }
  }
  const done = reached >= hi;
  return { rows, cursor: done ? null : reached, progress: done ? 1 : (reached - lo) / (hi - lo) };
}
