import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PrismaService } from "./prisma.service";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { FacilitiesController } from "./facilities.controller";
import { PatientsController } from "./patients.controller";
import { EncountersController } from "./encounters.controller";
import { ReferralsController } from "./referrals.controller";
import { SmsService } from "./sms.service";
import { DashboardController } from "./dashboard.controller";
import { HealthController } from "./health.controller";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ["../../.env", ".env"] }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? "change-me-in-production",
      signOptions: { expiresIn: "12h" },
    }),
  ],
  controllers: [
    AuthController,
    FacilitiesController,
    PatientsController,
    EncountersController,
    ReferralsController,
    DashboardController,
    HealthController,
  ],
  providers: [PrismaService, AuthGuard, SmsService],
})
export class AppModule {}
