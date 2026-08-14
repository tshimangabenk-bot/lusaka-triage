"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setSession, type SessionUser } from "@/lib/api";

const ACCOUNTS = [
  { email: "nurse.kanyama@lusaka.dho.zm", label: "Nurse · Kanyama", role: "Triage" },
  { email: "nurse.chilenje@lusaka.dho.zm", label: "Nurse · Chilenje", role: "Triage" },
  { email: "nurse.chipata@lusaka.dho.zm", label: "Nurse · Chipata", role: "Triage" },
  { email: "coord.uth@lusaka.dho.zm", label: "Coordinator · UTH", role: "Referrals" },
  { email: "admin@lusaka.dho.zm", label: "District admin", role: "Oversight" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(ACCOUNTS[0].email);
  const [password, setPassword] = useState("triage123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (getToken()) router.replace("/app");
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSession(res.token, res.user);
      router.replace("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid-clinic min-h-screen lg:grid lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-[#0c3d2e] p-12 text-[#f4fff8] lg:flex lg:flex-col">
        <div className="absolute inset-0 opacity-40" style={{
          background:
            "radial-gradient(800px 400px at 20% 20%, #1d7a58, transparent), radial-gradient(500px 300px at 90% 80%, #c4a35a33, transparent)",
        }} />
        <div className="relative z-10 flex items-center gap-3 text-sm tracking-[0.18em] uppercase">
          <span className="h-2 w-2 rounded-full bg-[#c4a35a]" />
          Lusaka District Health Office
        </div>
        <div className="relative z-10 mt-auto max-w-xl">
          <p className="text-[#c4a35a] text-sm tracking-widest uppercase">Primary care · First level · UTH</p>
          <h1 className="serif mt-4 text-5xl leading-tight">
            Stop the untriaged rush to UTH.
          </h1>
          <p className="mt-5 text-lg text-white/75">
            Digital SATS-style triage for nurses at Kanyama, Chilenje and Chipata,
            with live beds, specialist status, and SMS-backed referral queues.
          </p>
          <ul className="mt-10 grid grid-cols-3 gap-4 text-sm">
            {[
              ["3", "First-level hospitals"],
              ["1", "Tertiary hub (UTH)"],
              ["SMS", "Appointment reminders"],
            ].map(([n, l]) => (
              <li key={l} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="serif text-2xl">{n}</div>
                <div className="mt-1 text-white/60">{l}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="card w-full max-w-md p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">Ministry of Health · Lusaka</p>
          <h2 className="serif mt-2 text-3xl">Sign in to triage</h2>
          <p className="mt-2 text-sm text-black/60">
            Demo password for every account: <strong>triage123</strong>
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium">
              Email
              <input
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
              />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                required
              />
            </label>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <button className="btn btn-primary w-full" disabled={busy} type="submit">
              {busy ? "Signing in…" : "Enter clinic workspace"}
            </button>
          </form>
          <div className="mt-6 grid gap-2">
            {ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => setEmail(a.email)}
                className={`rounded-xl border px-3 py-2 text-left text-sm ${
                  email === a.email ? "border-[#0f6b4c] bg-[#0f6b4c]/8" : "border-black/10"
                }`}
              >
                <span className="font-semibold">{a.label}</span>
                <span className="ml-2 text-black/50">{a.role}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
