import { ValidationPipe } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import { V1Errors } from "../v1/core";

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
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
