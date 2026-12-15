import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { sendEmail, renewalReminderEmail, trialEndingEmail } from "@/lib/email";
import { AGENT_MONTHLY_PRICE_CENTS } from "@/lib/catalog";
import { siteUrl } from "@/lib/unsubscribe";

export const runtime = "nodejs";
export const maxDuration = 60;

const REMINDER_WINDOW_DAYS = 7;
const TRIAL_REMINDER_DAYS = 3;

// Emails each trial customer once, up to three days before their first charge.
// Trials being canceled are skipped. rate_limit_events doubles as the sent log.
async function sendTrialReminders(supabase: ReturnType<typeof createServiceRoleClient>, now: Date) {
  const until = new Date(now.getTime() + TRIAL_REMINDER_DAYS * 86_400_000).toISOString();
  const { data: trials, error } = await supabase
    .from("subscriptions")
    .select("id, user_id, current_period_end")
    .eq("status", "trialing")
    .eq("cancel_at_period_end", false)
    .gte("current_period_end", now.toISOString())
    .lte("current_period_end", until);
  if (error) throw new Error(`load trials: ${error.message}`);

  let sent = 0;
  for (const trial of trials ?? []) {
    const log = { bucket: "trial-reminder", ip: trial.id };
    const { count, error: logError } = await supabase
      .from("rate_limit_events")
      .select("id", { count: "exact", head: true })
      .match(log);
    if (logError || count) continue;
    const { data: profile } = await supabase.from("profiles").select("email").eq("id", trial.user_id).single();
    if (!profile?.email) continue;

    const endsOn = new Date(trial.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric" });
    const { subject, html } = trialEndingEmail(endsOn, `$${AGENT_MONTHLY_PRICE_CENTS / 100}`, `${siteUrl()}/dashboard`);
    const result = await sendEmail(profile.email, subject, html);
    if (!result.ok) continue;
    await supabase.from("rate_limit_events").insert(log);
    sent++;
  }
  return sent;
}

// Runs daily (see vercel.json). For every active subscription's 90-day
// renewal_cycles row whose cycle_end is within the next 7 days and hasn't
// had a reminder sent yet, emails the user and marks reminder_sent_at.
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  let trialReminders = 0;
  try {
    trialReminders = await sendTrialReminders(supabase, now);
  } catch (e) {
    console.error("trial reminders failed", e);
  }

  const { data: cycles, error } = await supabase
    .from("renewal_cycles")
    .select("id, cycle_end, subscription_id, subscriptions!inner(user_id, status)")
    .is("reminder_sent_at", null)
    .lte("cycle_end", windowEnd.toISOString())
    .gte("cycle_end", now.toISOString())
    .eq("subscriptions.status", "active");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let sent = 0;
  for (const cycle of cycles ?? []) {
    const userId = (cycle as any).subscriptions.user_id as string;
    const { data: profile } = await supabase.from("profiles").select("email").eq("id", userId).single();
    if (!profile?.email) continue;

    const daysLeft = Math.ceil((new Date(cycle.cycle_end).getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    const { subject, html } = renewalReminderEmail(daysLeft);
    const result = await sendEmail(profile.email, subject, html);
    if (!result.ok) continue;
    await supabase.from("renewal_cycles").update({ reminder_sent_at: now.toISOString() }).eq("id", cycle.id);
    sent++;
  }

  return NextResponse.json({ processed: cycles?.length ?? 0, sent, trialReminders });
}
