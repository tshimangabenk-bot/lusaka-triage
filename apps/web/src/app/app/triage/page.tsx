"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  COLOR_META,
  DANGER_SIGNS,
  runTriage,
  type RankedDestination,
  type TriageColor,
  type TriageResult,
} from "@lusaka-triage/shared";
import { api } from "@/lib/api";
import { enqueueEncounter } from "@/lib/offline";

type Patient = {
  id: string;
  nrc: string;
  firstName: string;
  lastName: string;
  sex: string;
  ageYears: number;
  phone: string;
  nextOfKin: string;
  address: string;
};

const emptyVitals = {
  respiratoryRate: 18,
  heartRate: 82,
  systolicBp: 118,
  temperatureC: 36.8,
  spo2: 98,
  avpu: "A" as const,
  mobility: "WALKING" as const,
  trauma: false,
  painScore: 3,
};

export default function TriagePage() {
  const [step, setStep] = useState(1);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Patient[]>([]);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [reg, setReg] = useState({
    nrc: "",
    firstName: "",
    lastName: "",
    sex: "FEMALE",
    ageYears: 30,
    phone: "+26097",
    nextOfKin: "",
    address: "",
  });
  const [complaint, setComplaint] = useState("");
  const [pregnant, setPregnant] = useState(false);
  const [vitals, setVitals] = useState(emptyVitals);
  const [signs, setSigns] = useState<string[]>([]);
  const [triage, setTriage] = useState<TriageResult | null>(null);
  const [destinations, setDestinations] = useState<RankedDestination[]>([]);
  const [picked, setPicked] = useState<string>("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const localPreview = useMemo(() => {
    if (!patient || !complaint) return null;
    return runTriage({
      ageYears: patient.ageYears,
      sex: patient.sex as "FEMALE" | "MALE" | "OTHER",
      pregnant,
      chiefComplaint: complaint,
      vitals,
      dangerSignIds: signs,
    });
  }, [patient, complaint, pregnant, vitals, signs]);

  async function searchPatients(e: FormEvent) {
    e.preventDefault();
    const rows = await api<Patient[]>(`/api/patients?q=${encodeURIComponent(query)}`);
    setHits(rows);
  }

  async function registerPatient(e: FormEvent) {
    e.preventDefault();
    const created = await api<Patient>("/api/patients", {
      method: "POST",
      body: JSON.stringify(reg),
    });
    setPatient(created);
    setStep(2);
  }

  async function runDecision() {
    if (!patient) return;
    setBusy(true);
    setMessage("");
    const payload = {
      patientId: patient.id,
      ageYears: patient.ageYears,
      sex: patient.sex,
      pregnant,
      chiefComplaint: complaint,
      vitals,
      dangerSignIds: signs,
    };
    try {
      const res = await api<{ triage: TriageResult; destinations: RankedDestination[] }>(
        "/api/encounters/preview",
        { method: "POST", body: JSON.stringify(payload) },
      );
      setTriage(res.triage);
      setDestinations(res.destinations);
      setPicked(res.destinations[0]?.facilityId ?? "");
      setStep(3);
    } catch {
      const local = runTriage({
        ageYears: patient.ageYears,
        sex: patient.sex as "FEMALE" | "MALE" | "OTHER",
        pregnant,
        chiefComplaint: complaint,
        vitals,
        dangerSignIds: signs,
      });
      setTriage(local);
      setDestinations([]);
      enqueueEncounter(payload, local);
      setMessage("Offline: protocol ran on this device. Encounter queued to sync.");
      setStep(3);
    } finally {
      setBusy(false);
    }
  }

  async function saveAndRefer(withReferral: boolean) {
    if (!patient || !triage) return;
    setBusy(true);
    setMessage("");
    const payload = {
      patientId: patient.id,
      ageYears: patient.ageYears,
      sex: patient.sex,
      pregnant,
      chiefComplaint: complaint,
      vitals,
      dangerSignIds: signs,
      syncedOffline: !navigator.onLine,
    };
    try {
      const created = await api<{ encounter: { id: string } }>("/api/encounters", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (withReferral && picked) {
        await api("/api/referrals", {
          method: "POST",
          body: JSON.stringify({
            encounterId: created.encounter.id,
            toFacilityId: picked,
            reason: complaint,
          }),
        });
        setMessage("Encounter saved, referral queued, SMS reminder logged for the patient.");
      } else {
        setMessage("Encounter saved. Patient can be treated at this facility.");
      }
    } catch {
      enqueueEncounter(payload, triage);
      setMessage("Saved on this device. Will sync when the clinic network returns.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">Nurse decision support</p>
      <h1 className="serif text-4xl">Lusaka District Triage Scale</h1>
      <p className="mt-1 max-w-2xl text-black/60">
        Adapted from SATS / TEWS for first-level hospitals. Complete vitals, tick danger signs,
        then route away from UTH unless tertiary care is required.
      </p>
      <div className="mt-4 flex gap-2 text-sm">
        {["Patient", "Vitals & signs", "Route"].map((label, i) => (
          <span
            key={label}
            className={`rounded-full px-3 py-1 ${step === i + 1 ? "bg-[#0f6b4c] text-white" : "bg-black/5"}`}
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>

      {step === 1 ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form onSubmit={searchPatients} className="card p-5">
            <h2 className="serif text-2xl">Find existing patient</h2>
            <input
              className="mt-3 w-full rounded-xl border border-black/10 px-3 py-3"
              placeholder="NRC, name or phone"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn btn-primary mt-3" type="submit">Search SmartCare-style</button>
            <div className="mt-4 grid gap-2">
              {hits.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="rounded-xl border border-black/10 p-3 text-left hover:border-[#0f6b4c]"
                  onClick={() => {
                    setPatient(p);
                    setPregnant(p.sex === "FEMALE" && p.ageYears >= 12 && p.ageYears <= 50);
                    setStep(2);
                  }}
                >
                  <div className="font-semibold">
                    {p.firstName} {p.lastName}
                  </div>
                  <div className="text-sm text-black/55">
                    NRC {p.nrc} · {p.ageYears}y · {p.phone}
                  </div>
                </button>
              ))}
            </div>
          </form>
          <form onSubmit={registerPatient} className="card p-5">
            <h2 className="serif text-2xl">Register new patient</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {([
                ["nrc", "NRC"],
                ["firstName", "First name"],
                ["lastName", "Last name"],
                ["phone", "Phone (SMS)"],
                ["nextOfKin", "Next of kin"],
                ["address", "Address / compound"],
              ] as const).map(([key, label]) => (
                <label key={key} className="text-sm">
                  {label}
                  <input
                    required
                    className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                    value={reg[key]}
                    onChange={(e) => setReg({ ...reg, [key]: e.target.value })}
                  />
                </label>
              ))}
              <label className="text-sm">
                Sex
                <select
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                  value={reg.sex}
                  onChange={(e) => setReg({ ...reg, sex: e.target.value })}
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label className="text-sm">
                Age (years)
                <input
                  type="number"
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                  value={reg.ageYears}
                  onChange={(e) => setReg({ ...reg, ageYears: Number(e.target.value) })}
                />
              </label>
            </div>
            <button className="btn btn-primary mt-4" type="submit">Save and continue</button>
          </form>
        </div>
      ) : null}

      {step === 2 && patient ? (
        <div className="mt-6 space-y-6">
          <div className="card p-5">
            <div className="text-sm text-black/55">Current patient</div>
            <div className="serif text-2xl">
              {patient.firstName} {patient.lastName}
              <span className="ml-2 text-base text-black/50">
                {patient.ageYears}y · {patient.sex}
              </span>
            </div>
            <label className="mt-4 block text-sm">
              Chief complaint
              <textarea
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                rows={2}
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                placeholder="Why did they come today?"
              />
            </label>
            {patient.sex === "FEMALE" ? (
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={pregnant} onChange={(e) => setPregnant(e.target.checked)} />
                Pregnant
              </label>
            ) : null}
          </div>
          <div className="card p-5">
            <h2 className="serif text-2xl">Vitals (TEWS)</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {([
                ["respiratoryRate", "RR"],
                ["heartRate", "HR"],
                ["systolicBp", "SBP"],
                ["temperatureC", "Temp °C"],
                ["spo2", "SpO₂"],
                ["painScore", "Pain 0–10"],
              ] as const).map(([key, label]) => (
                <label key={key} className="text-sm">
                  {label}
                  <input
                    type="number"
                    className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-lg"
                    value={vitals[key]}
                    onChange={(e) => setVitals({ ...vitals, [key]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <label>
                AVPU{" "}
                <select
                  className="ml-1 rounded-lg border border-black/10 px-2 py-1"
                  value={vitals.avpu}
                  onChange={(e) => setVitals({ ...vitals, avpu: e.target.value as typeof vitals.avpu })}
                >
                  <option value="A">Alert</option>
                  <option value="V">Voice</option>
                  <option value="P">Pain</option>
                  <option value="U">Unresponsive</option>
                </select>
              </label>
              <label>
                Mobility{" "}
                <select
                  className="ml-1 rounded-lg border border-black/10 px-2 py-1"
                  value={vitals.mobility}
                  onChange={(e) => setVitals({ ...vitals, mobility: e.target.value as typeof vitals.mobility })}
                >
                  <option value="WALKING">Walking</option>
                  <option value="WITH_HELP">With help</option>
                  <option value="STRETCHER">Stretcher</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={vitals.trauma}
                  onChange={(e) => setVitals({ ...vitals, trauma: e.target.checked })}
                />
                Trauma
              </label>
            </div>
          </div>
          <div className="card p-5">
            <h2 className="serif text-2xl">Danger signs</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {DANGER_SIGNS.map((d) => {
                const on = signs.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setSigns(on ? signs.filter((id) => id !== d.id) : [...signs, d.id])
                    }
                    className={`rounded-xl border p-3 text-left text-sm ${
                      on ? "border-[#0f6b4c] bg-[#0f6b4c] text-white" : "border-black/10"
                    }`}
                  >
                    <span className="font-semibold">{d.label}</span>
                    <span className="ml-2 opacity-70">{d.color}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {localPreview ? (
            <div className={`rounded-2xl p-4 text-white triage-${localPreview.color.toLowerCase()}`}>
              Live protocol: {localPreview.color} · TEWS {localPreview.tews.total} · {localPreview.suggestedSpecialty}
            </div>
          ) : null}
          <div className="flex gap-3">
            <button className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
            <button className="btn btn-primary" disabled={!complaint || busy} onClick={runDecision}>
              {busy ? "Scoring…" : "Run protocol & rank clinics"}
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 && triage ? (
        <Result
          triage={triage}
          destinations={destinations}
          picked={picked}
          setPicked={setPicked}
          message={message}
          busy={busy}
          onTreat={() => saveAndRefer(false)}
          onRefer={() => saveAndRefer(true)}
          onBack={() => setStep(2)}
        />
      ) : null}
    </div>
  );
}

function Result(props: {
  triage: TriageResult;
  destinations: RankedDestination[];
  picked: string;
  setPicked: (id: string) => void;
  message: string;
  busy: boolean;
  onTreat: () => void;
  onRefer: () => void;
  onBack: () => void;
}) {
  const color = props.triage.color as TriageColor;
  const meta = COLOR_META[color];
  return (
    <div className="mt-6 space-y-6">
      <div className={`rounded-3xl p-6 triage-${color.toLowerCase()}`}>
        <div className="text-sm uppercase tracking-widest opacity-80">{meta.label}</div>
        <div className="serif text-5xl">{color}</div>
        <p className="mt-2 max-w-xl text-lg">{meta.instruction}</p>
        <p className="mt-3 text-sm opacity-90">
          TEWS {props.triage.tews.total} · {props.triage.suggestedSpecialty} · {props.triage.disposition.split("_").join(" ")}
          {props.triage.requiresTertiary ? " · Tertiary recommended" : ""}
        </p>
      </div>
      <div className="card p-5">
        <h2 className="serif text-2xl">Why this colour</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {props.triage.rationale.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      {props.destinations.length ? (
        <div className="card p-5">
          <h2 className="serif text-2xl">Dynamic referral ranking</h2>
          <p className="text-sm text-black/55">
            Score balances specialty, beds, queue length, distance, and a penalty for dumping routine cases on UTH.
          </p>
          <div className="mt-4 grid gap-3">
            {props.destinations.map((d, i) => (
              <button
                key={d.facilityId}
                type="button"
                onClick={() => props.setPicked(d.facilityId)}
                className={`rounded-2xl border p-4 text-left ${
                  props.picked === d.facilityId ? "border-[#0f6b4c] bg-[#0f6b4c]/8" : "border-black/10"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs text-black/45">#{i + 1} · {d.facilityCode}</span>
                    <div className="font-semibold">{d.facilityName}</div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-semibold">score {Math.round(d.score)}</div>
                    <div className="text-black/50">~{d.waitMinutes} min queue</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-black/55">{d.reasons.slice(0, 3).join(" · ")}</div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-black/55">Clinic ranking needs a network connection. Colour decision is already valid offline.</p>
      )}
      {props.message ? <p className="rounded-xl bg-[#0f6b4c]/10 p-3 text-sm">{props.message}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-ghost" onClick={props.onBack}>Back</button>
        <button className="btn btn-primary" disabled={props.busy} onClick={props.onTreat}>
          Treat here
        </button>
        <button className="btn btn-danger" disabled={props.busy || !props.picked} onClick={props.onRefer}>
          Create referral + SMS
        </button>
      </div>
    </div>
  );
}
