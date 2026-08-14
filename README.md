# Lusaka Triage & Referral

Smart patient triage and clinic referral orchestration for the **Lusaka District Health System**. Nurses at first-level hospitals (Kanyama, Chilenje, Chipata) run a SATS/TEWS-style protocol on a tablet, then the platform ranks where the patient should go using live beds, specialists, and queue pressure — so routine cases stop flooding the University Teaching Hospital.

## What it does

- **Digital triage decision-support** for nurses (TEWS vitals + danger-sign discriminators)
- **Dynamic referral ranking** across first-level hospitals and UTH
- **Live bed / specialist / queue status** that coordinators can update
- **SMS appointment reminders** via Africa's Talking (or a local log in demo mode)
- **PWA + offline protocol** so a nurse can still colour-code a patient when the clinic network drops

## Quick start

You need Node.js 20+. Docker is optional (this repo runs locally on SQLite so you can demo without Postgres).

```bash
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Account | Role | Password |
|---|---|---|
| `nurse.kanyama@lusaka.dho.zm` | Nurse, Kanyama First Level | `triage123` |
| `nurse.chilenje@lusaka.dho.zm` | Nurse, Chilenje First Level | `triage123` |
| `nurse.chipata@lusaka.dho.zm` | Nurse, Chipata First Level | `triage123` |
| `coord.uth@lusaka.dho.zm` | Referral coordinator, UTH | `triage123` |
| `admin@lusaka.dho.zm` | Lusaka District Health Office | `triage123` |

Try this path: sign in as the Kanyama nurse → **Triage** → search `Zulu` → enter chest pain vitals and tick **Cardiac chest pain** + **Shock** → **Create referral + SMS**. Patrick should be routed toward UTH, not another congested OPD.

## Architecture

```
apps/web          Next.js PWA (nurse / coordinator UI)
apps/api          NestJS REST API
packages/shared   Triage protocol + referral scoring (runs on device and server)
```

Local demo uses SQLite (`apps/api/prisma/dev.db`). Production target is PostgreSQL — set `DATABASE_URL` to a Postgres URL, change `provider` in `apps/api/prisma/schema.prisma` to `postgresql`, then `npx prisma db push`. `docker-compose.yml` starts Postgres 16 when Docker is available.

SMS: leave `AFRICASTALKING_USERNAME` / `AFRICASTALKING_API_KEY` blank to log messages in the API console and `SmsLog` table. Fill them in to send through Africa's Talking.

## Clinical protocol

The Lusaka District Triage Scale is adapted from the South African Triage Scale (SATS) Triage Early Warning Score:

| Colour | Target | Meaning |
|---|---|---|
| RED | Immediate | Emergency — stabilise, then refer if tertiary care is required |
| ORANGE | 10 minutes | Very urgent |
| YELLOW | 60 minutes | Urgent — do not dump into routine OPD |
| GREEN | 4 hours | Treat at originating facility where possible |

Referral scoring prefers first-level hospitals when they have the specialty and beds, and only promotes UTH for tertiary discriminators (airway, major trauma, ACS, stroke, eclampsia, ICU).
