import { NextResponse } from "next/server";
import { FREE_ROWS, freeSearchAccess, freeSearchUsed, locationProblem, recordFreeSearch } from "@/lib/free-search";
import { findCounty, isSignal, signalAvailable } from "@/lib/parcel-coverage";
import { ParcelSourceError, searchParcels } from "@/lib/parcels";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!freeSearchAccess(request.headers).allowed) {
    return NextResponse.json(
      { error: "The free search is only for visitors outside the states we cover. Choose a plan to search." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const problem = locationProblem(body?.location);
  if (problem) return NextResponse.json({ error: problem }, { status: 403 });

  const county = findCounty(body?.state, body?.county);
  if (!county) return NextResponse.json({ error: "That county isn't supported yet." }, { status: 400 });
  if (!isSignal(body.signal) || !signalAvailable(county, body.signal)) {
    return NextResponse.json({ error: "That lead type isn't available for this county." }, { status: 400 });
  }

  const ip = clientIp(request);
  if (await freeSearchUsed(ip)) {
    return NextResponse.json({ error: "You've used your free search. Choose a plan to keep searching." }, { status: 429 });
  }
  // Failed and empty searches don't use up the free one, so cap attempts, and
  // cap everyone together to protect the county servers.
  const attempts = await checkRateLimit("county-free-try", ip, { limit: 5, windowSeconds: 3600 });
  const everyone = attempts.allowed
    ? await checkRateLimit("county-free-all", "*", { limit: 300, windowSeconds: 86_400 })
    : attempts;
  if (!everyone.allowed) {
    return NextResponse.json({ error: "Too many free searches right now. Please try again later." }, { status: 429 });
  }

  try {
    const page = await searchParcels(body.state, county, body.signal, 0);
    if (page.rows.length) await recordFreeSearch(ip);
    return NextResponse.json({
      rows: page.rows.slice(0, FREE_ROWS),
      found: page.rows.length,
      more: page.cursor !== null,
    });
  } catch (e) {
    if (!(e instanceof ParcelSourceError)) throw e;
    console.error("free search source error", body.state, county.name, body.signal, e.message);
    return NextResponse.json({ error: "The county's server didn't respond. Please try again in a minute." }, { status: 502 });
  }
}
