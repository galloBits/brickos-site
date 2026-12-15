import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { AGENTS, getAgent, getBundleForAgent } from "@/lib/catalog";
import { getEntitlement } from "@/lib/entitlement";
import { isAgentLive } from "@/lib/live-agents";
import { CompCruncher } from "@/components/agents/comp-cruncher";
import { RentEstimator } from "@/components/agents/rent-estimator";
import { RehabCalculator } from "@/components/agents/rehab-calculator";
import { MaoEngine } from "@/components/agents/mao-engine";
import { LoiDrafter } from "@/components/agents/loi-drafter";
import { OfferStackBuilder } from "@/components/agents/offer-stack-builder";
import { RiskFlagAi } from "@/components/agents/risk-flag-ai";
import { VacancyPricer } from "@/components/agents/vacancy-pricer";
import { LeaseGenerator } from "@/components/agents/lease-generator";
import { RentRollReconciler } from "@/components/agents/rent-roll-reconciler";
import { UtilityAuditor } from "@/components/agents/utility-auditor";
import { MarketSurveyor } from "@/components/agents/market-surveyor";
import { LeaseRenewalClock } from "@/components/agents/lease-renewal-clock";
import { WorkOrderRouter } from "@/components/agents/work-order-router";
import { VendorDispatcher } from "@/components/agents/vendor-dispatcher";
import { InspectionLogger } from "@/components/agents/inspection-logger";
import { TurnoverCoordinator } from "@/components/agents/turnover-coordinator";
import { DistributionCalc } from "@/components/agents/distribution-calc";
import { WaterfallModeler } from "@/components/agents/waterfall-modeler";
import { CapitalCallBot } from "@/components/agents/capital-call-bot";
import { ValuationEngine } from "@/components/agents/valuation-engine";
import { Exchange1031 } from "@/components/agents/exchange-1031";
import { FollowUpClock } from "@/components/agents/follow-up-clock";
import { FundraisingTracker } from "@/components/agents/fundraising-tracker";
import {
  AbsenteeMapper,
  LlcUnmasker,
  PortfolioStalker,
  PreForeclosureRadar,
  TaxDelinquentHunter,
} from "@/components/agents/sourcing-agents";
import { CountyScraper } from "@/components/agents/county-scraper";
import { ClaudeAgent } from "@/components/agents/claude-agent";
import { ChecklistAgent } from "@/components/agents/checklist-agent";
import { clientPropsFor } from "@/lib/claude-agents";
import { sanitizeFieldValues } from "@/lib/handoff";
import { CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";

const AGENT_TOOLS: Record<string, React.ComponentType> = {
  "distribution-calc": DistributionCalc,
  "waterfall-modeler": WaterfallModeler,
  "capital-call-bot": CapitalCallBot,
  "valuation-engine": ValuationEngine,
  "1031-coordinator": Exchange1031,
  "follow-up-clock": FollowUpClock,
  "fundraising-tracker": FundraisingTracker,
  "county-scraper": CountyScraper,
  "absentee-mapper": AbsenteeMapper,
  "tax-delinquent-hunter": TaxDelinquentHunter,
  "portfolio-stalker": PortfolioStalker,
  "pre-foreclosure-radar": PreForeclosureRadar,
  "llc-unmasker": LlcUnmasker,
  "comp-cruncher": CompCruncher,
  "rent-estimator": RentEstimator,
  "rehab-calculator": RehabCalculator,
  "mao-engine": MaoEngine,
  "loi-drafter": LoiDrafter,
  "offer-stack-builder": OfferStackBuilder,
  "risk-flag-ai": RiskFlagAi,
  "vacancy-pricer": VacancyPricer,
  "lease-generator": LeaseGenerator,
  "rent-roll-reconciler": RentRollReconciler,
  "utility-auditor": UtilityAuditor,
  "market-surveyor": MarketSurveyor,
  "lease-renewal-clock": LeaseRenewalClock,
  "work-order-router": WorkOrderRouter,
  "vendor-dispatcher": VendorDispatcher,
  "inspection-logger": InspectionLogger,
  "turnover-coordinator": TurnoverCoordinator,
};

// Statically generates all 58 /workflows/<agent-slug> routes at build time.
export function generateStaticParams() {
  return AGENTS.map((agent) => ({ slug: agent.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const agent = getAgent(slug);
  if (!agent) return {};
  return {
    title: `${agent.title} — BrickOS`,
    description: `${agent.title} is a BrickOS AI agent, part of the ${getBundleForAgent(agent.slug)?.title} bundle.`,
  };
}

export default async function WorkflowPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const agent = getAgent(slug);
  if (!agent) notFound();

  const bundle = getBundleForAgent(agent.slug);
  const { signedIn, entitled } = await getEntitlement(agent.slug);
  const live = isAgentLive(agent.slug);
  const Custom = AGENT_TOOLS[agent.slug];
  const claudeProps = clientPropsFor(agent.slug);
  const tool = Custom ? (
    <Custom />
  ) : claudeProps ? (
    <ClaudeAgent slug={agent.slug} {...claudeProps} initialValues={sanitizeFieldValues(claudeProps.fields, query)} />
  ) : CHECKLIST_TEMPLATES[agent.slug] ? (
    <ChecklistAgent slug={agent.slug} />
  ) : null;

  return (
    <main className="mx-auto max-w-[860px] px-6 md:px-10 py-16">
      <div className="font-mono text-[11px] tracking-widest opacity-50 mb-3">
        {bundle?.title.toUpperCase()} AGENT
      </div>
      <h1 className="font-serif text-4xl md:text-5xl mb-6">{agent.title}</h1>

      {entitled && live && tool ? (
        <Suspense>{tool}</Suspense>
      ) : entitled ? (
        <div className="border border-white/10 bg-white/[0.02] p-6">
          <p className="font-mono text-sm mb-2 text-white/70">🛠 In development</p>
          <p className="text-white/60 text-sm">
            Your subscription already covers this agent — it'll activate automatically here as soon as it's built,
            no action needed. Check your{" "}
            <Link href="/dashboard" className="text-accent underline">
              dashboard
            </Link>{" "}
            for what's live today.
          </p>
        </div>
      ) : (
        <div className="border border-white/10 bg-white/[0.02] p-6">
          <p className="text-white/70 text-sm mb-4">
            {signedIn ? "You don't have this agent yet." : "Sign in or create an account to install this agent."}
          </p>
          <Link
            href={agent.slug === "county-scraper" ? "/county-scraper#plans" : signedIn ? "/pricing" : "/signup"}
            className="inline-flex px-6 py-3 font-mono text-xs tracking-widest text-black font-bold bg-accent hover:brightness-110 transition"
          >
            {agent.slug === "county-scraper" ? "SEE PLANS →" : signedIn ? "GET THIS AGENT →" : "CREATE ACCOUNT →"}
          </Link>
        </div>
      )}

      {bundle && (
        <div className="mt-12">
          <div className="font-mono text-[11px] tracking-widest opacity-50 mb-3">PART OF: {bundle.title}</div>
          <div className="flex flex-wrap gap-2">
            {bundle.agents
              .filter((slug) => slug !== agent.slug)
              .map((slug) => {
                const other = getAgent(slug);
                if (!other) return null;
                return (
                  <Link
                    key={slug}
                    href={`/workflows/${slug}`}
                    className="px-3 py-1.5 border border-white/10 font-mono text-[11px] text-white/60 hover:border-accent/40 hover:text-accent transition"
                  >
                    {other.title}
                  </Link>
                );
              })}
          </div>
        </div>
      )}
    </main>
  );
}
