// Regenerates lib/parcel-counties.json by measuring, per county, how many
// parcels actually carry an owner name, mailing state and sale date.
// A county is listed only if most parcels have an owner name.
// Run: node scripts/measure-parcel-coverage.mjs
import fs from "node:fs";

const STATES = {
  CO: ["https://gis.colorado.gov/public/rest/services/Address_and_Parcel/Colorado_Public_Parcels/FeatureServer/0", "countyName", "owner", "ownAddStt", "saleDate LIKE '%/%'", "(saleDate LIKE '%/19__' OR saleDate LIKE '%/200_')"],
  NC: ["https://services.nconemap.gov/secure/rest/services/NC1Map_Parcels/FeatureServer/1", "cntyname", "ownname", "mstate", "saledate > DATE '1901-01-01'", "saledate > DATE '1901-01-01' AND saledate < DATE '2010-01-01'"],
  ID: ["https://services1.arcgis.com/CNPdEkvnGl65jCX8/arcgis/rest/services/Public_Idaho_Parcels_/FeatureServer/0", "County", "OWNER1", "MAIL_STATE", null],
};
const MIN_SHARE = 0.5;

async function counts(url, county, where) {
  const body = new URLSearchParams({
    f: "json",
    where,
    groupByFieldsForStatistics: county,
    outStatistics: JSON.stringify([{ statisticType: "count", onStatisticField: county, outStatisticFieldName: "n" }]),
  });
  const d = await (await fetch(`${url}/query`, { method: "POST", body })).json();
  if (d.error) throw new Error(`${url}: ${JSON.stringify(d.error)}`);
  return Object.fromEntries(d.features.map((f) => [f.attributes[county], f.attributes.n]));
}

const out = {};
for (const [state, [url, county, owner, mail, sale, oldSale]] of Object.entries(STATES)) {
  const total = await counts(url, county, "1=1");
  const owners = await counts(url, county, `${owner} LIKE '__%'`);
  const mails = await counts(url, county, `${mail} LIKE '__%'`);
  const sales = sale ? await counts(url, county, sale) : {};
  // Sale dates are only useful here if some are old enough to show a long hold.
  const oldSales = oldSale ? await counts(url, county, oldSale) : {};
  const ok = (m, c) => (m[c] ?? 0) / total[c] >= MIN_SHARE;
  out[state] = Object.keys(total)
    .filter((c) => c && c !== "null" && ok(owners, c))
    .sort()
    .map((c) => ({ name: c, parcels: total[c], mail: ok(mails, c), sale: ok(sales, c) && (oldSales[c] ?? 0) > 0 }));
  console.log(state, out[state].length, "of", Object.keys(total).length, "counties usable;", out[state].filter((c) => c.mail).length, "mail;", out[state].filter((c) => c.sale).length, "sale");
}
fs.writeFileSync(new URL("../lib/parcel-counties.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
