import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

export const SESSION_COOKIE = "chihuahuenos_session";

export interface RequestContext {
  readonly origin?: string;
  readonly sessionToken?: string;
  readonly csrfToken?: string;
  readonly idempotencyKey?: string;
}

export const V1Request = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestContext => {
    const request = context.switchToHttp().getRequest<Request>();
    const cookie: unknown = request.cookies?.[SESSION_COOKIE];
    return {
      origin: request.get("Origin"),
      sessionToken: typeof cookie === "string" ? cookie : undefined,
      csrfToken: request.get("X-CSRF-Token"),
      idempotencyKey: request.get("Idempotency-Key"),
    };
  },
);
