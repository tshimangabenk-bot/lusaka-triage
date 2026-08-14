"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearSession, getUser, type SessionUser } from "@/lib/api";
import { loadQueue } from "@/lib/offline";

const NAV = [
  { href: "/app", label: "Today" },
  { href: "/app/triage", label: "Triage" },
  { href: "/app/queue", label: "Referral queue" },
  { href: "/app/capacity", label: "Beds & specialists" },
  { href: "/app/patients", label: "Patients" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/");
      return;
    }
    setUser(u);
    const sync = () => {
      setOnline(navigator.onLine);
      setPending(loadQueue().length);
    };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("storage", sync);
    };
  }, [router]);

  if (!user) return <div className="p-10 text-sm text-black/50">Loading workspace…</div>;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="bg-[#12251c] p-5 text-[#f4fff8]">
        <div className="text-[11px] uppercase tracking-[0.2em] text-[#c4a35a]">Lusaka DHO</div>
        <div className="serif mt-1 text-2xl leading-tight">Triage & Referral</div>
        <div className="mt-4 rounded-2xl bg-white/8 p-3 text-sm">
          <div className="font-semibold">{user.name}</div>
          <div className="text-white/60">{user.role}</div>
          <div className="mt-1 text-white/80">{user.facility.name}</div>
        </div>
        <nav className="mt-6 grid gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3 py-2 text-sm ${active ? "bg-[#0f6b4c]" : "hover:bg-white/8"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          className="mt-8 text-sm text-white/50 hover:text-white"
          onClick={() => {
            clearSession();
            router.replace("/");
          }}
        >
          Sign out
        </button>
      </aside>
      <div>
        {!online || pending > 0 ? (
          <div className={`px-6 py-2 text-sm ${online ? "bg-amber-100" : "bg-red-100"}`}>
            {online
              ? `${pending} offline encounter(s) waiting to sync from this device.`
              : "You are offline. Triage still runs on this device; referrals sync later."}
          </div>
        ) : null}
        <div className="p-5 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
