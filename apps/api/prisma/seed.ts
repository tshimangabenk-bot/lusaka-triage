import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const LEVEL1 = [
  "Emergency",
  "OPD / Family Medicine",
  "Internal Medicine",
  "Paediatrics",
  "Obstetrics & Gynaecology",
  "Surgery",
  "Orthopaedics",
  "Mental Health",
];

const UTH = [...LEVEL1, "ICU"];

async function main() {
  await prisma.smsLog.deleteMany();
  await prisma.referral.deleteMany();
  await prisma.encounter.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();
  await prisma.capacity.deleteMany();
  await prisma.facility.deleteMany();

  const kanyama = await prisma.facility.create({
    data: {
      code: "KNY",
      name: "Kanyama First Level Hospital",
      type: "FIRST_LEVEL",
      district: "Lusaka",
      address: "Los Angeles Road, Kanyama, Lusaka",
      phone: "+260 211 220 110",
      latitude: -15.4332,
      longitude: 28.2481,
      specialties: JSON.stringify(LEVEL1),
    },
  });
  const chilenje = await prisma.facility.create({
    data: {
      code: "CHL",
      name: "Chilenje First Level Hospital",
      type: "FIRST_LEVEL",
      district: "Lusaka",
      address: "Chilenje South, Lusaka",
      phone: "+260 211 252 240",
      latitude: -15.4458,
      longitude: 28.3304,
      specialties: JSON.stringify(LEVEL1),
    },
  });
  const chipata = await prisma.facility.create({
    data: {
      code: "CHP",
      name: "Chipata First Level Hospital",
      type: "FIRST_LEVEL",
      district: "Lusaka",
      address: "Chipata Compound, Lusaka",
      phone: "+260 211 230 180",
      latitude: -15.4014,
      longitude: 28.2697,
      specialties: JSON.stringify(LEVEL1),
    },
  });
  const uth = await prisma.facility.create({
    data: {
      code: "UTH",
      name: "University Teaching Hospital",
      type: "TERTIARY",
      district: "Lusaka",
      address: "Nationalist Road, Ridgeway, Lusaka",
      phone: "+260 211 251 200",
      latitude: -15.4326,
      longitude: 28.3132,
      specialties: JSON.stringify(UTH),
    },
  });
  const dho = await prisma.facility.create({
    data: {
      code: "DHO",
      name: "Lusaka District Health Office",
      type: "DHO",
      district: "Lusaka",
      address: "Church Road, Lusaka",
      phone: "+260 211 253 040",
      latitude: -15.4167,
      longitude: 28.2833,
      specialties: JSON.stringify([]),
    },
  });

  const capacityPlan: Record<string, { beds: [number, number]; spec: number; q: number; icu: number }> = {
    Emergency: { beds: [4, 8], spec: 2, q: 9, icu: 0 },
    "OPD / Family Medicine": { beds: [0, 0], spec: 3, q: 18, icu: 0 },
    "Internal Medicine": { beds: [6, 16], spec: 1, q: 5, icu: 0 },
    Paediatrics: { beds: [5, 12], spec: 1, q: 7, icu: 0 },
    "Obstetrics & Gynaecology": { beds: [4, 14], spec: 2, q: 6, icu: 0 },
    Surgery: { beds: [3, 10], spec: 1, q: 4, icu: 0 },
    Orthopaedics: { beds: [2, 6], spec: 1, q: 3, icu: 0 },
    "Mental Health": { beds: [1, 4], spec: 1, q: 2, icu: 0 },
  };

  for (const facility of [kanyama, chilenje, chipata]) {
    const load = facility.code === "KNY" ? 1.3 : facility.code === "CHL" ? 0.9 : 1.0;
    for (const [specialty, plan] of Object.entries(capacityPlan)) {
      await prisma.capacity.create({
        data: {
          facilityId: facility.id,
          specialty,
          availableBeds: Math.max(0, Math.round(plan.beds[0] / load)),
          totalBeds: plan.beds[1],
          specialistsOnDuty: plan.spec,
          queueLength: Math.round(plan.q * load),
          icuBeds: 0,
        },
      });
    }
  }

  const uthPlan: Record<string, { beds: [number, number]; spec: number; q: number; icu: number }> = {
    Emergency: { beds: [6, 24], spec: 6, q: 28, icu: 0 },
    "OPD / Family Medicine": { beds: [0, 0], spec: 8, q: 40, icu: 0 },
    "Internal Medicine": { beds: [12, 48], spec: 5, q: 16, icu: 0 },
    Paediatrics: { beds: [10, 36], spec: 4, q: 14, icu: 0 },
    "Obstetrics & Gynaecology": { beds: [8, 40], spec: 5, q: 12, icu: 0 },
    Surgery: { beds: [7, 32], spec: 6, q: 11, icu: 0 },
    Orthopaedics: { beds: [5, 20], spec: 3, q: 9, icu: 0 },
    "Mental Health": { beds: [4, 16], spec: 2, q: 6, icu: 0 },
    ICU: { beds: [3, 12], spec: 4, q: 2, icu: 3 },
  };
  for (const [specialty, plan] of Object.entries(uthPlan)) {
    await prisma.capacity.create({
      data: {
        facilityId: uth.id,
        specialty,
        availableBeds: plan.beds[0],
        totalBeds: plan.beds[1],
        specialistsOnDuty: plan.spec,
        queueLength: plan.q,
        icuBeds: plan.icu,
      },
    });
  }

  const passwordHash = await bcrypt.hash("triage123", 10);
  const users = [
    { name: "Sr. Mwila Phiri", email: "nurse.kanyama@lusaka.dho.zm", role: "NURSE", facilityId: kanyama.id, phone: "+260971110001" },
    { name: "Sr. Thandiwe Zulu", email: "nurse.chilenje@lusaka.dho.zm", role: "NURSE", facilityId: chilenje.id, phone: "+260971110002" },
    { name: "Sr. Chanda Banda", email: "nurse.chipata@lusaka.dho.zm", role: "NURSE", facilityId: chipata.id, phone: "+260971110003" },
    { name: "Dr. Joseph Tembo", email: "clinician.kanyama@lusaka.dho.zm", role: "CLINICIAN", facilityId: kanyama.id, phone: "+260971110004" },
    { name: "Grace Mulenga", email: "coord.uth@lusaka.dho.zm", role: "COORDINATOR", facilityId: uth.id, phone: "+260971110005" },
    { name: "District Admin", email: "admin@lusaka.dho.zm", role: "ADMIN", facilityId: dho.id, phone: "+260971110006" },
  ];
  for (const u of users) {
    await prisma.user.create({ data: { ...u, passwordHash } });
  }

  const nurseKny = await prisma.user.findUniqueOrThrow({
    where: { email: "nurse.kanyama@lusaka.dho.zm" },
  });

  const patients = [
    { nrc: "142586/11/1", firstName: "Mutale", lastName: "Banda", sex: "FEMALE", ageYears: 28, phone: "+260977221001", nextOfKin: "James Banda", address: "Kanyama Site 5", pregnant: true },
    { nrc: "198332/10/1", firstName: "Patrick", lastName: "Zulu", sex: "MALE", ageYears: 54, phone: "+260977221002", nextOfKin: "Mary Zulu", address: "Chibolya" },
    { nrc: "221098/12/1", firstName: "Loveness", lastName: "Phiri", sex: "FEMALE", ageYears: 7, phone: "+260977221003", nextOfKin: "Esther Phiri", address: "Garden Compound" },
    { nrc: "176441/11/1", firstName: "Kennedy", lastName: "Mwansa", sex: "MALE", ageYears: 33, phone: "+260977221004", nextOfKin: "Ruth Mwansa", address: "Makeni" },
    { nrc: "155209/10/1", firstName: "Agness", lastName: "Tembo", sex: "FEMALE", ageYears: 41, phone: "+260977221005", nextOfKin: "Peter Tembo", address: "Chilenje South" },
  ];

  const createdPatients = [];
  for (const p of patients) {
    const { pregnant: _p, ...row } = p as typeof p & { pregnant?: boolean };
    createdPatients.push(
      await prisma.patient.create({
        data: { ...row, facilityId: kanyama.id },
      }),
    );
  }

  const encounter = await prisma.encounter.create({
    data: {
      patientId: createdPatients[1].id,
      facilityId: kanyama.id,
      nurseId: nurseKny.id,
      chiefComplaint: "Chest pain radiating to the left arm since dawn",
      vitalsJson: JSON.stringify({
        respiratoryRate: 24,
        heartRate: 112,
        systolicBp: 88,
        temperatureC: 36.8,
        spo2: 93,
        avpu: "A",
        mobility: "STRETCHER",
        trauma: false,
        painScore: 8,
      }),
      dangerSignsJson: JSON.stringify(["chest_pain", "shock"]),
      color: "RED",
      tewsTotal: 8,
      disposition: "STABILISE_AND_REFER",
      suggestedSpecialty: "Internal Medicine",
      requiresTertiary: true,
      rationaleJson: JSON.stringify([
        "TEWS score 8 → RED",
        "Discriminator: Cardiac chest pain",
        "Shock signs — stabilise then UTH",
      ]),
    },
  });

  await prisma.referral.create({
    data: {
      reference: "LDH-SEED01",
      encounterId: encounter.id,
      patientId: createdPatients[1].id,
      fromFacilityId: kanyama.id,
      toFacilityId: uth.id,
      specialty: "Internal Medicine",
      priority: "RED",
      status: "IN_TRANSIT",
      reason: "Suspected ACS with hypotension — UTH medical emergency",
      queuePosition: 1,
      appointmentAt: new Date(Date.now() + 20 * 60 * 1000),
      smsSentAt: new Date(),
    },
  });

  console.log("Seeded Lusaka District facilities, users, and sample caseload.");
  console.log("Login with any seeded email, password: triage123");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
