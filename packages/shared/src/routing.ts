import { COLOR_META, type FacilitySnapshot, type RankedDestination, type TriageResult } from "./types";

function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function rankDestinations(opts: {
  origin: FacilitySnapshot;
  facilities: FacilitySnapshot[];
  triage: TriageResult;
}): RankedDestination[] {
  const { origin, facilities, triage } = opts;
  const ranked: RankedDestination[] = [];

  for (const f of facilities) {
    if (f.id === origin.id && triage.disposition === "TREAT_HERE") {
      ranked.push({
        facilityId: f.id,
        facilityCode: f.code,
        facilityName: f.name,
        score: 1000,
        reasons: ["Treat at originating facility"],
        waitMinutes: Math.max(COLOR_META[triage.color].targetMinutes, f.queueLength * 8),
      });
      continue;
    }

    if (f.type === "DHO") continue;

    const reasons: string[] = [];
    let score = 40;

    const hasSpecialty =
      f.specialties.includes(triage.suggestedSpecialty) ||
      f.specialties.includes("Emergency");
    if (!hasSpecialty) {
      reasons.push(`No ${triage.suggestedSpecialty} desk`);
      score -= 40;
    } else {
      reasons.push(`${triage.suggestedSpecialty} available`);
      score += 25;
    }

    if (triage.requiresTertiary) {
      if (f.type === "TERTIARY") {
        score += 50;
        reasons.push("Tertiary / specialist care required");
      } else {
        score -= 35;
        reasons.push("May not have tertiary backup");
      }
    } else if (f.type === "TERTIARY") {
      score -= 20;
      reasons.push("Avoid UTH congestion unless necessary");
    } else {
      score += 15;
      reasons.push("First-level hospital can absorb this case");
    }

    if (f.availableBeds > 8) {
      score += 20;
      reasons.push(`${f.availableBeds} beds free`);
    } else if (f.availableBeds > 0) {
      score += 8;
      reasons.push(`${f.availableBeds} beds free`);
    } else {
      score -= 25;
      reasons.push("No beds reported");
    }

    score += Math.min(20, f.specialistsOnDuty * 4);
    if (f.specialistsOnDuty > 0) {
      reasons.push(`${f.specialistsOnDuty} specialists on duty`);
    }

    score -= Math.min(30, f.queueLength * 2);
    if (f.queueLength > 10) reasons.push(`Long queue (${f.queueLength})`);

    const km = haversineKm(origin, f);
    score -= Math.min(15, km * 1.2);
    reasons.push(`${km.toFixed(1)} km from ${origin.code}`);

    if (triage.requiresTertiary && f.icuBeds > 0) {
      score += 15;
      reasons.push(`${f.icuBeds} ICU beds`);
    }

    const waitMinutes =
      f.queueLength * (triage.color === "GREEN" ? 12 : triage.color === "YELLOW" ? 8 : 4);

    ranked.push({
      facilityId: f.id,
      facilityCode: f.code,
      facilityName: f.name,
      score,
      reasons,
      waitMinutes,
    });
  }

  return ranked.sort((a, b) => b.score - a.score);
}

export function buildSmsReminder(opts: {
  patientFirstName: string;
  facilityName: string;
  when: Date;
  color: string;
  reference: string;
}): string {
  const when = opts.when.toLocaleString("en-ZM", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `Lusaka DHO: ${opts.patientFirstName}, please attend ${opts.facilityName} on ${when}. Ref ${opts.reference}. Bring NRC & any clinic book. If worse, go to the nearest emergency unit.`;
}
