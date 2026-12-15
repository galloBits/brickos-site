import { NextResponse } from "next/server";
import { getEntitlement } from "@/lib/entitlement";
import { findCounty, isSignal, signalAvailable } from "@/lib/parcel-coverage";
import { ParcelSourceError, searchParcels } from "@/lib/parcels";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 120;

export async function POST(request: Request) {
  const { entitled, userId } = await getEntitlement("county-scraper");
  if (!entitled || !userId) {
    return NextResponse.json({ error: "Not entitled to this agent" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const county = findCounty(body?.state, body?.county);
  if (!county) return NextResponse.json({ error: "That county isn't supported yet." }, { status: 400 });
  if (!isSignal(body.signal) || !signalAvailable(county, body.signal)) {
    return NextResponse.json({ error: "That lead type isn't available for this county." }, { status: 400 });
  }
  const after = body.cursor ?? 0;
  if (!Number.isSafeInteger(after) || after < 0) {
    return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
  }

  // Keyed by user, not IP: these are free public servers, so keep each
  // subscriber's load on them reasonable.
  const { allowed } = await checkRateLimit("county-scraper", userId, { limit: 60, windowSeconds: 600 });
  if (!allowed) {
    return NextResponse.json({ error: "You've searched a lot in the last 10 minutes. Please wait a few minutes." }, { status: 429 });
  }

  try {
    return NextResponse.json(await searchParcels(body.state, county, body.signal, after));
  } catch (e) {
    if (!(e instanceof ParcelSourceError)) throw e;
    console.error("county-scraper source error", body.state, county.name, body.signal, e.message);
    return NextResponse.json({ error: "The county's server didn't respond. Please try again in a minute." }, { status: 502 });
  }
}
