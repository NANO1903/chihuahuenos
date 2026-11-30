import type { RequestContext } from "../config/request-context";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { EntityManager, IsNull } from "typeorm";
import {
  AccountEntity,
  CartEntity,
  HoldEntity,
  ReviewClaimEntity,
  SeatEntity,
  SessionEntity,
  StaffEntity,
  StoredFileEntity,
  SubmissionEntity,
  TripEntity,
} from "../database/entities";
import { returnedRow } from "../database/results";
import {
  Core,
  email,
  equal,
  fail,
  found,
  lock,
  password,
  sha,
  sign,
  string,
} from "../v1/core";
import {
  ChangePasswordDto,
  LoginDto,
  UpdateProfileDto,
} from "./dto/accounts.dto";

function buyerCarts(db: EntityManager, buyer: string) {
  return db
    .getRepository(CartEntity)
    .createQueryBuilder("cart")
    .select("cart.id")
    .where("cart.buyer_id = :buyer", { buyer });
}
function openBuyerHolds(db: EntityManager, buyer: string) {
  const carts = buyerCarts(db, buyer).andWhere("NOT cart.checked_out");
  return db
    .getRepository(HoldEntity)
    .createQueryBuilder("hold")
    .select("hold.id")
    .where("hold.cart_id IN (" + carts.getQuery() + ")", carts.getParameters());
}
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
export class AccountsService {
  constructor(
    private readonly core: Core,
    private readonly config: ConfigService,
  ) {}

  origin(req: RequestContext) {
    if (
      !this.config
        .getOrThrow<string[]>("CORS_ORIGINS")
        .includes(req.origin ?? "")
    )
      fail(403, "CSRF_REJECTED");
  }

  csrf(token: string) {
    return sign(this.config.getOrThrow("JWT_SECRET"), "csrf:" + token);
  }

