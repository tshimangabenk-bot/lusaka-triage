import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { IsInt, IsOptional, IsString, Min } from "class-validator";
import { PrismaService } from "./prisma.service";
import { AuthGuard } from "./auth.guard";

class UpdateCapacityDto {
  @IsString()
  specialty!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  availableBeds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalBeds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  specialistsOnDuty?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  queueLength?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  icuBeds?: number;
}

@Controller("facilities")
@UseGuards(AuthGuard)
export class FacilitiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const facilities = await this.prisma.facility.findMany({
      include: { capacities: true },
      orderBy: { name: "asc" },
    });
    return facilities.map(serializeFacility);
  }

  @Get(":id")
  async one(@Param("id") id: string) {
    const facility = await this.prisma.facility.findUniqueOrThrow({
      where: { id },
      include: { capacities: true },
    });
    return serializeFacility(facility);
  }

  @Patch(":id/capacity")
  async updateCapacity(@Param("id") id: string, @Body() body: UpdateCapacityDto) {
    const row = await this.prisma.capacity.upsert({
      where: { facilityId_specialty: { facilityId: id, specialty: body.specialty } },
      create: {
        facilityId: id,
        specialty: body.specialty,
        availableBeds: body.availableBeds ?? 0,
        totalBeds: body.totalBeds ?? 0,
        specialistsOnDuty: body.specialistsOnDuty ?? 0,
        queueLength: body.queueLength ?? 0,
        icuBeds: body.icuBeds ?? 0,
      },
      update: {
        ...(body.availableBeds != null ? { availableBeds: body.availableBeds } : {}),
        ...(body.totalBeds != null ? { totalBeds: body.totalBeds } : {}),
        ...(body.specialistsOnDuty != null
          ? { specialistsOnDuty: body.specialistsOnDuty }
          : {}),
        ...(body.queueLength != null ? { queueLength: body.queueLength } : {}),
        ...(body.icuBeds != null ? { icuBeds: body.icuBeds } : {}),
      },
    });
    return row;
  }
}

export function serializeFacility(facility: {
  id: string;
  code: string;
  name: string;
  type: string;
  district: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  specialties: string;
  capacities: {
    specialty: string;
    availableBeds: number;
    totalBeds: number;
    specialistsOnDuty: number;
    queueLength: number;
    icuBeds: number;
    updatedAt: Date;
  }[];
}) {
  const totals = facility.capacities.reduce(
    (acc, c) => {
      acc.availableBeds += c.availableBeds;
      acc.totalBeds += c.totalBeds;
      acc.specialistsOnDuty += c.specialistsOnDuty;
      acc.queueLength += c.queueLength;
      acc.icuBeds += c.icuBeds;
      return acc;
    },
    { availableBeds: 0, totalBeds: 0, specialistsOnDuty: 0, queueLength: 0, icuBeds: 0 },
  );
  return {
    ...facility,
    specialties: JSON.parse(facility.specialties) as string[],
    ...totals,
  };
}
