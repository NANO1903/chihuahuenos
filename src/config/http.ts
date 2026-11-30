import {
  type ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import { V1Errors } from "../v1/core";
import { EmptyBodyDto } from "./request.dto";

export class V1ValidationPipe extends ValidationPipe {
  constructor() {
    super({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  }

  override async transform(value: unknown, metadata: ArgumentMetadata) {
    if (
      metadata.type === "body" &&
      metadata.metatype &&
      this.toValidate(metadata)
    ) {
      if (metadata.metatype === EmptyBodyDto && value == null) value = {};
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new BadRequestException();
    }
    return super.transform(value, metadata);
  }
}

export function configureHttp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  app.enableCors({
    origin: config.getOrThrow<string[]>("CORS_ORIGINS"),
    credentials: true,
    exposedHeaders: ["X-CSRF-Token", "Idempotent-Replayed"],
  });
  app.use("/v1", (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.useBodyParser("json", { limit: "512kb" });
  app.use(cookieParser());
  app.useGlobalFilters(app.get(V1Errors));
  app.useGlobalPipes(new V1ValidationPipe());
}
