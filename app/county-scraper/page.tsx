import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { FreeCountySearch } from "@/components/free-county-search";
import { TrialOffer } from "@/components/trial-offer";
import { PlanButton } from "@/components/plan-button";
import { AGENT_MONTHLY_PRICE_CENTS, AGENTS, FULL_OS_MONTHLY_PRICE_CENTS, getBundle } from "@/lib/catalog";
import { getEntitlement } from "@/lib/entitlement";
import { FREE_ROWS, freeSearchAccess, freeSearchUsed, TRIAL_DAYS } from "@/lib/free-search";
import { LIVE_AGENT_SLUGS, splitByLive } from "@/lib/live-agents";
import { COVERAGE, COUNTY_COUNT, NO_OWNER_DATA, SIGNALS } from "@/lib/parcel-coverage";
import { clientIp } from "@/lib/rate-limit";

const STATES = Object.values(COVERAGE);
const names = STATES.map((s) => s.name);
const STATE_LIST = `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
const RETURN_TO = "/county-scraper#plans";

export const metadata: Metadata = {
  title: "County Scraper: off-market owner lists from public records | BrickOS",
  description: `Search official public parcel records in ${COUNTY_COUNT} counties across ${STATES.length} states for out-of-state owners, estates, long holds, companies and trusts. Export to CSV.`,
};

const dollars = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`;

const AUDIENCE = [
  ["Wholesalers", "Build a fresh mailing list for a new county without buying one."],
  ["Fix-and-flip investors", "Find estate and long-hold properties, which are often due for work."],
  ["Buy-and-hold landlords", "Reach owners who live far from the property or have held it for years."],
  ["Listing agents", "Find long-time owners for your next round of letters."],
];

const FAQ = [
  [
    "Where do the records come from?",
    "Official public parcel records published by states and counties. Searches run live, but records are only as current as each county publishes them, often yearly.",
  ],
  [
    "Do I get phone numbers?",
    "No. You get owner names and, where the county publishes them, mailing addresses. Finding phone numbers takes a separate skip-tracing service.",
  ],
  [
    "Does a match mean the owner wants to sell?",
    "No. Lead types are starting points for your outreach, not proof that someone is motivated. Verify ownership before you make an offer.",
  ],
  [
    "Can I search every lead type in every county?",
    "Not always. Some counties don't publish mailing addresses or sale dates. The tool shows which lead types each county supports.",
  ],
  [
    "Who can use the free search and free trial?",
    `Visitors located outside ${STATE_LIST}. If you're in one of those states, you need a paid plan. After the free search you can start a ${TRIAL_DAYS}-day free trial, which becomes a paid subscription unless you cancel. We check both your internet connection and your device's location. We don't save your device's location.`,
  ],
  [
    "Can I cancel?",
    "Yes, at any time from your dashboard. You keep access until the end of the billing period you've paid for.",
  ],
];

const headingCls = "font-serif text-[28px] md:text-[40px] leading-tight mb-8";
const sectionCls = "mx-auto max-w-[1280px] px-6 md:px-10 py-16 border-b border-white/[0.06]";
const primaryCls =
  "inline-flex px-7 py-3.5 text-black font-bold font-mono text-xs tracking-widest bg-accent hover:brightness-110 transition";

