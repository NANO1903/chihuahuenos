import { randomBytes } from "node:crypto";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcrypt";
import type { Response } from "express";
import { EntityManager } from "typeorm";
import {
  type ApiRequest,
  type Input,
  Core,
  audit,
  choice,
  email,
  equal,
  fail,
  fields,
  found,
  integer,
  lock,
  now,
  one,
  password,
  rows,
  sha,
  sign,
  string,
  uuid,
} from "./core";

const COOKIE = "chihuahuenos_session";
const ROLES = ["Employee", "Admin"] as const;
const STAFF_STATUS = ["pending_activation", "active", "removed"] as const;
const DUMMY_HASH =
  "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxUQzTuh5N02Fga6rsYUEO8vG8W";
export type Actor = {
  id: string;
  digest: string;
  staff_id: string | null;
  role: (typeof ROLES)[number] | null;
  restricted: boolean;
};

@Injectable()
export class Accounts {
  constructor(
    private readonly core: Core,
    private readonly config: ConfigService,
  ) {}

  origin(req: ApiRequest) {
    if (
      !this.config
        .getOrThrow<string[]>("CORS_ORIGINS")
        .includes(req.get("Origin") ?? "")
    )
      fail(403, "CSRF_REJECTED");
  }
  private csrf(token: string) {
    return sign(this.config.getOrThrow("JWT_SECRET"), "csrf:" + token);
  }
  private cookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE !== "false",
      sameSite: "lax" as const,
      path: "/v1",
    };
  }
  clear(res: Response) {
    res.clearCookie(COOKIE, this.cookieOptions());
  }
  private set(res: Response, token: string, expires: Date) {
    res.cookie(COOKIE, token, { ...this.cookieOptions(), expires });
    res.setHeader("X-CSRF-Token", this.csrf(token));
  }
  async actor(
    db: EntityManager,
    req: ApiRequest,
    options: {
      staff?: "employee" | "admin";
      exclusive?: boolean;
      write?: boolean;
      restricted?: boolean;
      customer?: boolean;
      lockAccount?: boolean;
    } = {},
  ): Promise<Actor> {
    if (options.write) this.origin(req);
    const token = req.cookies?.[COOKIE];
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token))
      fail(401, "AUTHENTICATION_REQUIRED");
    if (
      options.write &&
      !equal(req.get("X-CSRF-Token") ?? "", this.csrf(token))
    )
      fail(403, "CSRF_REJECTED");
    if (options.staff || options.exclusive)
      await lock(db, "staff-authority", !options.exclusive);
    const digest = sha(token);
    const actor = await one<Actor>(
      db,
      `SELECT a.id,s.token_digest AS digest,f.id AS staff_id,
      CASE WHEN f.status='active' THEN f.role END AS role,a.temporary_until IS NOT NULL AS restricted
      FROM v1.sessions s JOIN v1.accounts a ON a.id=s.account_id LEFT JOIN v1.staff f ON f.account_id=a.id
      WHERE s.token_digest=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp() AND a.deleted_at IS NULL
      AND (a.temporary_until IS NULL OR a.temporary_until>clock_timestamp())
      AND (f.id IS NULL OR f.status='active') ${options.lockAccount ? "FOR UPDATE OF a" : ""}`,
      [digest],
    );
    if (!actor) fail(401, "AUTHENTICATION_REQUIRED");
    if (actor.restricted && !options.restricted)
      fail(403, "PASSWORD_CHANGE_REQUIRED");
    if (
      (options.customer && actor.staff_id) ||
      (options.staff && !actor.role) ||
      (options.staff === "admin" && actor.role !== "Admin")
    )
      fail(403, "FORBIDDEN");
    return actor;
  }
  exposeCsrf(req: ApiRequest, res: Response) {
    res.setHeader("X-CSRF-Token", this.csrf(req.cookies[COOKIE]));
  }

  async projection(db: EntityManager, id: string) {
    return found(
      await one(
        db,
        `SELECT a.id,coalesce(f.full_name,a.full_name) AS "fullName",a.email,
      CASE WHEN f.role='Admin' THEN ARRAY['Admin','Employee'] WHEN f.role='Employee' THEN ARRAY['Employee'] ELSE ARRAY['Client'] END AS roles,
      coalesce((SELECT status FROM v1.submissions s WHERE s.applicant_id=a.id ORDER BY attempt_expires_at DESC,id DESC LIMIT 1),'unsubmitted') AS "identityStatus",
      a.home_address AS "homeAddress",a.phone_number AS "phoneNumber",a.picture_id AS "pictureId",
      a.temporary_until IS NOT NULL AS "passwordChangeRequired"
      FROM v1.accounts a LEFT JOIN v1.staff f ON f.account_id=a.id AND f.status='active' WHERE a.id=$1 AND a.deleted_at IS NULL`,
        [id],
      ),
    );
  }

  private async issue(
    db: EntityManager,
    id: string,
    temporaryUntil?: Date | null,
  ) {
    const token = randomBytes(32).toString("base64url");
    const { expires_at } = found(
      await one(
        db,
        `INSERT INTO v1.sessions(token_digest,account_id,expires_at)
      VALUES($1,$2,LEAST(clock_timestamp()+interval '7 days',$3::timestamptz)) RETURNING expires_at`,
        [sha(token), id, temporaryUntil ?? null],
      ),
    );
    return { token, expires: expires_at as Date };
  }

  async login(req: ApiRequest, res: Response, input: Input) {
    this.origin(req);
    fields(input, ["email", "password"]);
    const login = email(input.email);
    const supplied =
      typeof input.password === "string" &&
      Buffer.byteLength(input.password) <= 72 &&
      !input.password.includes("\u0000")
        ? input.password
        : "";
    const db = this.core.db.manager;
    const candidate = await one(
      db,
      "SELECT id,password_hash FROM v1.accounts WHERE email=$1 AND deleted_at IS NULL",
      [login],
    );
    if (
      !(await bcrypt.compare(
        supplied,
        candidate?.password_hash ?? DUMMY_HASH,
      )) ||
      !candidate?.password_hash
    )
      fail(401, "AUTHENTICATION_REQUIRED");
    const session = await this.core.db.transaction(async (tx) => {
      await lock(tx, "staff-authority", true);
      const current = await one(
        tx,
        `SELECT a.*,s.status FROM v1.accounts a LEFT JOIN v1.staff s ON s.account_id=a.id
        WHERE a.id=$1 AND deleted_at IS NULL AND (temporary_until IS NULL OR temporary_until>clock_timestamp()) FOR UPDATE OF a`,
        [candidate.id],
      );
      if (
        !current ||
        current.password_hash !== candidate.password_hash ||
        (current.status && current.status !== "active")
      )
        fail(401, "AUTHENTICATION_REQUIRED");
      return {
        ...(await this.issue(tx, current.id, current.temporary_until)),
        data: await this.projection(tx, current.id),
      };
    });
    this.set(res, session.token, session.expires);
    return this.core.data(session.data);
  }

  async change(req: ApiRequest, res: Response, input: Input) {
    fields(input, ["password"]);
    const supplied = password(input.password);
    const newHash = await bcrypt.hash(supplied, 12);
    const session = await this.core.db.transaction(async (tx) => {
      await lock(tx, "staff-authority", true);
      const actor = await this.actor(tx, req, {
        write: true,
        restricted: true,
        lockAccount: true,
      });
      if (!actor.restricted) fail(403, "FORBIDDEN");
      const account = found(
        await one(tx, "SELECT password_hash FROM v1.accounts WHERE id=$1", [
          actor.id,
        ]),
      );
      if (await bcrypt.compare(supplied, account.password_hash))
        fail(400, "VALIDATION_ERROR");
      await rows(
        tx,
        "UPDATE v1.accounts SET password_hash=$2,temporary_until=NULL WHERE id=$1",
        [actor.id, newHash],
      );
      await rows(
        tx,
        "UPDATE v1.sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
        [actor.id],
      );
      return {
        ...(await this.issue(tx, actor.id)),
        data: await this.projection(tx, actor.id),
      };
    });
    this.set(res, session.token, session.expires);
    return this.core.data(session.data);
  }
}

