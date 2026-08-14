import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { IsEmail, IsString, MinLength } from "class-validator";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "./prisma.service";
import { AuthGuard, type JwtUser } from "./auth.guard";

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(4)
  password!: string;
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  @Post("login")
  async login(@Body() body: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
      include: { facility: true },
    });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new UnauthorizedException("Wrong email or password");
    }
    const token = await this.jwt.signAsync({
      sub: user.id,
      name: user.name,
      role: user.role,
      facilityId: user.facilityId,
      email: user.email,
    });
    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        facility: user.facility,
      },
    };
  }

  @UseGuards(AuthGuard)
  @Get("me")
  async me(@Req() req: { user: JwtUser }) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: req.user.sub },
      include: { facility: true },
    });
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      facility: user.facility,
    };
  }
}
