import { Body, Controller, Get, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";
import { ChangePasswordDto, LoginDto, RequestPasswordResetDto, ResetPasswordDto } from "./auth.dto";
import { AuthService } from "./auth.service";
import { SameOriginGuard } from "./same-origin.guard";
import { SessionGuard, type StaffRequest } from "./session.guard";

@ApiTags("staff authentication")
@Controller("staff/auth")
@UseGuards(SameOriginGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService
  ) {}

  @Post("login")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Create a revocable staff session" })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(body);
    response.cookie(this.cookieName, result.token, {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "strict",
      path: "/",
      expires: result.expiresAt,
    });
    return { user: result.user, expiresAt: result.expiresAt.toISOString() };
  }

  @Post("logout")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "Revoke the current staff session" })
  async logout(@Req() request: StaffRequest, @Res({ passthrough: true }) response: Response) {
    await this.authService.logout(request.cookies?.[this.cookieName], request.staffUser.id);
    response.clearCookie(this.cookieName, {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "strict",
      path: "/",
    });
    return { status: "signed_out" };
  }

  @Get("me")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "Get the current redacted staff profile" })
  me(@Req() request: StaffRequest) {
    return this.authService.presentUser(request.staffUser);
  }

  @Get("session")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "Get the current dashboard session" })
  session(@Req() request: StaffRequest) {
    return { user: this.authService.presentUser(request.staffUser) };
  }

  @Post("password-reset/request")
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: "Request a generic password recovery response" })
  async requestReset(@Body() body: RequestPasswordResetDto) {
    await this.authService.requestPasswordReset(body.email);
    return { status: "accepted" };
  }

  @Post("password-reset/complete")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Use a single-use password recovery token" })
  async resetPassword(@Body() body: ResetPasswordDto) {
    await this.authService.resetPassword(body);
    return { status: "password_updated" };
  }

  @Post("password/change")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "Change the current staff password and revoke every session" })
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Req() request: StaffRequest,
    @Res({ passthrough: true }) response: Response
  ) {
    await this.authService.changePassword(
      request.staffUser.id,
      body,
      String(request.res?.locals.requestId ?? "") || null
    );
    response.clearCookie(this.cookieName, {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "strict",
      path: "/",
    });
    return { status: "password_updated", reauthenticationRequired: true };
  }

  private get cookieName(): string {
    return this.config.getOrThrow<string>("SESSION_COOKIE_NAME");
  }
}
