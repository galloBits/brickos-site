import { createClient } from "@/lib/supabase/server";

// Stripe statuses that grant access: paid, or inside a free trial.
export const ACCESS_STATUSES = ["active", "trialing"];

export async function getEntitlement(agentSlug: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { signedIn: false, entitled: false, userId: null as string | null };

  // limit(1): someone can hold two active subscriptions covering the same agent,
  // and maybeSingle() alone errors on two rows, which would lock them out.
  const { data: fullOs } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .eq("plan_type", "full")
    .in("status", ACCESS_STATUSES)
    .limit(1)
    .maybeSingle();
  if (fullOs) return { signedIn: true, entitled: true, userId: user.id };

  // RLS on subscription_agents already scopes rows to the signed-in user.
  const { data: direct } = await supabase
    .from("subscription_agents")
    .select("subscription_id, subscriptions!inner(status)")
    .eq("agent_slug", agentSlug)
    .in("subscriptions.status", ACCESS_STATUSES)
    .limit(1)
    .maybeSingle();

  return { signedIn: true, entitled: !!direct, userId: user.id };
}
