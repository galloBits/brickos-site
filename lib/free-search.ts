import { createServiceRoleClient } from "@/lib/supabase/server";
import { COVERAGE } from "@/lib/parcel-coverage";
import { coveredStateAt } from "@/lib/state-borders";

// One free County Scraper search, then a free trial, for visitors located
// outside the states we cover. Visitors inside them need a paid plan.

export const FREE_ROWS = 25;
export const TRIAL_DAYS = 7;
const BUCKET = "county-free-used";
export const REPEAT_DAYS = 30;

export type FreeSearchAccess = { allowed: boolean; stateName: string | null };

// Location comes from the headers Vercel sets from the visitor's IP address;
// a browser can't override them. No location (e.g. local dev) means no free search.
export function freeSearchAccess(headers: Headers): FreeSearchAccess {
  const country = headers.get("x-vercel-ip-country");
  if (!country) return { allowed: false, stateName: null };
  if (country !== "US") return { allowed: true, stateName: null };
  const region = headers.get("x-vercel-ip-country-region");
  if (!region) return { allowed: false, stateName: null };
  const covered = Object.hasOwn(COVERAGE, region) ? COVERAGE[region].name : null;
  return { allowed: !covered, stateName: covered };
}

// A vaguer fix than this can't reliably place someone in a state.
const MAX_ACCURACY_METERS = 25_000;

// Returns why the device location doesn't qualify, or null if it does. The
// browser reports this, so it backs up the IP check and never replaces it.
export function locationProblem(loc: { lat?: unknown; lon?: unknown; accuracy?: unknown } | undefined): string | null {
  const { lat, lon, accuracy } = loc ?? {};
  if (
    typeof lat !== "number" || typeof lon !== "number" || typeof accuracy !== "number" ||
    !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || !(accuracy >= 0)
  ) {
    return "Share your location to continue, or choose a plan.";
  }
  if (accuracy > MAX_ACCURACY_METERS) {
    return "Your device's location isn't precise enough to confirm your state. Try on a phone with location turned on, or choose a plan.";
  }
  const state = coveredStateAt(lat, lon);
  return state ? `Your device is in ${COVERAGE[state].name}, so you need a paid plan to search. Choose one to continue.` : null;
}

// Unlike checkRateLimit this fails closed: if we can't tell, no free search.
export async function freeSearchUsed(ip: string): Promise<boolean> {
  const since = new Date(Date.now() - REPEAT_DAYS * 86_400_000).toISOString();
  const { count, error } = await createServiceRoleClient()
    .from("rate_limit_events")
    .select("id", { count: "exact", head: true })
    .eq("bucket", BUCKET)
    .eq("ip", ip)
    .gte("created_at", since);
  if (error) console.error("free search check failed", error);
  return !!error || (count ?? 0) > 0;
}

export async function recordFreeSearch(ip: string) {
  const { error } = await createServiceRoleClient().from("rate_limit_events").insert({ bucket: BUCKET, ip });
  if (error) console.error("free search record failed", error);
}
