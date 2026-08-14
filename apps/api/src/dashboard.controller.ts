import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { PrismaService } from "./prisma.service";
import { AuthGuard } from "./auth.guard";

@Controller("dashboard")
@UseGuards(AuthGuard)
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("stats")
  async stats(@Query("facilityId") facilityId?: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const whereEnc = {
      createdAt: { gte: today },
      ...(facilityId ? { facilityId } : {}),
    };
    const [encounters, byColor, inbound, outbound, pending] = await Promise.all([
      this.prisma.encounter.count({ where: whereEnc }),
      this.prisma.encounter.groupBy({
        by: ["color"],
        where: whereEnc,
        _count: true,
      }),
      this.prisma.referral.count({
        where: {
          createdAt: { gte: today },
          ...(facilityId ? { toFacilityId: facilityId } : {}),
        },
      }),
      this.prisma.referral.count({
        where: {
          createdAt: { gte: today },
          ...(facilityId ? { fromFacilityId: facilityId } : {}),
        },
      }),
      this.prisma.referral.count({
        where: {
          status: { in: ["PENDING", "ACCEPTED", "IN_TRANSIT"] },
          ...(facilityId
            ? { OR: [{ fromFacilityId: facilityId }, { toFacilityId: facilityId }] }
            : {}),
        },
      }),
    ]);
    const colors = Object.fromEntries(byColor.map((c) => [c.color, c._count]));
    return { encounters, colors, inbound, outbound, pending };
  }
}
