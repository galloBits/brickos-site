// Regenerates lib/state-borders.json: borders of the states County Scraper
// covers, from the US Census Bureau, simplified to roughly 500 m.
// Run from the project root: node scripts/build-state-borders.mjs
import { writeFileSync } from "fs";

const STATES = ["AZ", "CO", "FL", "GA", "ID", "NC", "TX"];
const BASE = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer";

const { layers } = await (await fetch(`${BASE}?f=json`)).json();
const layer = layers.find((l) => l.name === "States");
if (!layer) throw new Error("States layer not found");

const params = new URLSearchParams({
  where: `STUSAB IN (${STATES.map((s) => `'${s}'`).join(",")})`,
  outFields: "STUSAB",
  returnGeometry: "true",
  outSR: "4326",
  maxAllowableOffset: "0.005",
  geometryPrecision: "4",
  f: "json",
});
const data = await (await fetch(`${BASE}/${layer.id}/query?${params}`)).json();
if (data.error) throw new Error(JSON.stringify(data.error));

const out = Object.fromEntries(data.features.map((f) => [f.attributes.STUSAB, f.geometry.rings]));
for (const s of STATES) if (!out[s]?.length) throw new Error(`no border for ${s}`);
writeFileSync("lib/state-borders.json", JSON.stringify(out));
for (const s of STATES) console.log(s, out[s].length, "rings", out[s].flat().length, "points");
