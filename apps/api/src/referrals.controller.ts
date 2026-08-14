import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { buildSmsReminder } from "@lusaka-triage/shared";
import { PrismaService } from "./prisma.service";
import { AuthGuard } from "./auth.guard";
import { SmsService } from "./sms.service";

class CreateReferralDto {
  @IsString() encounterId!: string;
  @IsString() toFacilityId!: string;
  @IsOptional() @IsString() reason?: string;
}

class UpdateReferralDto {
  @IsString() status!: string;
}

@Controller("referrals")
@UseGuards(AuthGuard)
export class ReferralsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  @Get()
  async list(
    @Query("facilityId") facilityId?: string,
    @Query("direction") direction?: "in" | "out",
    @Query("status") status?: string,
  ) {
    return this.prisma.referral.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(facilityId && direction === "out" ? { fromFacilityId: facilityId } : {}),
        ...(facilityId && direction === "in" ? { toFacilityId: facilityId } : {}),
        ...(facilityId && !direction
          ? { OR: [{ fromFacilityId: facilityId }, { toFacilityId: facilityId }] }
          : {}),
      },
      include: {
        patient: true,
        fromFacility: true,
        toFacility: true,
        encounter: true,
      },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });
  }

  @Post()
  async create(@Body() body: CreateReferralDto) {
    const encounter = await this.prisma.encounter.findUniqueOrThrow({
      where: { id: body.encounterId },
      include: { patient: true, facility: true, referral: true },
    });
    if (encounter.referral) return this.full(encounter.referral.id);

    const pending = await this.prisma.referral.count({
      where: { toFacilityId: body.toFacilityId, status: { in: ["PENDING", "ACCEPTED"] } },
    });
    const appointmentAt = new Date(Date.now() + Math.max(1, pending) * 12 * 60 * 1000);
    const reference = `LDH-${Date.now().toString(36).toUpperCase()}`;
    const priority = encounter.color;

    const referral = await this.prisma.referral.create({
      data: {
        reference,
        encounterId: encounter.id,
        patientId: encounter.patientId,
        fromFacilityId: encounter.facilityId,
        toFacilityId: body.toFacilityId,
        specialty: encounter.suggestedSpecialty,
        priority,
        status: "PENDING",
        reason: body.reason ?? encounter.chiefComplaint,
        queuePosition: pending + 1,
        appointmentAt,
      },
    });

    await this.prisma.capacity.updateMany({
      where: { facilityId: body.toFacilityId, specialty: encounter.suggestedSpecialty },
      data: { queueLength: { increment: 1 } },
    });

    const dest = await this.prisma.facility.findUniqueOrThrow({
      where: { id: body.toFacilityId },
    });
    await this.sms.send({
      to: encounter.patient.phone,
      referralId: referral.id,
      body: buildSmsReminder({
        patientFirstName: encounter.patient.firstName,
        facilityName: dest.name,
        when: appointmentAt,
        color: encounter.color,
        reference,
      }),
    });
    await this.prisma.referral.update({
      where: { id: referral.id },
      data: { smsSentAt: new Date() },
    });

    return this.full(referral.id);
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body() body: UpdateReferralDto) {
    await this.prisma.referral.update({ where: { id }, data: { status: body.status } });
    return this.full(id);
  }

  @Post(":id/sms")
  async resend(@Param("id") id: string) {
    const referral = await this.full(id);
    await this.sms.send({
      to: referral.patient.phone,
      referralId: id,
      body: buildSmsReminder({
        patientFirstName: referral.patient.firstName,
        facilityName: referral.toFacility.name,
        when: referral.appointmentAt ?? new Date(),
        color: referral.priority,
        reference: referral.reference,
      }),
    });
    await this.prisma.referral.update({
      where: { id },
      data: { smsSentAt: new Date() },
    });
    return this.full(id);
  }

  private full(id: string) {
    return this.prisma.referral.findUniqueOrThrow({
      where: { id },
      include: {
        patient: true,
        fromFacility: true,
        toFacility: true,
        encounter: true,
        smsLogs: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });
  }
}
