import {
  V1Request,
  type RequestContext,
  SESSION_COOKIE,
} from "../config/request-context";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { AccountsService } from "./accounts.service";
import {
  ChangePasswordDto,
  LoginDto,
  UpdateProfileDto,
} from "./dto/accounts.dto";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== "false",
    sameSite: "lax" as const,
    path: "/v1",
  };
}

@Controller("v1")
export class AccountController {
  constructor(private readonly service: AccountsService) {}
  private setSession(
    res: Response,
    result: { token: string; expires: Date; csrf: string },
  ) {
    res.cookie(SESSION_COOKIE, result.token, {
      ...cookieOptions(),
      expires: result.expires,
    });
    res.setHeader("X-CSRF-Token", result.csrf);
  }
  @Post("session")
  @HttpCode(200)
  async login(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Body() body: LoginDto,
  ) {
    const result = await this.service.login(req, body);
    this.setSession(res, result);
    return result.body;
  }

  @Put("session/password")
  async change(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Body() body: ChangePasswordDto,
  ) {
    const result = await this.service.change(req, body);
    this.setSession(res, result);
    return result.body;
  }

  @Delete("session")
  @HttpCode(204)
  async logout(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.service.logout(req);
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get("me")
  async me(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    const body = await this.service.me(req);
    res.setHeader("X-CSRF-Token", this.service.csrf(req.sessionToken!));
    return body;
  }

  @Patch("me/profile")
  async profile(
    @V1Request() req: RequestContext,
    @Body() body: UpdateProfileDto,
  ) {
    return this.service.profile(req, body);
  }

  @Delete("me")
  @HttpCode(204)
  async remove(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.service.remove(req);
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }
}
