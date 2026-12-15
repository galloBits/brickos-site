"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    // No session means Supabase is waiting for the email to be confirmed.
    if (!data.session) {
      setSent(true);
      return;
    }
    router.push(next);
    router.refresh();
  }

  if (sent) {
    return (
      <main className="mx-auto max-w-[420px] px-6 py-20">
        <h1 className="font-serif text-3xl mb-6">Check your email</h1>
        <p className="text-white/70">
          We sent a confirmation link to {email}. Open it to activate your account, then come back here to continue.
        </p>
        <a
          href={next}
          className="mt-6 block w-full text-center py-3.5 text-black font-bold font-mono text-xs tracking-widest bg-accent hover:brightness-110 transition"
        >
          I&apos;VE CONFIRMED, CONTINUE →
        </a>
        <p className="mt-6 text-sm text-white/60">
          Already had an account?{" "}
          <a href={`/login?next=${encodeURIComponent(next)}`} className="text-accent underline">
            Log in
          </a>
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[420px] px-6 py-20">
      <h1 className="font-serif text-3xl mb-6">Create your account</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-2">
          <span className="font-mono text-[10px] tracking-widest opacity-60">NAME</span>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="bg-black border border-white/10 px-4 py-3 font-mono text-sm outline-none focus:border-accent/50"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-[10px] tracking-widest opacity-60">EMAIL *</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-black border border-white/10 px-4 py-3 font-mono text-sm outline-none focus:border-accent/50"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-[10px] tracking-widest opacity-60">PASSWORD *</span>
          <input
            required
            minLength={8}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-black border border-white/10 px-4 py-3 font-mono text-sm outline-none focus:border-accent/50"
          />
        </label>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 text-black font-bold font-mono text-xs tracking-widest bg-accent hover:brightness-110 transition disabled:opacity-50"
        >
          {loading ? "CREATING ACCOUNT…" : "CREATE ACCOUNT →"}
        </button>
        <p className="text-xs text-white/50">
          By creating an account you agree to our{" "}
          <a href="/terms" className="text-accent underline">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="/privacy" className="text-accent underline">
            Privacy Policy
          </a>
          .
        </p>
      </form>
      <p className="mt-6 text-sm text-white/60">
        Already a member?{" "}
        <a href={`/login?next=${encodeURIComponent(next)}`} className="text-accent underline">
          Log in
        </a>
      </p>
    </main>
  );
}
