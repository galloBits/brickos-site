import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AGENTS, getAgent } from "@/lib/catalog";
import { ACCESS_STATUSES } from "@/lib/entitlement";
import { isAgentLive } from "@/lib/live-agents";
import { ManageBilling } from "@/components/manage-billing";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: subscriptions } = await supabase
    .from("subscriptions")
    .select("id, plan_type, status, current_period_end, cancel_at_period_end, stripe_price_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const { data: profile } = await supabase.from("profiles").select("stripe_customer_id").eq("id", user.id).single();
  const hasBilling = !!profile?.stripe_customer_id;

  // Canceled or unpaid subscriptions stay listed above but no longer unlock agents.
  const current = (subscriptions ?? []).filter((s) => ACCESS_STATUSES.includes(s.status));

  const { data: subAgentRows } = await supabase
    .from("subscription_agents")
    .select("agent_slug, subscription_id")
    .in("subscription_id", current.map((s) => s.id));

  const hasFullOs = current.some((s) => s.plan_type === "full");
  const entitledSlugs = hasFullOs
    ? AGENTS.map((a) => a.slug)
    : Array.from(new Set((subAgentRows ?? []).map((r) => r.agent_slug)));

  return (
    <main className="mx-auto max-w-[1280px] px-6 md:px-10 py-16">
      <h1 className="font-serif text-4xl mb-2">Your dashboard</h1>
      <p className="text-white/60 mb-10">{user.email}</p>

      <section className="mb-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-mono text-xs tracking-widest opacity-60">SUBSCRIPTIONS</h2>
          {hasBilling && <ManageBilling />}
        </div>
        {!subscriptions?.length && (
          <div className="border border-white/10 p-6 bg-white/[0.02]">
            <p className="text-white/60 mb-4">You don't have any active agents yet.</p>
            <Link href="/pricing" className="text-accent underline">
              Choose agents →
            </Link>
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-4">
          {subscriptions?.map((s) => (
            <div key={s.id} className="border border-white/10 p-5 bg-white/[0.02]">
              <div className="font-mono text-[10px] tracking-widest opacity-50">{s.plan_type.toUpperCase()}</div>
              <div className="mt-2 text-sm">Status: {s.status === "trialing" ? "free trial" : s.status}</div>
              {s.current_period_end && ACCESS_STATUSES.includes(s.status) && (
                <div className={`mt-1 text-xs ${s.cancel_at_period_end ? "text-orange-400" : "text-white/50"}`}>
                  {s.cancel_at_period_end ? "Cancels" : s.status === "trialing" ? "Trial ends and billing starts" : "Renews"} {new Date(s.current_period_end).toLocaleDateString("en-US")}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {(hasFullOs || entitledSlugs.length > 0) && (
        <section>
          <h2 className="font-mono text-xs tracking-widest opacity-60 mb-4">YOUR AGENTS</h2>
          <div className="grid md:grid-cols-3 gap-3">
            {[...entitledSlugs]
              .sort((a, b) => Number(isAgentLive(b)) - Number(isAgentLive(a)))
              .map((slug) => {
                const agent = getAgent(slug);
                if (!agent) return null;
                const live = isAgentLive(slug);
                return (
                  <Link
                    key={slug}
                    href={`/workflows/${slug}`}
                    className="flex items-center justify-between border border-white/10 p-4 bg-white/[0.02] hover:border-accent/40 transition text-sm"
                  >
                    <span>{agent.title}</span>
                    {live ? (
                      <span className="font-mono text-[9px] text-accent">LIVE</span>
                    ) : (
                      <span className="font-mono text-[9px] text-white/30">SOON</span>
                    )}
                  </Link>
                );
              })}
          </div>
        </section>
      )}
    </main>
  );
}
