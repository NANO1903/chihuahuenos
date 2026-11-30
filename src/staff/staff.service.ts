import type { RequestContext } from "../config/request-context";
import { Injectable } from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { EntityManager, IsNull, Not } from "typeorm";
import { AccountsService } from "../accounts/accounts.service";
import { EmptyBodyDto } from "../config/request.dto";
import {
  AccountEntity,
  ReviewClaimEntity,
  SessionEntity,
  StaffClaimEntity,
  StaffEntity,
} from "../database/entities";
import { returnedRow } from "../database/results";
import {
  Core,
  audit,
  choice,
  email,
  fail,
  found,
  integer,
  lock,
  password,
  string,
  uuid,
} from "../v1/core";
import {
  ActivateStaffDto,
  ChangeStaffRoleDto,
  CreateStaffDto,
  StaffClaimDto,
  StaffListDto,
  UpdateStaffDto,
} from "./dto/staff.dto";

const ROLES = ["Employee", "Admin"] as const;
const STAFF_STATUS = ["pending_activation", "active", "removed"] as const;
@Injectable()
export class StaffService {
  constructor(
    private readonly core: Core,
    private readonly accounts: AccountsService,
  ) {}

  private async projection(db: EntityManager, id: string, actor: string) {
    const reviews = db
      .getRepository(ReviewClaimEntity)
      .createQueryBuilder("review")
      .select("count(*)::integer")
      .where("review.reviewer_id=s.account_id");
    return found(
      await db
        .getRepository(StaffEntity)
        .createQueryBuilder("s")
        .leftJoin(StaffClaimEntity, "c", "c.staff_id=s.id")
        .select("s.id", "id")
        .addSelect("s.full_name", "fullName")
        .addSelect("s.contact_email", "contactEmail")
        .addSelect("s.role", "role")
        .addSelect("s.status", "status")
        .addSelect("s.revision", "revision")
        .addSelect("c.id IS NOT NULL", "editing")
        .addSelect("CASE WHEN c.editor_id=:p2 THEN c.id END", "claimId")
        .setParameters({ p2: actor })
        .addSelect("(" + reviews.getQuery() + ")", "unfinishedReviewCount")
        .where("s.id=:p1", { p1: id })
        .getRawOne<
          Pick<StaffEntity, "id"> & { fullName: string | null } & {
            contactEmail: string;
          } & Pick<StaffEntity, "role"> &
            Pick<StaffEntity, "status"> &
            Pick<StaffEntity, "revision"> & { editing: boolean } & {
              claimId: string | null;
            } & { unfinishedReviewCount: number }
        >(),
    );
  }

  async list(req: RequestContext, q: StaffListDto) {
    return this.core.db.transaction(async (db) => {
      const actor = await this.accounts.actor(db, req, { staff: "admin" });
      const filters = {
        search: q.search === undefined ? null : string(q.search).toLowerCase(),
        role: q.role === undefined ? null : choice(q.role, ROLES),
        status: q.status === undefined ? null : choice(q.status, STAFF_STATUS),
      };
      const page = this.core.page(q, "staff", filters);
      const ids = await db
        .getRepository(StaffEntity)
        .createQueryBuilder("record")
        .select("record.id", "id")
        .where(
          "(CAST(:p1 AS uuid) IS NULL OR id>:p1) AND (CAST(:p2 AS text) IS NULL OR role=:p2) AND (CASE WHEN CAST(:p3 AS text) IS NULL THEN status<>'removed' ELSE status=:p3 END) AND (CAST(:p4 AS text) IS NULL OR strpos(lower(full_name),:p4)>0 OR strpos(lower(contact_email),:p4)>0)",
          {
            p1: page.after,
            p2: filters.role,
            p3: filters.status,
            p4: filters.search,
          },
        )
        .orderBy("id")
        .limit(page.limit + 1)
        .getRawMany<Pick<StaffEntity, "id">>();
      return this.core.list(
        await Promise.all(ids.map((s) => this.projection(db, s.id, actor.id))),
        page,
        (s) => s.id,
        db,
      );
    });
  }