export default async function CountyScraperLanding({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { signedIn, entitled } = await getEntitlement("county-scraper");
  const requestHeaders = await headers();
  const free = freeSearchAccess(requestHeaders);
  // ?trial=1 marks someone coming back from signup, perhaps on another connection.
  const searchUsed =
    free.allowed && !entitled && ((await searchParams).trial === "1" || (await freeSearchUsed(clientIp({ headers: requestHeaders }))));
  const trialOffer = <TrialOffer signedIn={signedIn} days={TRIAL_DAYS} price={dollars(AGENT_MONTHLY_PRICE_CENTS)} />;
  const bundle = getBundle("sourcing")!;
  const { live, comingSoon } = splitByLive(bundle.agents);
  const buttonProps = { signedIn, returnTo: RETURN_TO };

  const plans = [
    {
      name: "County Scraper",
      price: AGENT_MONTHLY_PRICE_CENTS,
      primary: true,
      points: [`All ${COUNTY_COUNT} counties in ${STATES.length} states`, `${SIGNALS.length} lead types`, "CSV export"],
      button: (
        <PlanButton {...buttonProps} primary plan={{ planType: "agent", agentSlugs: ["county-scraper"] }} label="SUBSCRIBE →" />
      ),
    },
    {
      name: bundle.title,
      price: bundle.monthlyPriceCents,
      primary: false,
      points: [
        "County Scraper included",
        `${live.length} of ${bundle.agents.length} sourcing agents live now`,
        ...(comingSoon.length ? [`${comingSoon.length} more included when they ship`] : []),
      ],
      button: <PlanButton {...buttonProps} plan={{ planType: "bundle", bundleId: bundle.id }} label="GET BUNDLE →" />,
    },
    {
      name: "Full BrickOS",
      price: FULL_OS_MONTHLY_PRICE_CENTS,
      primary: false,
      points: [
        "County Scraper included",
        `${LIVE_AGENT_SLUGS.size} of ${AGENTS.length} agents live now`,
        "New agents included as they ship",
      ],
      button: <PlanButton {...buttonProps} plan={{ planType: "full" }} label="GET FULL BRICKOS →" />,
    },
  ];

  return (
    <main>
      <section className={`${sectionCls} md:pt-24`}>
        <h1 className="font-serif text-[38px] md:text-[60px] leading-[1] tracking-tight max-w-[900px]">
          Pick a county. Get a list of owners to contact.
        </h1>
        <p className="mt-6 text-lg leading-snug text-white/70 max-w-[600px]">
          County Scraper searches official public parcel records in {COUNTY_COUNT} counties across {STATES.length} states,
          then exports the owners that match to a spreadsheet.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-5">
          {entitled ? (
            <Link href="/workflows/county-scraper" className={primaryCls}>
              OPEN COUNTY SCRAPER →
            </Link>
          ) : (
            <>
              <a href="#plans" className={primaryCls}>
                SEE PLANS →
              </a>
              {free.allowed && (
                <a
                  href="#free-search"
                  className="inline-flex px-7 py-3.5 border border-accent text-accent font-mono text-xs tracking-widest hover:bg-accent hover:text-black transition"
                >
                  {searchUsed ? `START ${TRIAL_DAYS}-DAY TRIAL` : "TRY A FREE SEARCH"}
                </a>
              )}
              <span className="text-sm text-white/60">{dollars(AGENT_MONTHLY_PRICE_CENTS)}/mo, cancel anytime</span>
            </>
          )}
        </div>
      </section>

      {!entitled && (
        <section id="free-search" className={`${sectionCls} scroll-mt-16`}>
          <h2 className={headingCls}>{searchUsed ? "Start your free trial" : free.allowed ? "Try one search free" : "Who gets a free search"}</h2>
          <div className="text-white/70 max-w-[680px] space-y-3 mb-8">
            <p>
              County Scraper is built for people working in {STATE_LIST}. If you&apos;re in one of those states, you need a
              subscription to search.
            </p>
            <p>
              If you&apos;re anywhere else, you get one free search of any county we cover, so you can see if it fits before
              you pay. You&apos;ll need to share your device&apos;s location to confirm where you are. The search shows up to {FREE_ROWS} owners, with no account or card needed. After that, you can start a {TRIAL_DAYS}-day free trial.
            </p>
          </div>
          {free.allowed ? (
            searchUsed ? trialOffer : <FreeCountySearch trialOffer={trialOffer} />
          ) : (
            <p className="max-w-[680px]">
              {free.stateName
                ? `You appear to be in ${free.stateName}, so the free search isn't available to you.`
                : "We couldn't tell where you are, so the free search isn't available to you right now."}{" "}
              <a href="#plans" className="text-accent underline">
                See plans
              </a>
            </p>
          )}
        </section>
      )}

      <section className={sectionCls}>
        <h2 className={headingCls}>What you can search for</h2>
        <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6">
          {SIGNALS.map((s) => (
            <div key={s.id}>
              <dt className="font-bold">{s.label}</dt>
              <dd className="text-white/60 text-sm mt-1">{s.help}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm text-white/60 max-w-[640px]">
          Results show the owner, property address, mailing address, value, last sale and land use, wherever the county
          publishes them.
        </p>
      </section>

      <section className={sectionCls}>
        <h2 className={headingCls}>Who it&apos;s for</h2>
        <dl className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
          {AUDIENCE.map(([who, why]) => (
            <div key={who}>
              <dt className="font-bold">{who}</dt>
              <dd className="text-white/60 text-sm mt-1">{why}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={sectionCls}>
        <h2 className={headingCls}>Counties covered</h2>
        <div className="max-w-[760px]">
          {STATES.map((s) => {
            const names = s.counties.map((c) => c.name).join(", ");
            const short = s.counties.length <= 3;
            return short ? (
              <p key={s.name} className="border-t border-white/10 py-3">
                <span className="font-bold">{s.name}</span> <span className="text-white/60 text-sm">{names}</span>
              </p>
            ) : (
              <details key={s.name} className="border-t border-white/10 py-3">
                <summary className="cursor-pointer">
                  <span className="font-bold">{s.name}</span>{" "}
                  <span className="text-white/60 text-sm">{s.counties.length} counties</span>
                </summary>
                <p className="mt-3 text-sm text-white/60 leading-relaxed">{names}</p>
              </details>
            );
          })}
        </div>
        <p className="mt-6 text-sm text-white/60 max-w-[640px]">
          Not available: {NO_OWNER_DATA.join(", ")}. We haven&apos;t found official public records there that include
          owner names.
        </p>
      </section>

      <section id="plans" className={`${sectionCls} scroll-mt-16`}>
        <h2 className={headingCls}>{entitled ? "You're subscribed" : "Monthly plans"}</h2>
        {entitled ? (
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/workflows/county-scraper" className={primaryCls}>
              OPEN COUNTY SCRAPER →
            </Link>
            <Link href="/dashboard" className="text-sm text-accent underline">
              Manage your subscription
            </Link>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-5">
              {plans.map((p) => (
                <div key={p.name} className={`flex flex-col p-6 border ${p.primary ? "border-accent" : "border-white/10"}`}>
                  <h3 className="font-bold">{p.name}</h3>
                  <div className="mt-3 font-serif text-4xl">
                    {dollars(p.price)}
                    <span className="text-base text-white/60">/mo</span>
                  </div>
                  <ul className="mt-5 mb-7 space-y-2 text-sm text-white/70">
                    {p.points.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <div className="mt-auto">{p.button}</div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm text-white/60">
              Billed monthly until you cancel. Cancel anytime from your dashboard.
              {!signedIn && (
                <>
                  {" "}
                  Already have an account?{" "}
                  <Link href={`/login?next=${encodeURIComponent(RETURN_TO)}`} className="text-accent underline">
                    Log in
                  </Link>
                </>
              )}
            </p>
          </>
        )}
      </section>

      <section className="mx-auto max-w-[1280px] px-6 md:px-10 py-16">
        <h2 className={headingCls}>Questions</h2>
        <dl className="max-w-[760px] space-y-6">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <dt className="font-bold">{q}</dt>
              <dd className="text-white/60 text-sm mt-1 leading-relaxed">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-sm text-white/60">
          County Scraper{" "}
          <Link href="/county-scraper/terms" className="text-accent underline">
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link href="/county-scraper/privacy" className="text-accent underline">
            Privacy Policy
          </Link>
        </p>
      </section>
    </main>
  );
}
