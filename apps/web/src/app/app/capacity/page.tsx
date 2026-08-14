"use client";

import { useEffect, useState } from "react";
import { api, getUser } from "@/lib/api";

type Capacity = {
  specialty: string;
  availableBeds: number;
  totalBeds: number;
  specialistsOnDuty: number;
  queueLength: number;
  icuBeds: number;
  updatedAt: string;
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
  capacities: Capacity[];
};

export default function CapacityPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const user = typeof window === "undefined" ? null : getUser();
  const canEdit = user?.role === "COORDINATOR" || user?.role === "ADMIN" || user?.role === "CLINICIAN";

  async function load() {
    setFacilities(await api<Facility[]>("/api/facilities"));
  }

  useEffect(() => {
    load().catch(() => undefined);
    const t = setInterval(() => load().catch(() => undefined), 10000);
    return () => clearInterval(t);
  }, []);

  async function patch(facilityId: string, row: Capacity, field: keyof Capacity, delta: number) {
    const current = Number(row[field]) || 0;
    await api(`/api/facilities/${facilityId}/capacity`, {
      method: "PATCH",
      body: JSON.stringify({ specialty: row.specialty, [field]: Math.max(0, current + delta) }),
    });
    await load();
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">Real-time status</p>
      <h1 className="serif text-4xl">Beds & specialists</h1>
      <p className="mt-1 text-black/60">
        Ward clerks and coordinators keep this current so triage routing does not blindly send everyone to UTH.
      </p>
      <div className="mt-6 space-y-8">
        {facilities
          .filter((f) => f.type !== "DHO")
          .map((f) => (
            <section key={f.id} className="card p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-widest text-black/45">{f.code}</div>
                  <h2 className="serif text-3xl">{f.name}</h2>
                </div>
                <div className="text-sm text-black/55">
                  {f.availableBeds} beds free · {f.specialistsOnDuty} on duty · queue {f.queueLength}
                </div>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-black/45">
                    <tr>
                      <th className="py-2">Specialty</th>
                      <th>Beds</th>
                      <th>Specialists</th>
                      <th>Queue</th>
                      <th>ICU</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.capacities.map((c) => (
                      <tr key={c.specialty} className="border-t border-black/8">
                        <td className="py-3 font-medium">{c.specialty}</td>
                        <td>
                          {canEdit ? (
                            <Stepper
                              value={`${c.availableBeds}/${c.totalBeds}`}
                              onMinus={() => patch(f.id, c, "availableBeds", -1)}
                              onPlus={() => patch(f.id, c, "availableBeds", 1)}
                            />
                          ) : (
                            `${c.availableBeds}/${c.totalBeds}`
                          )}
                        </td>
                        <td>
                          {canEdit ? (
                            <Stepper
                              value={String(c.specialistsOnDuty)}
                              onMinus={() => patch(f.id, c, "specialistsOnDuty", -1)}
                              onPlus={() => patch(f.id, c, "specialistsOnDuty", 1)}
                            />
                          ) : (
                            c.specialistsOnDuty
                          )}
                        </td>
                        <td>
                          {canEdit ? (
                            <Stepper
                              value={String(c.queueLength)}
                              onMinus={() => patch(f.id, c, "queueLength", -1)}
                              onPlus={() => patch(f.id, c, "queueLength", 1)}
                            />
                          ) : (
                            c.queueLength
                          )}
                        </td>
                        <td>{c.icuBeds}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}

function Stepper(props: { value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <span className="inline-flex items-center gap-2">
      <button className="h-7 w-7 rounded-full border border-black/15" onClick={props.onMinus}>−</button>
      <span className="min-w-12 text-center font-semibold">{props.value}</span>
      <button className="h-7 w-7 rounded-full border border-black/15" onClick={props.onPlus}>+</button>
    </span>
  );
}