  async detail(req: RequestContext, id: string) {
    return this.core.db.transaction(async (db) => {
      const actor = await this.accounts.actor(db, req, { staff: "admin" });
      return this.core.data(await this.projection(db, uuid(id), actor.id), db);
    });
  }

  async create(req: RequestContext, body: CreateStaffDto) {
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
        const existing = await tx
          .getRepository(AccountEntity)
          .createQueryBuilder("a")
          .leftJoin(StaffEntity, "s", "s.account_id=a.id")
          .select("s.id", "id")
          .where("a.email=:p1", { p1: login })
          .getRawOne<Pick<StaffEntity, "id">>();
        if (existing)
          fail(
            409,
            "DUPLICATE_RESOURCE",
            existing.id ? { staffId: existing.id } : undefined,
          );
        const account = found(
          await returnedRow<Pick<AccountEntity, "id">>(
            tx
              .getRepository(AccountEntity)
              .createQueryBuilder()
              .insert()
              .values({ email: login, full_name: name })
              .returning(["id"])
              .execute(),
          ),
        );
        const staff = found(
          await returnedRow<Pick<StaffEntity, "id">>(
            tx
              .getRepository(StaffEntity)
              .createQueryBuilder()
              .insert()
              .values({
                account_id: account.id,
                full_name: name,
                contact_email: login,
                role: role,
              })
              .returning(["id"])
              .execute(),
          ),
        );
        await audit(tx, a.id, staff.id, "staff.create");
        return this.projection(tx, staff.id, a.id);
      }),
    );
  }

  async activate(req: RequestContext, raw: string, body: ActivateStaffDto) {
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
          await tx
            .getRepository(StaffEntity)
            .createQueryBuilder("s")
            .innerJoin(AccountEntity, "a", "a.id=s.account_id")
            .select("s.*")
            .addSelect("a.temporary_until", "temporary_until")
            .where("s.id=:p1", { p1: id })
            .setLock("pessimistic_write", undefined, ["s", "a"])
            .getRawOne<StaffEntity & Pick<AccountEntity, "temporary_until">>(),
        );
        if (
          staff.status !== "pending_activation" &&
          !(staff.status === "active" && staff.temporary_until)
        )
          fail(409, "STALE_REVISION");
        const hash = await bcrypt.hash(supplied, 12);
        await tx.getRepository(AccountEntity).update(
          { id: staff.account_id },
          {
            password_hash: hash,
            temporary_until: () => "clock_timestamp()+interval '24 hours'",
          },
        );
        await tx
          .getRepository(SessionEntity)
          .update(
            { account_id: staff.account_id, revoked_at: IsNull() },
            { revoked_at: () => "clock_timestamp()" },
          );
        await tx
          .getRepository(StaffEntity)
          .update(
            { id: id },
            { status: "active", revision: () => "revision+1" },
          );
        await tx.getRepository(StaffClaimEntity).delete({ staff_id: id });
        await audit(tx, a.id, id, "staff.activate");
        return this.projection(tx, id, a.id);
      }),
    );
  }

  async claim(req: RequestContext, raw: string, body: EmptyBodyDto) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "admin",
          write: true,
        });
        const staff = found(
          await tx
            .getRepository(StaffEntity)
            .createQueryBuilder("record")
            .select("record.revision", "revision")
            .where("id=:p1 AND status<>'removed'", { p1: id })
            .setLock("pessimistic_write")
            .getRawOne<Pick<StaffEntity, "revision">>(),
        );
        const claim = await tx
          .getRepository(StaffClaimEntity)
          .findOneBy({ staff_id: id });
        if (claim && claim.editor_id !== a.id) fail(409, "STAFF_EDIT_CLAIMED");
        if (!claim)
          await tx.getRepository(StaffClaimEntity).insert({
            staff_id: id,
            editor_id: a.id,
            revision: staff.revision,
          });
        return this.projection(tx, id, a.id);
      }),
    );
  }

  async release(req: RequestContext, raw: string, claim: string) {
    await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "admin",
        write: true,
      });
      const removed = await returnedRow<Pick<StaffClaimEntity, "id">>(
        tx
          .getRepository(StaffClaimEntity)
          .createQueryBuilder()
          .delete()
          .where("staff_id=:p1 AND id=:p2 AND editor_id=:p3", {
            p1: uuid(raw),
            p2: uuid(claim),
            p3: a.id,
          })
          .returning(["id"])
          .execute(),
      );
      if (!removed) fail(409, "CLAIM_LOST");
    });
  }

  private update(
    req: RequestContext,
    raw: string,
    body: StaffClaimDto & Partial<UpdateStaffDto & ChangeStaffRoleDto>,
    operation: "edit" | "role" | "remove",
  ) {
    const id = uuid(raw);
    const ordinary = operation === "edit";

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
        await tx.getRepository(StaffEntity).findOne({
          where: { id: id, status: Not("removed") },
          lock: { mode: "pessimistic_write" },
        }),
      );
      const claim = await tx.getRepository(StaffClaimEntity).findOne({
        where: { staff_id: id },
        lock: { mode: "pessimistic_write" },
      });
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
        !(await tx
          .getRepository(StaffEntity)
          .createQueryBuilder("record")
          .select("record.id", "id")
          .where("id<>:p1 AND role='Admin' AND status='active'", { p1: id })
          .limit(1)
          .getRawOne<Pick<StaffEntity, "id">>())
      )
        fail(409, "LAST_ACTIVE_ADMIN");
      await tx.getRepository(StaffEntity).update(id, {
        full_name: name ?? undefined,
        contact_email: contact ?? undefined,
        role: role ?? undefined,
        status: operation === "remove" ? "removed" : undefined,
        revision: () => "revision + 1",
      });
      await tx.getRepository(StaffClaimEntity).delete({ staff_id: id });
      if (losesAdmin || operation === "remove")
        await tx
          .getRepository(StaffClaimEntity)
          .delete({ editor_id: staff.account_id });
      if (operation === "remove") {
        await tx
          .getRepository(ReviewClaimEntity)
          .delete({ reviewer_id: staff.account_id });
        await tx
          .getRepository(SessionEntity)
          .update(
            { account_id: staff.account_id, revoked_at: IsNull() },
            { revoked_at: () => "clock_timestamp()" },
          );
      }
      await audit(tx, a.id, id, "staff." + operation);
      return this.projection(tx, id, a.id);
    });
  }

  async edit(req: RequestContext, id: string, body: UpdateStaffDto) {
    return this.core.data(await this.update(req, id, body, "edit"));
  }

  async role(req: RequestContext, id: string, body: ChangeStaffRoleDto) {
    return this.core.data(await this.update(req, id, body, "role"));
  }

  async remove(req: RequestContext, id: string, body: StaffClaimDto) {
    return this.core.data(await this.update(req, id, body, "remove"));
  }

  async bootstrapFirstAdmin(login: string, name: string, supplied: string) {
    const db = this.core.db;
    const hash = await bcrypt.hash(supplied, 12);
    await db.transaction(async (tx) => {
      await lock(tx, "staff-authority");
      if (
        await tx
          .getRepository(StaffEntity)
          .createQueryBuilder("record")
          .select("record.id", "id")
          .where("role='Admin' AND status='active'")
          .limit(1)
          .getRawOne<Pick<StaffEntity, "id">>()
      )
        throw new Error("An active admin already exists");
      await lock(tx, "login:" + login);
      if (
        await tx
          .getRepository(AccountEntity)
          .createQueryBuilder("record")
          .select("record.id", "id")
          .where("email=:p1", { p1: login })
          .getRawOne<Pick<AccountEntity, "id">>()
      )
        throw new Error("The login is already in use");
      const a = found(
        await returnedRow<Pick<AccountEntity, "id">>(
          tx
            .getRepository(AccountEntity)
            .createQueryBuilder()
            .insert()
            .values({ email: login, full_name: name, password_hash: hash })
            .returning(["id"])
            .execute(),
        ),
      );
      const s = found(
        await returnedRow<Pick<StaffEntity, "id">>(
          tx
            .getRepository(StaffEntity)
            .createQueryBuilder()
            .insert()
            .values({
              account_id: a.id,
              full_name: name,
              contact_email: login,
              role: () => "'Admin'",
              status: () => "'active'",
            })
            .returning(["id"])
            .execute(),
        ),
      );
      await audit(tx, a.id, s.id, "staff.bootstrap");
    });
  }
}
