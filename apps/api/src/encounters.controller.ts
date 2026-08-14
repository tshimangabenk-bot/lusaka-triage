import { Body, Controller, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import {
  rankDestinations,
  runTriage,
  type FacilitySnapshot,
  type TriageInput,
} from "@lusaka-triage/shared";
import { PrismaService } from "./prisma.service";
import { AuthGuard, type JwtUser } from "./auth.guard";
import { serializeFacility } from "./facilities.controller";

class VitalsDto {
  @IsOptional() @IsNumber() respiratoryRate?: number;
  @IsOptional() @IsNumber() heartRate?: number;
  @IsOptional() @IsNumber() systolicBp?: number;
  @IsOptional() @IsNumber() temperatureC?: number;
  @IsOptional() @IsNumber() spo2?: number;
  @IsOptional() @IsIn(["A", "V", "P", "U"]) avpu?: "A" | "V" | "P" | "U";
  @IsOptional() @IsIn(["WALKING", "WITH_HELP", "STRETCHER"]) mobility?: "WALKING" | "WITH_HELP" | "STRETCHER";
  @IsOptional() @IsBoolean() trauma?: boolean;
  @IsOptional() @IsNumber() gcs?: number;
  @IsOptional() @IsNumber() painScore?: number;
}

class PreviewDto {
  @IsOptional() @IsString() patientId?: string;
  @IsInt() @Min(0) ageYears!: number;
  @IsIn(["FEMALE", "MALE", "OTHER"]) sex!: "FEMALE" | "MALE" | "OTHER";
  @IsOptional() @IsBoolean() pregnant?: boolean;
  @IsString() chiefComplaint!: string;
  @ValidateNested()
  @Type(() => VitalsDto)
  vitals!: VitalsDto;
  @IsArray()
  @IsString({ each: true })
  dangerSignIds!: string[];
}

class CreateEncounterDto extends PreviewDto {
  @IsString() patientId!: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() syncedOffline?: boolean;
}

@Controller("encounters")
@UseGuards(AuthGuard)
export class EncountersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query("facilityId") facilityId?: string) {
    return this.prisma.encounter.findMany({
      where: facilityId ? { facilityId } : undefined,
      include: {
        patient: true,
        facility: true,
        nurse: { select: { name: true, role: true } },
        referral: true,
      },
      orderBy: { createdAt: "desc" },
      take: 80,
    });
  }

  @Post("preview")
  async preview(@Body() body: PreviewDto, @Req() req: { user: JwtUser }) {
    const triage = runTriage(body as TriageInput);
    const snapshots = await this.snapshots();
    const origin = snapshots.find((f) => f.id === req.user.facilityId) ?? snapshots[0];
    const destinations = rankDestinations({ origin, facilities: snapshots, triage });
    return { triage, destinations };
  }

  @Post()
  async create(@Body() body: CreateEncounterDto, @Req() req: { user: JwtUser }) {
    const triage = runTriage(body as TriageInput);
    const encounter = await this.prisma.encounter.create({
      data: {
        patientId: body.patientId,
        facilityId: req.user.facilityId,
        nurseId: req.user.sub,
        chiefComplaint: body.chiefComplaint,
        vitalsJson: JSON.stringify(body.vitals),
        dangerSignsJson: JSON.stringify(body.dangerSignIds),
        color: triage.color,
        tewsTotal: triage.tews.total,
        disposition: triage.disposition,
        suggestedSpecialty: triage.suggestedSpecialty,
        requiresTertiary: triage.requiresTertiary,
        rationaleJson: JSON.stringify(triage.rationale),
        notes: body.notes ?? "",
        syncedOffline: Boolean(body.syncedOffline),
      },
      include: { patient: true, facility: true },
    });
    const snapshots = await this.snapshots();
    const origin = snapshots.find((f) => f.id === req.user.facilityId) ?? snapshots[0];
    const destinations = rankDestinations({ origin, facilities: snapshots, triage });
    return { encounter, triage, destinations };
  }

  private async snapshots(): Promise<FacilitySnapshot[]> {
    const facilities = await this.prisma.facility.findMany({ include: { capacities: true } });
    return facilities.map((f) => {
      const s = serializeFacility(f);
      return {
        id: s.id,
        code: s.code,
        name: s.name,
        type: s.type as FacilitySnapshot["type"],
        latitude: s.latitude,
        longitude: s.longitude,
        specialties: s.specialties,
        availableBeds: s.availableBeds,
        totalBeds: s.totalBeds,
        specialistsOnDuty: s.specialistsOnDuty,
        queueLength: s.queueLength,
        icuBeds: s.icuBeds,
      };
    });
  }
}
