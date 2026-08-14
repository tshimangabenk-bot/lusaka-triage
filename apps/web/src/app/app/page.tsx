"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getUser } from "@/lib/api";

type Stats = {
  encounters: number;
  colors: Record<string, number>;
  inbound: number;
  outbound: number;
  pending: number;
};

type Facility = {
  id: string;
  code: string;
  name: string;
  type: string;
  availableBeds: number;
  totalBeds: number;
  specialistsOnDuty: number;
  queueLength: number;
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  useEffect(() => {
    const user = getUser();
    const qs = user?.role === "ADMIN" ? "" : `?facilityId=${user?.facility.id}`;
    api<Stats>(`/api/dashboard/stats${qs}`).then(setStats).catch(() => undefined);
    api<Facility[]>("/api/facilities").then(setFacilities).catch(() => undefined);
  }, []);

  const cards = [
    ["Encounters today", stats?.encounters ?? "—"],
    ["Open referrals", stats?.pending ?? "—"],
    ["Inbound", stats?.inbound ?? "—"],
    ["Outbound", stats?.outbound ?? "—"],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">District caseload</p>
          <h1 className="serif text-4xl">Today in Lusaka primary care</h1>
        </div>
        <Link href="/app/triage" className="btn btn-primary">
          Start nurse triage
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([l, v]) => (
          <div key={l} className="card p-5">
            <div className="text-sm text-black/55">{l}</div>
            <div className="serif mt-2 text-4xl">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {["RED", "ORANGE", "YELLOW", "GREEN"].map((c) => (
          <span key={c} className={`rounded-full px-3 py-1 text-xs font-semibold triage-${c.toLowerCase()}`}>
            {c} {stats?.colors?.[c] ?? 0}
          </span>
        ))}
      </div>

      <h2 className="serif mt-10 text-2xl">Live facility pressure</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {facilities
          .filter((f) => f.type !== "DHO")
          .map((f) => (
            <div key={f.id} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs uppercase tracking-widest text-black/45">{f.code}</div>
                  <div className="serif text-2xl">{f.name}</div>
                </div>
                <span className="rounded-full bg-[#0f6b4c]/10 px-3 py-1 text-xs text-[#0f6b4c]">
                  {f.type.replace("_", " ")}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-black/45">Beds free</div>
                  <div className="text-xl font-semibold">
                    {f.availableBeds}/{f.totalBeds}
                  </div>
                </div>
                <div>
                  <div className="text-black/45">Specialists</div>
                  <div className="text-xl font-semibold">{f.specialistsOnDuty}</div>
                </div>
                <div>
                  <div className="text-black/45">Queue</div>
                  <div className="text-xl font-semibold">{f.queueLength}</div>
                </div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
