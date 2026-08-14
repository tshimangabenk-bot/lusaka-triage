"use client";

import { useEffect, useState } from "react";
import { api, getUser } from "@/lib/api";

type Referral = {
  id: string;
  reference: string;
  specialty: string;
  priority: string;
  status: string;
  queuePosition: number;
  appointmentAt: string | null;
  smsSentAt: string | null;
  reason: string;
  patient: { firstName: string; lastName: string; phone: string };
  fromFacility: { code: string; name: string };
  toFacility: { code: string; name: string };
};

const STATUSES = ["PENDING", "ACCEPTED", "IN_TRANSIT", "ARRIVED", "COMPLETED", "REJECTED"];

export default function QueuePage() {
  const [rows, setRows] = useState<Referral[]>([]);
  const [direction, setDirection] = useState<"in" | "out" | "all">("all");

  async function load() {
    const user = getUser();
    const params = new URLSearchParams();
    if (user && user.role !== "ADMIN") params.set("facilityId", user.facility.id);
    if (direction !== "all") params.set("direction", direction);
    setRows(await api<Referral[]>(`/api/referrals?${params.toString()}`));
  }

  useEffect(() => {
    load().catch(() => undefined);
    const t = setInterval(() => load().catch(() => undefined), 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [direction]);

  async function setStatus(id: string, status: string) {
    await api(`/api/referrals/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await load();
  }

  async function sms(id: string) {
    await api(`/api/referrals/${id}/sms`, { method: "POST" });
    await load();
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">Orchestration</p>
      <h1 className="serif text-4xl">Referral queues</h1>
      <p className="mt-1 text-black/60">Refreshes every 8 seconds across Kanyama, Chilenje, Chipata and UTH.</p>
      <div className="mt-4 flex gap-2">
        {(["all", "in", "out"] as const).map((d) => (
          <button
            key={d}
            className={`rounded-full px-3 py-1 text-sm ${direction === d ? "bg-[#0f6b4c] text-white" : "bg-black/5"}`}
            onClick={() => setDirection(d)}
          >
            {d === "all" ? "All" : d === "in" ? "Inbound" : "Outbound"}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-3">
        {rows.map((r) => (
          <article key={r.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-widest text-black/45">{r.reference}</div>
                <h2 className="serif text-2xl">
                  {r.patient.firstName} {r.patient.lastName}
                </h2>
                <p className="text-sm text-black/60">
                  {r.fromFacility.code} → {r.toFacility.code} · {r.specialty} · Q{r.queuePosition}
                </p>
                <p className="mt-1 text-sm">{r.reason}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold triage-${r.priority.toLowerCase()}`}>
                {r.priority} · {r.status.split("_").join(" ")}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {STATUSES.map((s) => (
                <button key={s} className="rounded-full border border-black/10 px-3 py-1" onClick={() => setStatus(r.id, s)}>
                  {s.split("_").join(" ")}
                </button>
              ))}
              <button className="rounded-full bg-[#0f6b4c] px-3 py-1 text-white" onClick={() => sms(r.id)}>
                {r.smsSentAt ? "Resend SMS" : "Send SMS"}
              </button>
            </div>
            {r.appointmentAt ? (
              <p className="mt-2 text-xs text-black/50">
                Slot {new Date(r.appointmentAt).toLocaleString()} · {r.patient.phone}
              </p>
            ) : null}
          </article>
        ))}
        {!rows.length ? <p className="text-sm text-black/50">No referrals in this view.</p> : null}
      </div>
    </div>
  );
}
