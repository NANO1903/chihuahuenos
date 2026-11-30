import { V1Request, type RequestContext } from "../config/request-context";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { EmptyBodyDto, PageQueryDto } from "../config/request.dto";
import { type Upload, multipartLimits } from "../storage/storage.service";
import {
  RegistrationDto,
  ReviewIdentityDto,
  ReviewListDto,
} from "./dto/identity.dto";
import { IdentityService } from "./identity.service";
@Controller("v1")
export class IdentityController {
  constructor(private readonly service: IdentityService) {}
  private send(
    res: Response,
    result: { buffer: Buffer; mime: string; extension: string },
    name: string,
  ) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", result.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${name}.${result.extension}"`,
    );
    res.send(result.buffer);
  }
  @Post("registrations")
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("files", { limits: multipartLimits }))
  async register(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Body() body: RegistrationDto,
    @UploadedFile() upload: Upload,
  ) {
    const result = await this.service.register(req, body, upload);
    if (result.replayed) res.setHeader("Idempotent-Replayed", "true");
    return result.body;
  }

  @Get("me/identity-submissions")
  async history(@V1Request() req: RequestContext, @Query() q: PageQueryDto) {
    return this.service.history(req, q);
  }

  @Post("me/identity-submissions")
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("files", { limits: multipartLimits }))
  async correct(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Body() body: EmptyBodyDto,
    @UploadedFile() upload: Upload,
  ) {
    const result = await this.service.correct(req, body, upload);
    if (result.replayed) res.setHeader("Idempotent-Replayed", "true");
    return result.body;
  }

  @Get("admin/identity-submissions")
  async directory(@V1Request() req: RequestContext, @Query() q: ReviewListDto) {
    return this.service.directory(req, q);
  }

  @Post("admin/identity-submissions/:id/claim")
  async claim(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Body() body: EmptyBodyDto,
  ) {
    return this.service.claim(req, raw, body);
  }

  @Get("admin/identity-submissions/:id/claims/:claim/files/:file")
  async download(
    @V1Request() req: RequestContext,
    @Res() res: Response,
    @Param("id") raw: string,
    @Param("claim") rawClaim: string,
    @Param("file") rawFile: string,
  ) {
    this.send(
      res,
      await this.service.download(req, raw, rawClaim, rawFile),
      "identity",
    );
  }

  @Post("admin/identity-submissions/:id/review")
  async review(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Param("id") raw: string,
    @Body() body: ReviewIdentityDto,
  ) {
    const result = await this.service.review(req, raw, body);
    res.status(result.replayed ? 200 : 201);
    return result.body;
  }

  @Get("me/profile/picture")
  async picture(@V1Request() req: RequestContext, @Res() res: Response) {
    this.send(res, await this.service.picture(req), "profile");
  }

  @Put("me/profile/picture")
  @UseInterceptors(
    FileInterceptor("picture", { limits: { ...multipartLimits, fields: 0 } }),
  )
  async replacePicture(
    @V1Request() req: RequestContext,
    @Body() body: EmptyBodyDto,
    @UploadedFile() upload: Upload,
  ) {
    return this.service.replacePicture(req, body, upload);
  }
}
