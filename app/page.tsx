import Link from "next/link";
import { BUNDLES, TOTAL_AGENT_COUNT, AGENT_MONTHLY_PRICE_CENTS, FULL_OS_MONTHLY_PRICE_CENTS } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { isAgentLive, LIVE_AGENT_SLUGS } from "@/lib/live-agents";
import { COUNTY_COUNT, COVERAGE } from "@/lib/parcel-coverage";

function dollars(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US")}`;
}

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main>
      <section className="mx-auto max-w-[1280px] px-6 md:px-10 pt-16 md:pt-28 pb-20 border-b border-white/[0.06]">
        <div className="inline-flex items-center gap-2 border border-accent/30 bg-accent/10 px-3 py-1 font-mono text-[10px] tracking-widest text-accent">
          <span className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse" /> {LIVE_AGENT_SLUGS.size} OF{" "}
          {TOTAL_AGENT_COUNT} AGENTS LIVE
        </div>
        <h1 className="font-serif text-[38px] md:text-[64px] leading-[0.95] tracking-tight mt-6">
          We built BrickOS because real estate operators were drowning in busywork.
        </h1>
        <p className="mt-6 text-lg md:text-xl leading-snug text-white/70 max-w-[560px]">
          AI assistants and working tools for the busywork at every stage of a deal, from off-market sourcing to
          exit. {LIVE_AGENT_SLUGS.size} are live today and the rest are in development.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={user ? "/dashboard" : "/signup"}
            className="px-7 py-3.5 text-black font-bold font-mono text-xs tracking-widest bg-accent hover:brightness-110 transition"
          >
            {user ? "GO TO DASHBOARD →" : "GET STARTED →"}
          </Link>
          <Link
            href="#agents"
            className="px-7 py-3.5 border border-white/15 font-mono text-xs tracking-widest hover:border-white/30 transition"
          >
            VIEW {TOTAL_AGENT_COUNT} AGENTS
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-6 md:px-10 py-14 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-8">
        <div className="max-w-[620px]">
          <h2 className="font-serif text-[28px] md:text-[36px] leading-tight">
            County Scraper: owner lists from public records
          </h2>
          <p className="mt-3 text-white/70">
            Pick one of {COUNTY_COUNT} counties in {Object.keys(COVERAGE).length} states and list out-of-state owners,
            estates, long holds and more. {dollars(AGENT_MONTHLY_PRICE_CENTS)}/mo on its own.
          </p>
        </div>
        <Link
          href="/county-scraper"
          className="px-7 py-3.5 border border-accent text-accent font-mono text-xs tracking-widest hover:bg-accent hover:text-black transition"
        >
          SEE COUNTY SCRAPER →
        </Link>
      </section>

      <section id="agents" className="mx-auto max-w-[1280px] px-6 md:px-10 py-20 border-b border-white/[0.06]">
        <h2 className="font-serif text-[32px] md:text-[44px] leading-[0.9] mb-10">The {TOTAL_AGENT_COUNT} Agents</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {BUNDLES.map((bundle) => (
            <div key={bundle.id} className="border border-white/[0.08] bg-[#121212] hover:border-accent/40 transition p-5 flex flex-col">
              <div className="font-mono text-[10px] tracking-widest opacity-50 mb-3">
                {String(bundle.agents.length).padStart(2, "0")} AGENTS
              </div>
              <h3 className="font-bold text-sm leading-tight">{bundle.title}</h3>
              <p className="font-mono text-[11px] mt-2 text-accent/80">{bundle.description}</p>
              <div className="mt-5 space-y-1.5">
                {bundle.agents.slice(0, 5).map((slug) => (
                  <Link
                    key={slug}
                    href={`/workflows/${slug}`}
                    className="flex items-center justify-between font-mono text-[11px] text-white/55 hover:text-accent transition"
                  >
                    <span>› {slug.replace(/-/g, " ")}</span>
                    {isAgentLive(slug) && <span className="text-[9px] text-accent/80">LIVE</span>}
                  </Link>
                ))}
                {bundle.agents.length > 5 && (
                  <div className="font-mono text-[11px] text-white/40">+ {bundle.agents.length - 5} more</div>
                )}
              </div>
              <Link
                href={`/pricing#${bundle.id}`}
                className="mt-auto pt-3 border-t border-white/[0.06] font-mono text-[10px] opacity-60 hover:text-accent transition"
              >
                BUNDLE • {dollars(bundle.monthlyPriceCents)}/mo →
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-6 md:px-10 py-20">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="border border-white/10 p-8 bg-white/[0.02]">
            <h3 className="font-serif text-3xl">Pick only the agents you need.</h3>
            <div className="mt-6 text-5xl font-serif text-accent">{dollars(AGENT_MONTHLY_PRICE_CENTS)}</div>
            <div className="font-mono text-xs opacity-60 mt-1">/ agent / mo • cancel anytime</div>
            <Link
              href="/pricing"
              className="mt-6 inline-flex px-6 py-3 font-mono text-xs tracking-widest border border-white/15 hover:border-accent hover:text-accent transition"
            >
              CHOOSE AGENTS →
            </Link>
          </div>
          <div className="border p-8 border-accent bg-gradient-to-b from-accent/10 to-transparent">
            <h3 className="font-serif text-3xl">The Full BrickOS</h3>
            <div className="mt-6 text-5xl font-serif text-accent">{dollars(FULL_OS_MONTHLY_PRICE_CENTS)}</div>
            <div className="font-mono text-xs opacity-60 mt-1">/ mo • all {TOTAL_AGENT_COUNT} agents, including new ones as they launch</div>
            <Link
              href="/pricing"
              className="mt-6 inline-flex px-6 py-3 font-mono text-xs tracking-widest text-black font-bold bg-accent hover:brightness-110 transition"
            >
              GET FULL BRICKOS →
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
