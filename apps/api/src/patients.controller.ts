import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { IsInt, IsString, Min, MinLength } from "class-validator";
import { PrismaService } from "./prisma.service";
import { AuthGuard, type JwtUser } from "./auth.guard";
import { Req } from "@nestjs/common";

class CreatePatientDto {
  @IsString()
  @MinLength(5)
  nrc!: string;

  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsString()
  sex!: string;

  @IsInt()
  @Min(0)
  ageYears!: number;

  @IsString()
  phone!: string;

  @IsString()
  nextOfKin!: string;

  @IsString()
  address!: string;
}

@Controller("patients")
@UseGuards(AuthGuard)
export class PatientsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async search(@Query("q") q?: string) {
    const query = (q ?? "").trim();
    if (!query) {
      return this.prisma.patient.findMany({ take: 40, orderBy: { createdAt: "desc" } });
    }
    return this.prisma.patient.findMany({
      where: {
        OR: [
          { nrc: { contains: query } },
          { firstName: { contains: query } },
          { lastName: { contains: query } },
          { phone: { contains: query } },
        ],
      },
      take: 40,
      orderBy: { lastName: "asc" },
    });
  }

  @Post()
  async create(@Body() body: CreatePatientDto, @Req() req: { user: JwtUser }) {
    const existing = await this.prisma.patient.findUnique({ where: { nrc: body.nrc } });
    if (existing) return existing;
    return this.prisma.patient.create({
      data: {
        ...body,
        nrc: body.nrc.trim(),
        facilityId: req.user.facilityId,
      },
    });
  }
}