@Controller("v1")
export class AccountController {
  constructor(
    private readonly core: Core,
    private readonly accounts: Accounts,
  ) {}

  @Post("session")
  @HttpCode(200)
  login(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Input,
  ) {
    return this.accounts.login(req, res, body);
  }

  @Put("session/password")
  change(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Input,
  ) {
    return this.accounts.change(req, res, body);
  }

  @Delete("session")
  @HttpCode(204)
  async logout(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.accounts.origin(req);
    if (req.cookies?.[COOKIE]) {
      const db = this.core.db.manager;
      try {
        const actor = await this.accounts.actor(db, req, {
          write: true,
          restricted: true,
        });
        await rows(
          db,
          "UPDATE v1.sessions SET revoked_at=clock_timestamp() WHERE token_digest=$1",
          [actor.digest],
        );
      } catch (error) {
        if ((error as { status?: number }).status !== 401) throw error;
      }
    }
    this.accounts.clear(res);
  }

  @Get("me")
  async me(@Req() req: ApiRequest, @Res({ passthrough: true }) res: Response) {
    const db = this.core.db.manager;
    const actor = await this.accounts.actor(db, req);
    this.accounts.exposeCsrf(req, res);
    return this.core.data(await this.accounts.projection(db, actor.id));
  }

  @Patch("me/profile")
  async profile(@Req() req: ApiRequest, @Body() body: Input) {
    fields(body, ["fullName", "homeAddress", "phoneNumber"]);
    if (!Object.keys(body).length) fail(400, "VALIDATION_ERROR");
    const values = [
      body.fullName === undefined ? null : string(body.fullName),
      body.homeAddress === undefined ? null : string(body.homeAddress, 500),
      body.phoneNumber === undefined ? null : string(body.phoneNumber, 40),
    ];
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          write: true,
          customer: true,
          lockAccount: true,
        });
        await rows(
          tx,
          `UPDATE v1.accounts SET full_name=coalesce($2,full_name),home_address=coalesce($3,home_address),
        phone_number=coalesce($4,phone_number) WHERE id=$1`,
          [a.id, ...values],
        );
        return this.accounts.projection(tx, a.id);
      }),
    );
  }

  @Delete("me")
  @HttpCode(204)
  async remove(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        write: true,
        customer: true,
        lockAccount: true,
      });
      await rows(
        tx,
        `SELECT t.id FROM v1.trips t WHERE EXISTS(SELECT 1 FROM v1.carts c WHERE c.trip_id=t.id
        AND c.buyer_id=$1 AND NOT c.checked_out) ORDER BY t.id FOR UPDATE`,
        [a.id],
      );
      await rows(
        tx,
        `UPDATE v1.seats s SET hold_id=NULL FROM v1.holds h JOIN v1.carts c ON c.id=h.cart_id
        WHERE s.hold_id=h.id AND c.buyer_id=$1 AND NOT c.checked_out`,
        [a.id],
      );
      await rows(
        tx,
        `UPDATE v1.holds h SET status='released',ended_at=clock_timestamp() FROM v1.carts c
        WHERE c.id=h.cart_id AND c.buyer_id=$1 AND h.status='held'`,
        [a.id],
      );
      await rows(
        tx,
        "UPDATE v1.sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
        [a.id],
      );
      await rows(tx, "DELETE FROM v1.review_claims WHERE applicant_id=$1", [
        a.id,
      ]);
      await rows(
        tx,
        "UPDATE v1.submissions SET status='failed' WHERE applicant_id=$1 AND status IN ('uploading','pending')",
        [a.id],
      );
      await rows(
        tx,
        "UPDATE v1.files SET delete_after=clock_timestamp() WHERE account_id=$1 AND deleted_at IS NULL",
        [a.id],
      );
      await rows(
        tx,
        "UPDATE v1.accounts SET email=NULL,full_name=NULL,password_hash=NULL,home_address=NULL,phone_number=NULL,picture_id=NULL,deleted_at=clock_timestamp() WHERE id=$1",
        [a.id],
      );
    });
    this.accounts.clear(res);
  }
}

