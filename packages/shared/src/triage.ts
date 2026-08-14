import {
  COLOR_META,
  DANGER_SIGNS,
  type TriageColor,
  type TriageInput,
  type TriageResult,
  type TewsBreakdown,
} from "./types";

const COLOR_RANK: Record<TriageColor, number> = {
  GREEN: 0,
  YELLOW: 1,
  ORANGE: 2,
  RED: 3,
};

function worse(a: TriageColor, b: TriageColor): TriageColor {
  return COLOR_RANK[a] >= COLOR_RANK[b] ? a : b;
}

function scoreRr(rr?: number | null): number {
  if (rr == null) return 0;
  if (rr < 9 || rr >= 30) return 3;
  if (rr >= 21) return 2;
  if (rr >= 15) return 1;
  return 0;
}

function scoreHr(hr?: number | null): number {
  if (hr == null) return 0;
  if (hr < 41 || hr >= 130) return 3;
  if (hr >= 111) return 2;
  if (hr <= 50 || hr >= 101) return 1;
  return 0;
}

function scoreSbp(sbp?: number | null): number {
  if (sbp == null) return 0;
  if (sbp < 71 || sbp >= 200) return 3;
  if (sbp <= 80) return 2;
  if (sbp <= 100) return 1;
  return 0;
}

function scoreTemp(t?: number | null): number {
  if (t == null) return 0;
  if (t < 35 || t >= 38.5) return 2;
  return 0;
}

function scoreAvpu(avpu?: string | null): number {
  if (avpu === "U") return 3;
  if (avpu === "P") return 2;
  if (avpu === "V") return 1;
  return 0;
}

function scoreMobility(m?: string | null): number {
  if (m === "STRETCHER") return 2;
  if (m === "WITH_HELP") return 1;
  return 0;
}

export function computeTews(input: TriageInput): TewsBreakdown {
  const v = input.vitals;
  const respiratoryRate = scoreRr(v.respiratoryRate);
  const heartRate = scoreHr(v.heartRate);
  const systolicBp = scoreSbp(v.systolicBp);
  const temperature = scoreTemp(v.temperatureC);
  const avpu = scoreAvpu(v.avpu);
  const mobility = scoreMobility(v.mobility);
  const trauma = v.trauma ? 1 : 0;
  return {
    respiratoryRate,
    heartRate,
    systolicBp,
    temperature,
    avpu,
    mobility,
    trauma,
    total:
      respiratoryRate +
      heartRate +
      systolicBp +
      temperature +
      avpu +
      mobility +
      trauma,
  };
}

function colorFromTews(total: number): TriageColor {
  if (total >= 7) return "RED";
  if (total >= 5) return "ORANGE";
  if (total >= 3) return "YELLOW";
  return "GREEN";
}

function inferSpecialty(input: TriageInput, color: TriageColor): string {
  const signs = DANGER_SIGNS.filter((d) => input.dangerSignIds.includes(d.id));
  if (signs[0]) return signs[0].specialty;
  if (input.ageYears < 15) return "Paediatrics";
  if (input.pregnant) return "Obstetrics & Gynaecology";
  const c = input.chiefComplaint.toLowerCase();
  if (/(pregnan|labour|pv bleed|antenatal)/.test(c)) {
    return "Obstetrics & Gynaecology";
  }
  if (/(child|infant|paed)/.test(c) || input.ageYears < 15) return "Paediatrics";
  if (/(fracture|bone|dislocat)/.test(c)) return "Orthopaedics";
  if (/(suicid|mental|psych)/.test(c)) return "Mental Health";
  if (/(wound|abdomen|injury|stab|gun)/.test(c)) return "Surgery";
  if (color === "GREEN") return "OPD / Family Medicine";
  return "Internal Medicine";
}

export function runTriage(input: TriageInput): TriageResult {
  const tews = computeTews(input);
  let color = colorFromTews(tews.total);
  const rationale: string[] = [`TEWS score ${tews.total} → ${colorFromTews(tews.total)}`];
  const discriminators: string[] = [];
  let requiresTertiary = false;

  if (input.vitals.spo2 != null && input.vitals.spo2 < 90) {
    color = worse(color, "RED");
    rationale.push(`SpO₂ ${input.vitals.spo2}% is a red-flag hypoxia`);
    requiresTertiary = true;
  } else if (input.vitals.spo2 != null && input.vitals.spo2 <= 94) {
    color = worse(color, "ORANGE");
    rationale.push(`SpO₂ ${input.vitals.spo2}% — give oxygen and review urgently`);
  }

  if (input.vitals.gcs != null && input.vitals.gcs <= 8) {
    color = worse(color, "RED");
    rationale.push(`GCS ${input.vitals.gcs} — protect airway`);
    requiresTertiary = true;
  } else if (input.vitals.gcs != null && input.vitals.gcs <= 12) {
    color = worse(color, "ORANGE");
    rationale.push(`GCS ${input.vitals.gcs} — urgent clinician review`);
  }

  if (input.vitals.painScore != null && input.vitals.painScore >= 8) {
    color = worse(color, "ORANGE");
    rationale.push(`Pain score ${input.vitals.painScore}/10`);
  }

  for (const id of input.dangerSignIds) {
    const sign = DANGER_SIGNS.find((d) => d.id === id);
    if (!sign) continue;
    color = worse(color, sign.color);
    discriminators.push(sign.label);
    rationale.push(`Discriminator: ${sign.label} (${sign.color})`);
    if (sign.tertiary) requiresTertiary = true;
  }

  if (input.ageYears < 5 && color !== "GREEN") {
    rationale.push("Under-5: lower threshold for referral");
  }

  const suggestedSpecialty = inferSpecialty(input, color);
  if (suggestedSpecialty === "ICU") requiresTertiary = true;
  if (color === "RED" && suggestedSpecialty === "Surgery") requiresTertiary = true;

  let disposition: TriageResult["disposition"] = "TREAT_HERE";
  if (color === "RED") {
    disposition = requiresTertiary ? "STABILISE_AND_REFER" : "STABILISE_AND_REFER";
  } else if (color === "ORANGE" && requiresTertiary) {
    disposition = "STABILISE_AND_REFER";
  } else if (color === "ORANGE" || (color === "YELLOW" && requiresTertiary)) {
    disposition = "REFER";
  } else if (color === "GREEN" && !requiresTertiary) {
    disposition = "TREAT_HERE";
  }

  if (color === "GREEN" && !input.dangerSignIds.length && tews.total <= 1) {
    disposition = "DISCHARGE_ADVICE";
    rationale.push("Low acuity — treat in originating OPD or give home advice");
    disposition = "TREAT_HERE";
  }

  return {
    color,
    tews,
    targetMinutes: COLOR_META[color].targetMinutes,
    disposition,
    suggestedSpecialty,
    requiresTertiary,
    rationale,
    discriminators,
  };
}
