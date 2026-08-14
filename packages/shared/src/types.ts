export type TriageColor = "RED" | "ORANGE" | "YELLOW" | "GREEN";
export type Avpu = "A" | "V" | "P" | "U";
export type Mobility = "WALKING" | "WITH_HELP" | "STRETCHER";
export type Sex = "FEMALE" | "MALE" | "OTHER";
export type Disposition =
  | "STABILISE_AND_REFER"
  | "REFER"
  | "TREAT_HERE"
  | "DISCHARGE_ADVICE";
export type FacilityType = "FIRST_LEVEL" | "TERTIARY" | "CLINIC" | "DHO";
export type UserRole = "NURSE" | "CLINICIAN" | "COORDINATOR" | "ADMIN";
export type ReferralStatus =
  | "PENDING"
  | "ACCEPTED"
  | "IN_TRANSIT"
  | "ARRIVED"
  | "COMPLETED"
  | "REJECTED";

export interface VitalsInput {
  respiratoryRate?: number | null;
  heartRate?: number | null;
  systolicBp?: number | null;
  temperatureC?: number | null;
  spo2?: number | null;
  avpu?: Avpu | null;
  mobility?: Mobility | null;
  trauma?: boolean | null;
  gcs?: number | null;
  painScore?: number | null;
}

export interface TriageInput {
  ageYears: number;
  sex: Sex;
  pregnant?: boolean;
  chiefComplaint: string;
  vitals: VitalsInput;
  dangerSignIds: string[];
}

export interface TewsBreakdown {
  respiratoryRate: number;
  heartRate: number;
  systolicBp: number;
  temperature: number;
  avpu: number;
  mobility: number;
  trauma: number;
  total: number;
}

export interface RankedDestination {
  facilityId: string;
  facilityCode: string;
  facilityName: string;
  score: number;
  reasons: string[];
  waitMinutes: number;
}

export interface FacilitySnapshot {
  id: string;
  code: string;
  name: string;
  type: FacilityType;
  latitude: number;
  longitude: number;
  specialties: string[];
  availableBeds: number;
  totalBeds: number;
  specialistsOnDuty: number;
  queueLength: number;
  icuBeds: number;
}

export interface TriageResult {
  color: TriageColor;
  tews: TewsBreakdown;
  targetMinutes: number;
  disposition: Disposition;
  suggestedSpecialty: string;
  requiresTertiary: boolean;
  rationale: string[];
  discriminators: string[];
}

export const COLOR_META: Record<
  TriageColor,
  { label: string; targetMinutes: number; instruction: string }
> = {
  RED: {
    label: "Emergency",
    targetMinutes: 0,
    instruction: "Immediate — open airway, give oxygen, call clinician now",
  },
  ORANGE: {
    label: "Very urgent",
    targetMinutes: 10,
    instruction: "See within 10 minutes — keep on a monitored trolley",
  },
  YELLOW: {
    label: "Urgent",
    targetMinutes: 60,
    instruction: "See within 1 hour — do not send to the routine OPD queue",
  },
  GREEN: {
    label: "Routine",
    targetMinutes: 240,
    instruction: "Can wait in OPD — re-triage if the condition changes",
  },
};

export interface DangerSign {
  id: string;
  label: string;
  color: TriageColor;
  specialty: string;
  tertiary?: boolean;
  paediatric?: boolean;
  obstetric?: boolean;
}

export const DANGER_SIGNS: DangerSign[] = [
  {
    id: "unresponsive",
    label: "Unresponsive / collapsed",
    color: "RED",
    specialty: "Emergency",
    tertiary: true,
  },
  {
    id: "convulsion",
    label: "Convulsing now",
    color: "RED",
    specialty: "Emergency",
  },
  {
    id: "airway",
    label: "Airway threat / stridor",
    color: "RED",
    specialty: "Emergency",
    tertiary: true,
  },
  {
    id: "severe_distress",
    label: "Severe respiratory distress",
    color: "RED",
    specialty: "Emergency",
  },
  {
    id: "cyanosis",
    label: "Central cyanosis",
    color: "RED",
    specialty: "Emergency",
  },
  {
    id: "uncontrolled_bleeding",
    label: "Uncontrolled bleeding",
    color: "RED",
    specialty: "Surgery",
    tertiary: true,
  },
  {
    id: "shock",
    label: "Shock (cold, clammy, weak pulse)",
    color: "RED",
    specialty: "Emergency",
  },
  {
    id: "major_trauma",
    label: "Major trauma / polytrauma",
    color: "RED",
    specialty: "Surgery",
    tertiary: true,
  },
  {
    id: "burns",
    label: "Major burns",
    color: "RED",
    specialty: "Surgery",
    tertiary: true,
  },
  {
    id: "pregnancy_bleeding",
    label: "Pregnancy + heavy PV bleeding",
    color: "RED",
    specialty: "Obstetrics & Gynaecology",
    obstetric: true,
  },
  {
    id: "eclampsia",
    label: "Fits in pregnancy / severe headache + BP",
    color: "RED",
    specialty: "Obstetrics & Gynaecology",
    obstetric: true,
    tertiary: true,
  },
  {
    id: "chest_pain",
    label: "Cardiac chest pain",
    color: "ORANGE",
    specialty: "Internal Medicine",
    tertiary: true,
  },
  {
    id: "stroke",
    label: "Stroke signs (FAST positive)",
    color: "ORANGE",
    specialty: "Internal Medicine",
    tertiary: true,
  },
  {
    id: "fever_neck",
    label: "Fever + stiff neck or rash",
    color: "ORANGE",
    specialty: "Internal Medicine",
    tertiary: true,
  },
  {
    id: "labour",
    label: "Obstructed / prolonged labour",
    color: "ORANGE",
    specialty: "Obstetrics & Gynaecology",
    obstetric: true,
  },
  {
    id: "severe_pain",
    label: "Severe pain (8–10)",
    color: "ORANGE",
    specialty: "Emergency",
  },
  {
    id: "poisoning",
    label: "Poisoning / overdose",
    color: "ORANGE",
    specialty: "Emergency",
  },
  {
    id: "psych",
    label: "Suicidal, violent, or acute psychosis",
    color: "ORANGE",
    specialty: "Mental Health",
  },
  {
    id: "dehydration",
    label: "Severe dehydration",
    color: "ORANGE",
    specialty: "Internal Medicine",
  },
  {
    id: "paeds_danger",
    label: "Child: not feeding, lethargic, or sunken eyes",
    color: "ORANGE",
    specialty: "Paediatrics",
    paediatric: true,
  },
  {
    id: "asthma",
    label: "Wheeze / asthma attack",
    color: "YELLOW",
    specialty: "Internal Medicine",
  },
  {
    id: "fracture",
    label: "Suspected fracture / dislocation",
    color: "YELLOW",
    specialty: "Orthopaedics",
  },
];

export const SPECIALTIES = [
  "Emergency",
  "OPD / Family Medicine",
  "Internal Medicine",
  "Paediatrics",
  "Obstetrics & Gynaecology",
  "Surgery",
  "Orthopaedics",
  "Mental Health",
  "ICU",
] as const;