@Controller("v1/admin/staff")
export class StaffController {
  constructor(
    private readonly core: Core,
    private readonly accounts: Accounts,
  ) {}

  private async projection(db: EntityManager, id: string, actor: string) {
    return found(
      await one(
        db,
        `SELECT s.id,s.full_name AS "fullName",s.contact_email AS "contactEmail",s.role,s.status,s.revision,
      c.id IS NOT NULL AS editing,CASE WHEN c.editor_id=$2 THEN c.id END AS "claimId",
      (SELECT count(*)::integer FROM v1.review_claims WHERE reviewer_id=s.account_id) AS "unfinishedReviewCount"
      FROM v1.staff s LEFT JOIN v1.staff_claims c ON c.staff_id=s.id WHERE s.id=$1`,
        [id, actor],
      ),
    );
  }
  @Get()
  async list(@Req() req: ApiRequest, @Query() q: Input) {
    return this.core.db.transaction(async (db) => {
      const actor = await this.accounts.actor(db, req, { staff: "admin" });
      const filters = {
        search: q.search === undefined ? null : string(q.search).toLowerCase(),
        role: q.role === undefined ? null : choice(q.role, ROLES),
        status: q.status === undefined ? null : choice(q.status, STAFF_STATUS),
      };
      const page = this.core.page(q, "staff", filters);
      const ids = await rows(
        db,
        `SELECT id FROM v1.staff WHERE ($1::uuid IS NULL OR id>$1) AND ($2::text IS NULL OR role=$2)
      AND (CASE WHEN $3::text IS NULL THEN status<>'removed' ELSE status=$3 END)
      AND ($4::text IS NULL OR strpos(lower(full_name),$4)>0 OR strpos(lower(contact_email),$4)>0)
      ORDER BY id LIMIT $5`,
        [
          page.after,
          filters.role,
          filters.status,
          filters.search,
          page.limit + 1,
        ],
      );
      return this.core.list(
        await Promise.all(ids.map((s) => this.projection(db, s.id, actor.id))),
        page,
        (s) => s.id,
        db,
      );
    });
  }
  @Get(":id")
  async detail(@Req() req: ApiRequest, @Param("id") id: string) {
    return this.core.db.transaction(async (db) => {
      const actor = await this.accounts.actor(db, req, { staff: "admin" });
      return this.core.data(await this.projection(db, uuid(id), actor.id), db);
    });
  }
  @Post()
  async create(@Req() req: ApiRequest, @Body() body: Input) {
    fields(body, ["fullName", "email", "role"]);
    const name = string(body.fullName),
      login = email(body.email),
      role = choice(body.role, ROLES);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "admin",
          write: true,
        });
        await lock(tx, "login:" + login);
        const existing = await one(
          tx,
          "SELECT s.id FROM v1.accounts a LEFT JOIN v1.staff s ON s.account_id=a.id WHERE a.email=$1",
          [login],
        );
        if (existing)
          fail(
            409,
            "DUPLICATE_RESOURCE",
            existing.id ? { staffId: existing.id } : undefined,
          );
        const account = found(
          await one(
            tx,
            "INSERT INTO v1.accounts(email,full_name) VALUES($1,$2) RETURNING id",
            [login, name],
          ),
        );
        const staff = found(
          await one(
            tx,
            "INSERT INTO v1.staff(account_id,full_name,contact_email,role) VALUES($1,$2,$3,$4) RETURNING id",
            [account.id, name, login, role],
          ),
        );
        await audit(tx, a.id, staff.id, "staff.create");
        return this.projection(tx, staff.id, a.id);
      }),
    );
  }
  @Post(":id/activate")
  @HttpCode(200)
  async activate(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["temporaryPassword"]);
    const id = uuid(raw),
      supplied = password(body.temporaryPassword);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "admin",
          exclusive: true,
          write: true,
        });
        if (a.staff_id === id) fail(403, "SELF_CHANGE_FORBIDDEN");
        const staff = found(
          await one(
            tx,
            `SELECT s.*,a.temporary_until FROM v1.staff s JOIN v1.accounts a ON a.id=s.account_id
        WHERE s.id=$1 FOR UPDATE OF s,a`,
            [id],
          ),
        );
        if (
          staff.status !== "pending_activation" &&
          !(staff.status === "active" && staff.temporary_until)
        )
          fail(409, "STALE_REVISION");
        const hash = await bcrypt.hash(supplied, 12);
        await rows(
          tx,
          "UPDATE v1.accounts SET password_hash=$2,temporary_until=clock_timestamp()+interval '24 hours' WHERE id=$1",
          [staff.account_id, hash],
        );
        await rows(
          tx,
          "UPDATE v1.sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
          [staff.account_id],
        );
        await rows(
          tx,
          "UPDATE v1.staff SET status='active',revision=revision+1 WHERE id=$1",
          [id],
        );
        await rows(tx, "DELETE FROM v1.staff_claims WHERE staff_id=$1", [id]);
        await audit(tx, a.id, id, "staff.activate");
        return this.projection(tx, id, a.id);
      }),
    );
  }
  @Post(":id/edit-claim")
  async claim(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Body() body: Input,
  ) {
    fields(body ?? {}, []);
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "admin",
          write: true,
        });
        const staff = found(
          await one(
            tx,
            "SELECT revision FROM v1.staff WHERE id=$1 AND status<>'removed' FOR UPDATE",
            [id],
          ),
        );
        const claim = await one(
          tx,
          "SELECT * FROM v1.staff_claims WHERE staff_id=$1",
          [id],
        );
        if (claim && claim.editor_id !== a.id) fail(409, "STAFF_EDIT_CLAIMED");
        if (!claim)
          await rows(
            tx,
            "INSERT INTO v1.staff_claims(staff_id,editor_id,revision) VALUES($1,$2,$3)",
            [id, a.id, staff.revision],
          );
        return this.projection(tx, id, a.id);
      }),
    );
  }
  @Delete(":id/edit-claim/:claim")
  @HttpCode(204)
  async release(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Param("claim") claim: string,
  ) {
    await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "admin",
        write: true,
      });
      const removed = await one(
        tx,
        "DELETE FROM v1.staff_claims WHERE staff_id=$1 AND id=$2 AND editor_id=$3 RETURNING id",
        [uuid(raw), uuid(claim), a.id],
      );
      if (!removed) fail(409, "CLAIM_LOST");
    });
  }

  private update(
    req: ApiRequest,
    raw: string,
    body: Input,
    operation: "edit" | "role" | "remove",
  ) {
    const id = uuid(raw);
    const ordinary = operation === "edit";
    fields(body, [
      "claimId",
      "revision",
      ...(ordinary
        ? ["fullName", "contactEmail"]
        : operation === "role"
          ? ["role"]
          : []),
    ]);
    const claimId = uuid(body.claimId),
      revision = integer(body.revision);
    if (
      ordinary &&
      body.fullName === undefined &&
      body.contactEmail === undefined
    )
      fail(400, "VALIDATION_ERROR");
    const name = body.fullName === undefined ? null : string(body.fullName);
    const contact =
      body.contactEmail === undefined ? null : email(body.contactEmail);
    const role = operation === "role" ? choice(body.role, ROLES) : null;
    return this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "admin",
        write: true,
        exclusive: !ordinary,
      });
      if (!ordinary && a.staff_id === id) fail(403, "SELF_CHANGE_FORBIDDEN");
      const staff = found(
        await one(
          tx,
          "SELECT * FROM v1.staff WHERE id=$1 AND status<>'removed' FOR UPDATE",
          [id],
        ),
      );
      const claim = await one(
        tx,
        "SELECT * FROM v1.staff_claims WHERE staff_id=$1 FOR UPDATE",
        [id],
      );
      if (claim?.id !== claimId || claim.editor_id !== a.id)
        fail(409, "CLAIM_LOST");
      if (staff.revision !== revision || claim.revision !== revision)
        fail(409, "STALE_REVISION");
      const losesAdmin =
        staff.role === "Admin" &&
        (operation === "remove" || role === "Employee");
      if (
        losesAdmin &&
        staff.status === "active" &&
        !(await one(
          tx,
          `SELECT id FROM v1.staff
        WHERE id<>$1 AND role='Admin' AND status='active' LIMIT 1`,
          [id],
        ))
      )
        fail(409, "LAST_ACTIVE_ADMIN");
      await rows(
        tx,
        `UPDATE v1.staff SET full_name=coalesce($2,full_name),contact_email=coalesce($3,contact_email),
        role=coalesce($4,role),status=CASE WHEN $5 THEN 'removed' ELSE status END,revision=revision+1 WHERE id=$1`,
        [id, name, contact, role, operation === "remove"],
      );
      await rows(tx, "DELETE FROM v1.staff_claims WHERE staff_id=$1", [id]);
      if (losesAdmin || operation === "remove")
        await rows(tx, "DELETE FROM v1.staff_claims WHERE editor_id=$1", [
          staff.account_id,
        ]);
      if (operation === "remove") {
        await rows(tx, "DELETE FROM v1.review_claims WHERE reviewer_id=$1", [
          staff.account_id,
        ]);
        await rows(
          tx,
          "UPDATE v1.sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
          [staff.account_id],
        );
      }
      await audit(tx, a.id, id, "staff." + operation);
      return this.projection(tx, id, a.id);
    });
  }
  @Patch(":id")
  async edit(
    @Req() req: ApiRequest,
    @Param("id") id: string,
    @Body() body: Input,
  ) {
    return this.core.data(await this.update(req, id, body, "edit"));
  }

  @Post(":id/role")
  @HttpCode(200)
  async role(
    @Req() req: ApiRequest,
    @Param("id") id: string,
    @Body() body: Input,
  ) {
    return this.core.data(await this.update(req, id, body, "role"));
  }

  @Post(":id/remove")
  @HttpCode(200)
  async remove(
    @Req() req: ApiRequest,
    @Param("id") id: string,
    @Body() body: Input,
  ) {
    return this.core.data(await this.update(req, id, body, "remove"));
  }
}
