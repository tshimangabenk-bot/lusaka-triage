import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Injectable()
export class SmsService {
  constructor(private readonly prisma: PrismaService) {}

  async send(opts: { to: string; body: string; referralId?: string }) {
    const username = process.env.AFRICASTALKING_USERNAME;
    const apiKey = process.env.AFRICASTALKING_API_KEY;
    let provider = "log";
    let status = "QUEUED";

    if (username && apiKey) {
      provider = "africastalking";
      try {
        const params = new URLSearchParams({
          username,
          to: opts.to,
          message: opts.body,
          from: process.env.AFRICASTALKING_FROM ?? "LUSAKA-DHO",
        });
        const res = await fetch("https://api.africastalking.com/version1/messaging", {
          method: "POST",
          headers: {
            apiKey,
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params,
        });
        status = res.ok ? "SENT" : "FAILED";
      } catch {
        status = "FAILED";
      }
    } else {
      status = "LOGGED";
      console.log(`[SMS:${opts.to}] ${opts.body}`);
    }

    return this.prisma.smsLog.create({
      data: {
        referralId: opts.referralId,
        to: opts.to,
        body: opts.body,
        provider,
        status,
      },
    });
  }
}