  async actor(
    db: EntityManager,
    req: RequestContext,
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
    const token = req.sessionToken;
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token))
      fail(401, "AUTHENTICATION_REQUIRED");
    if (options.write && !equal(req.csrfToken ?? "", this.csrf(token)))
      fail(403, "CSRF_REJECTED");
    if (options.staff || options.exclusive)
      await lock(db, "staff-authority", !options.exclusive);
    const digest = sha(token);
    const session = db
      .getRepository(SessionEntity)
      .createQueryBuilder("s")
      .innerJoin(AccountEntity, "a", "a.id=s.account_id")
      .leftJoin(StaffEntity, "f", "f.account_id=a.id")
      .select("a.id", "id")
      .addSelect("s.token_digest", "digest")
      .addSelect("f.id", "staff_id")
      .addSelect("CASE WHEN f.status='active' THEN f.role END", "role")
      .addSelect("a.temporary_until IS NOT NULL", "restricted")
      .where(
        "s.token_digest=:p1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp() AND a.deleted_at IS NULL AND (a.temporary_until IS NULL OR a.temporary_until>clock_timestamp()) AND (f.id IS NULL OR f.status='active')",
        { p1: digest },
      );
    if (options.lockAccount)
      session.setLock("pessimistic_write", undefined, ["a"]);
    const actor = await session.getRawOne<Actor>();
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

  async projection(db: EntityManager, id: string) {
    const latestSubmission = db
      .getRepository(SubmissionEntity)
      .createQueryBuilder("submission")
      .select("submission.status")
      .where("submission.applicant_id=a.id")
      .orderBy("submission.attempt_expires_at", "DESC")
      .addOrderBy("submission.id", "DESC")
      .limit(1);
    return found(
      await db
        .getRepository(AccountEntity)
        .createQueryBuilder("a")
        .leftJoin(StaffEntity, "f", "f.account_id=a.id AND f.status='active'")
        .select("a.id", "id")
        .addSelect("coalesce(f.full_name,a.full_name)", "fullName")
        .addSelect("a.email", "email")
        .addSelect(
          "CASE WHEN f.role='Admin' THEN ARRAY['Admin','Employee'] WHEN f.role='Employee' THEN ARRAY['Employee'] ELSE ARRAY['Client'] END",
          "roles",
        )
        .addSelect(
          "coalesce((" + latestSubmission.getQuery() + "), 'unsubmitted')",
          "identityStatus",
        )
        .addSelect("a.home_address", "homeAddress")
        .addSelect("a.phone_number", "phoneNumber")
        .addSelect("a.picture_id", "pictureId")
        .addSelect("a.temporary_until IS NOT NULL", "passwordChangeRequired")
        .where("a.id=:p1 AND a.deleted_at IS NULL", { p1: id })
        .getRawOne<
          Pick<AccountEntity, "id"> & { fullName: string | null } & Pick<
              AccountEntity,
              "email"
            > & { roles: string[] } & { identityStatus: string } & {
              homeAddress: string | null;
            } & { phoneNumber: string | null } & {
              pictureId: string | null;
            } & { passwordChangeRequired: boolean }
        >(),
    );
  }

  private async issue(
    db: EntityManager,
    id: string,
    temporaryUntil?: Date | null,
  ) {
    const token = randomBytes(32).toString("base64url");
    const { expires_at } = found(
      await returnedRow<Pick<SessionEntity, "expires_at">>(
        db
          .getRepository(SessionEntity)
          .createQueryBuilder()
          .insert()
          .values({
            token_digest: sha(token),
            account_id: id,
            expires_at: () =>
              "LEAST(clock_timestamp()+interval '7 days',CAST(:p3 AS timestamptz))",
          })
          .setParameters({ p3: temporaryUntil ?? null })
          .returning(["expires_at"])
          .execute(),
      ),
    );
    return { token, expires: expires_at as Date };
  }

  async login(req: RequestContext, input: LoginDto) {
    this.origin(req);

    const login = email(input.email);
    const supplied =
      typeof input.password === "string" &&
      Buffer.byteLength(input.password) <= 72 &&
      !input.password.includes("\u0000")
        ? input.password
        : "";
    const db = this.core.db.manager;
    const candidate = await db
      .getRepository(AccountEntity)
      .createQueryBuilder("record")
      .select("record.id", "id")
      .addSelect("record.password_hash", "password_hash")
      .where("email=:p1 AND deleted_at IS NULL", { p1: login })
      .getRawOne<
        Pick<AccountEntity, "id"> & Pick<AccountEntity, "password_hash">
      >();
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
      const current = await tx
        .getRepository(AccountEntity)
        .createQueryBuilder("a")
        .leftJoin(StaffEntity, "s", "s.account_id=a.id")
        .select("a.*")
        .addSelect("s.status", "status")
        .where(
          "a.id=:p1 AND deleted_at IS NULL AND (temporary_until IS NULL OR temporary_until>clock_timestamp())",
          { p1: candidate.id },
        )
        .setLock("pessimistic_write", undefined, ["a"])
        .getRawOne<AccountEntity & Pick<StaffEntity, "status">>();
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
    return {
      ...session,
      csrf: this.csrf(session.token),
      body: await this.core.data(session.data),
    };
  }

  async change(req: RequestContext, input: ChangePasswordDto) {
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
        await tx
          .getRepository(AccountEntity)
          .createQueryBuilder("record")
          .select("record.password_hash", "password_hash")
          .where("id=:p1", { p1: actor.id })
          .getRawOne<Pick<AccountEntity, "password_hash">>(),
      );
      if (
        !account.password_hash ||
        (await bcrypt.compare(supplied, account.password_hash))
      )
        fail(400, "VALIDATION_ERROR");
      await tx
        .getRepository(AccountEntity)
        .update(
          { id: actor.id },
          { password_hash: newHash, temporary_until: null },
        );
      await tx
        .getRepository(SessionEntity)
        .update(
          { account_id: actor.id, revoked_at: IsNull() },
          { revoked_at: () => "clock_timestamp()" },
        );
      return {
        ...(await this.issue(tx, actor.id)),
        data: await this.projection(tx, actor.id),
      };
    });
    return {
      ...session,
      csrf: this.csrf(session.token),
      body: await this.core.data(session.data),
    };
  }

  async logout(req: RequestContext) {
    this.origin(req);
    if (req.sessionToken) {
      const db = this.core.db.manager;
      try {
        const actor = await this.actor(db, req, {
          write: true,
          restricted: true,
        });
        await db
          .getRepository(SessionEntity)
          .update(
            { token_digest: actor.digest },
            { revoked_at: () => "clock_timestamp()" },
          );
      } catch (error) {
        if ((error as { status?: number }).status !== 401) throw error;
      }
    }
  }

  async me(req: RequestContext) {
    const db = this.core.db.manager;
    const actor = await this.actor(db, req);

    return this.core.data(await this.projection(db, actor.id));
  }

  async profile(req: RequestContext, body: UpdateProfileDto) {
    if (Object.values(body).every((value) => value === undefined))
      fail(400, "VALIDATION_ERROR");
    const values = [
      body.fullName === undefined ? undefined : string(body.fullName),
      body.homeAddress === undefined
        ? undefined
        : string(body.homeAddress, 500),
      body.phoneNumber === undefined ? undefined : string(body.phoneNumber, 40),
    ];
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.actor(tx, req, {
          write: true,
          customer: true,
          lockAccount: true,
        });
        await tx.getRepository(AccountEntity).update(a.id, {
          full_name: values[0] ?? undefined,
          home_address: values[1] ?? undefined,
          phone_number: values[2] ?? undefined,
        });
        return this.projection(tx, a.id);
      }),
    );
  }

  async remove(req: RequestContext) {
    await this.core.db.transaction(async (tx) => {
      const a = await this.actor(tx, req, {
        write: true,
        customer: true,
        lockAccount: true,
      });
      const tripsWithOpenCarts = buyerCarts(tx, a.id)
        .select("1")
        .andWhere("cart.trip_id=t.id AND NOT cart.checked_out");
      await tx
        .getRepository(TripEntity)
        .createQueryBuilder("t")
        .select("t.id", "id")
        .where(
          "EXISTS (" + tripsWithOpenCarts.getQuery() + ")",
          tripsWithOpenCarts.getParameters(),
        )
        .orderBy("t.id")
        .setLock("pessimistic_write")
        .getRawMany<Pick<TripEntity, "id">>();
      await tx
        .getRepository(SeatEntity)
        .createQueryBuilder()
        .update()
        .set({ hold_id: null })
        .where(
          "hold_id IN (" + openBuyerHolds(tx, a.id).getQuery() + ")",
          openBuyerHolds(tx, a.id).getParameters(),
        )
        .execute();
      await tx
        .getRepository(HoldEntity)
        .createQueryBuilder()
        .update()
        .set({ status: "released", ended_at: () => "clock_timestamp()" })
        .where(
          "cart_id IN (" + buyerCarts(tx, a.id).getQuery() + ")",
          buyerCarts(tx, a.id).getParameters(),
        )
        .andWhere("status = :held", { held: "held" })
        .execute();
      await tx
        .getRepository(SessionEntity)
        .update(
          { account_id: a.id, revoked_at: IsNull() },
          { revoked_at: () => "clock_timestamp()" },
        );
      await tx.getRepository(ReviewClaimEntity).delete({ applicant_id: a.id });
      await tx
        .getRepository(SubmissionEntity)
        .createQueryBuilder()
        .update()
        .set({ status: "failed" })
        .where("applicant_id=:p1 AND status IN ('uploading','pending')", {
          p1: a.id,
        })
        .execute();
      await tx
        .getRepository(StoredFileEntity)
        .update(
          { account_id: a.id, deleted_at: IsNull() },
          { delete_after: () => "clock_timestamp()" },
        );
      await tx.getRepository(AccountEntity).update(
        { id: a.id },
        {
          email: null,
          full_name: null,
          password_hash: null,
          home_address: null,
          phone_number: null,
          picture_id: null,
          deleted_at: () => "clock_timestamp()",
        },
      );
    });
  }
}
