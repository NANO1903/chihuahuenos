import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Injectable,
  OnModuleInit,
} from "@nestjs/common";
import { BaseExceptionFilter, HttpAdapterHost } from "@nestjs/core";
import type { Request, Response } from "express";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";
import type { RequestContext } from "../config/request-context";
import { type PageQueryDto } from "../config/request.dto";
import { AuditEntity, CommandRecordEntity } from "../database/entities";

export type Input = Record<string, unknown>;
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details?: Input,
  ) {
    super(code.replaceAll("_", " ").toLowerCase());
  }
}
export function fail(status: number, code: string, details?: Input): never {
  throw new ApiError(status, code, details);
}
export function found<T>(row: T): NonNullable<T> {
  return row ?? fail(404, "NOT_FOUND");
}
export function fields(
  input: unknown,
  allowed: string[],
): asserts input is Input {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !allowed.includes(key))
  ) {
    fail(400, "VALIDATION_ERROR");
  }
}
export function string(value: unknown, max = 200) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > max ||
    value.includes("\u0000")
  )
    fail(400, "VALIDATION_ERROR");
  return value.trim();
}
export function email(value: unknown) {
  const normalized = string(value, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))
    fail(400, "VALIDATION_ERROR");
  return normalized;
}
export function password(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length < 12 ||
    Buffer.byteLength(value) > 72 ||
    value.includes("\u0000")
  )
    fail(400, "VALIDATION_ERROR");
  return value;
}
export function integer(value: unknown, max = 2147483647) {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  )
    fail(400, "VALIDATION_ERROR");
  return value;
}
export function uuid(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    fail(400, "VALIDATION_ERROR");
  return value.toLowerCase();
}
export function choice<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T {
  if (!allowed.includes(value as T)) fail(400, "VALIDATION_ERROR");
  return value as T;
}
export function sha(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}
export function sign(secret: string, value: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}
export function equal(left: string, right: string) {
  const a = Buffer.from(left),
    b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function key(context: RequestContext) {
  const value = context.idempotencyKey;
  if (!value || !/^[!-~]{1,128}$/.test(value)) fail(400, "VALIDATION_ERROR");
  return value;
}
export async function rows<T = any>(
  db: EntityManager,
  sql: string,
  args: unknown[] = [],
): Promise<T[]> {
  const result = await db.query(sql, args);
  return Array.isArray(result[0]) ? result[0] : result;
}
export async function one<T = any>(
  db: EntityManager,
  sql: string,
  args: unknown[] = [],
): Promise<T | undefined> {
  return (await rows<T>(db, sql, args))[0];
}
export async function now(db: EntityManager): Promise<Date> {
  return (await one<{ now: Date }>(
    db,
    "SELECT date_trunc('milliseconds',clock_timestamp()) AS now",
  ))!.now;
}
export async function lock(
  db: EntityManager,
  resource: string,
  shared = false,
) {
  await rows(
    db,
    `SELECT pg_advisory_xact_lock${shared ? "_shared" : ""}(hashtextextended($1,0))`,
    [resource],
  );
}
export async function audit(
  db: EntityManager,
  actor: string,
  resource: string,
  action: string,
) {
  await db
    .getRepository(AuditEntity)
    .insert({ actor_id: actor, resource_id: resource, action: action });
}
export interface Command {
  namespace: string;
  operation: string;
  key: string;
  fingerprint: string;
}
export function command(
  namespace: string,
  operation: string,
  commandKey: string,
  input: unknown,
): Command {
  return {
    namespace,
    operation,
    key: commandKey,
    fingerprint: sha(JSON.stringify(input)),
  };
}
export async function replay(db: EntityManager, c: Command) {
  await lock(db, JSON.stringify(["command", c.namespace, c.operation, c.key]));
  const row = await db
    .getRepository(CommandRecordEntity)
    .createQueryBuilder("record")
    .select("record.fingerprint", "fingerprint")
    .addSelect("record.result_id", "result_id")
    .where("namespace=:p1 AND operation=:p2 AND key=:p3", {
      p1: c.namespace,
      p2: c.operation,
      p3: c.key,
    })
    .getRawOne<
      Pick<CommandRecordEntity, "fingerprint"> &
        Pick<CommandRecordEntity, "result_id">
    >();
  if (row && !equal(row.fingerprint, c.fingerprint))
    fail(409, "IDEMPOTENCY_KEY_REUSED");
  return row?.result_id as string | undefined;
}
export async function remember(db: EntityManager, c: Command, id: string) {
  await db.getRepository(CommandRecordEntity).insert({ ...c, result_id: id });
}

@Injectable()
export class Core implements OnModuleInit {
  constructor(readonly db: DataSource) {}

  async onModuleInit() {
    const runner = this.db.createQueryRunner();
    try {
      await runner.connect();
      await runner.query(
        "SELECT pg_advisory_lock(hashtextextended('chihuahuenos-v1-migrations',0))",
      );
      await this.db.runMigrations();
    } finally {
      try {
        await runner.query(
          "SELECT pg_advisory_unlock(hashtextextended('chihuahuenos-v1-migrations',0))",
        );
      } finally {
        await runner.release();
      }
    }
  }

  async data(data: unknown, db = this.db.manager) {
    return { data, serverNow: await now(db) };
  }

  page(query: PageQueryDto, scope: string, filters: Input = {}) {
    const limit = query.limit ?? 20;
    const fingerprint = sha(JSON.stringify([scope, filters]));
    const secret = process.env.JWT_SECRET!;
    let after: string | null = null;
    if (query.cursor !== undefined) {
      if (typeof query.cursor !== "string" || query.cursor.length > 160)
        fail(400, "INVALID_CURSOR");
      const [id, signature, ...extra] = query.cursor.split(".");
      if (
        !signature ||
        extra.length ||
        !equal(signature, sign(secret, `cursor:${fingerprint}:${id}`))
      )
        fail(400, "INVALID_CURSOR");
      after = id;
    }
    return {
      after,
      limit,
      cursor: (id: string) =>
        `${id}.${sign(secret, `cursor:${fingerprint}:${id}`)}`,
    };
  }

  async list<T>(
    items: T[],
    page: ReturnType<Core["page"]>,
    id: (item: T) => string,
    db = this.db.manager,
  ) {
    const visible = items.slice(0, page.limit);
    return {
      items: visible,
      nextCursor:
        items.length > page.limit ? page.cursor(id(visible.at(-1)!)) : null,
      serverNow: await now(db),
    };
  }
}

@Catch()
@Injectable()
export class V1Errors implements ExceptionFilter {
  constructor(
    private readonly core: Core,
    private readonly adapter: HttpAdapterHost,
  ) {}
  async catch(error: any, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    if (!/^\/v1(?:\/|\?|$)/.test(request.originalUrl)) {
      new BaseExceptionFilter(this.adapter.httpAdapter).catch(error, host);
      return;
    }
    const response = http.getResponse<Response>();
    if (response.headersSent) return;
    const dbCode = error?.driverError?.code;
    let safe: ApiError;
    if (error instanceof ApiError) safe = error;
    else if (
      error instanceof HttpException ||
      error?.type === "entity.parse.failed" ||
      error?.type === "entity.too.large"
    ) {
      const status =
        error instanceof HttpException
          ? error.getStatus()
          : error.type === "entity.too.large"
            ? 413
            : 400;
      safe = new ApiError(
        status,
        status === 413
          ? "FILE_TOO_LARGE"
          : status === 404
            ? "NOT_FOUND"
            : status >= 500
              ? "INTERNAL_ERROR"
              : "VALIDATION_ERROR",
      );
    } else if (["40001", "40P01", "55P03", "57014"].includes(dbCode))
      safe = new ApiError(503, "RETRYABLE_TRANSACTION_FAILURE");
    else if (dbCode === "23505") safe = new ApiError(409, "DUPLICATE_RESOURCE");
    else if (
      ["23503", "23514", "22007", "22008", "22P02", "22003"].includes(dbCode)
    )
      safe = new ApiError(400, "VALIDATION_ERROR");
    else safe = new ApiError(500, "INTERNAL_ERROR");
    const serverNow = await now(this.core.db.manager).catch(() => null);
    response.setHeader("Cache-Control", "no-store");
    response.status(safe.status).json({
      error: {
        code: safe.code,
        message: safe.message,
        ...(safe.details ? { details: safe.details } : {}),
      },
      serverNow,
    });
  }
}
