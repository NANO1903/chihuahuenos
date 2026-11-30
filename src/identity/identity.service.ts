import type { RequestContext } from "../config/request-context";
import { Injectable } from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { EntityManager } from "typeorm";
import { AccountsService } from "../accounts/accounts.service";
import { EmptyBodyDto, PageQueryDto } from "../config/request.dto";
import {
  AccountEntity,
  ReviewClaimEntity,
  StoredFileEntity,
  SubmissionEntity,
} from "../database/entities";
import { returnedRow } from "../database/results";
import {
  type Inspected,
  type Upload,
  StorageService,
  inspect,
} from "../storage/storage.service";
import {
  Core,
  audit,
  choice,
  command,
  email,
  fail,
  found,
  key,
  lock,
  now,
  password,
  remember,
  replay,
  sign,
  string,
  uuid,
} from "../v1/core";
import {
  RegistrationDto,
  ReviewIdentityDto,
  ReviewListDto,
} from "./dto/identity.dto";
const REVIEW_STATES = [
  "pending",
  "in_revision",
  "approved",
  "rejected",
] as const;
@Injectable()
export class IdentityService {
  constructor(
    private readonly core: Core,
    private readonly accounts: AccountsService,
    private readonly storage: StorageService,
  ) {}

  async stageFile(
    tx: EntityManager,
    account: string,
    input: Inspected,
    picture = false,
  ) {
    const id = randomUUID();
    return found(
      await returnedRow<StoredFileEntity>(
        tx
          .getRepository(StoredFileEntity)
          .createQueryBuilder()
          .insert()
          .values({
            id: id,
            account_id: account,
            object_key: this.storage.objectKey(id),
            mime: input.mime,
            byte_count: input.bytes.length,
            checksum: input.checksum,
            delete_after: () =>
              "CASE WHEN :p7 THEN clock_timestamp()+interval '1 day' END",
          })
          .setParameters({ p7: picture })
          .returning("*")
          .execute(),
      ),
    );
  }

  async stage(tx: EntityManager, account: string, input: Inspected) {
    const file = await this.stageFile(tx, account, input);
    return found(
      await returnedRow<Pick<SubmissionEntity, "id" | "file_id">>(
        tx
          .getRepository(SubmissionEntity)
          .createQueryBuilder()
          .insert()
          .values({ applicant_id: account, file_id: file.id })
          .returning(["id", "file_id"])
          .execute(),
      ),
    );
  }

  async submit(id: string, input: Inspected) {
    const staged = found(
      await this.core.db.manager
        .getRepository(SubmissionEntity)
        .findOneBy({ id: id }),
    );
    return this.storage.withFile(staged.file_id, async (manager) => {
      const current = found(
        await manager
          .getRepository(SubmissionEntity)
          .createQueryBuilder("s")
          .innerJoin(AccountEntity, "a", "a.id=s.applicant_id")
          .select("s.*")
          .addSelect("a.deleted_at", "deleted_at")
          .addSelect("a.email", "email")
          .where("s.id=:p1", { p1: id })
          .getRawOne<
            SubmissionEntity &
              Pick<AccountEntity, "deleted_at"> &
              Pick<AccountEntity, "email">
          >(),
      );
      if (current.deleted_at) fail(404, "NOT_FOUND");
      if (current.status !== "uploading") return current.status;
      const file = found(
        await manager
          .getRepository(StoredFileEntity)
          .findOneBy({ id: staged.file_id }),
      );
      if (file.checksum !== input.checksum || file.mime !== input.mime)
        fail(409, "IDEMPOTENCY_KEY_REUSED");
      const version = await this.storage.put(file, input);
      return manager.transaction(async (tx) => {
        const account = found(
          await tx
            .getRepository(AccountEntity)
            .createQueryBuilder("record")
            .select("record.deleted_at", "deleted_at")
            .where("id=:p1", { p1: staged.applicant_id })
            .setLock("pessimistic_write")
            .getRawOne<Pick<AccountEntity, "deleted_at">>(),
        );
        const updated = account.deleted_at
          ? undefined
          : await returnedRow<Pick<SubmissionEntity, "status">>(
              tx
                .getRepository(SubmissionEntity)
                .createQueryBuilder()
                .update()
                .set({
                  status: "pending",
                  submitted_at: () => "clock_timestamp()",
                })
                .where(
                  "id=:p1 AND status='uploading' AND attempt_expires_at>clock_timestamp()",
                  { p1: id },
                )
                .returning(["status"])
                .execute(),
            );
        await tx
          .getRepository(StoredFileEntity)
          .createQueryBuilder()
          .update()
          .set({
            version: version,
            stored_at: () => "clock_timestamp()",
            delete_after: () =>
              "CASE WHEN :p3 THEN delete_after ELSE clock_timestamp() END",
          })
          .where("id=:p1", { p1: file.id, p3: !!updated })
          .execute();
        if (!updated)
          await tx
            .getRepository(SubmissionEntity)
            .update({ id: id, status: "uploading" }, { status: "failed" });
        return updated?.status ?? "failed";
      });
    });
  }

  async own(db: EntityManager, id: string) {
    return found(
      await db
        .getRepository(SubmissionEntity)
        .createQueryBuilder("record")
        .select("record.id", "id")
        .addSelect("record.status", "status")
        .addSelect("record.submitted_at", "submittedAt")
        .addSelect(
          "CASE WHEN reviewed_at IS NOT NULL THEN jsonb_build_object('result',status,'reason',reason,'reviewedAt',to_char(reviewed_at AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"')) END",
          "decision",
        )
        .where("id=:p1", { p1: id })
        .getRawOne<
          Pick<SubmissionEntity, "id"> &
            Pick<SubmissionEntity, "status"> & { submittedAt: Date | null } & {
              decision: {
                result: string;
                reason: string | null;
                reviewedAt: string;
              } | null;
            }
        >(),
    );
  }

  async staffView(db: EntityManager, id: string, claimant?: string) {
    const row = found(
      await db
        .getRepository(SubmissionEntity)
        .createQueryBuilder("s")
        .innerJoin(AccountEntity, "a", "a.id=s.applicant_id")
        .innerJoin(StoredFileEntity, "f", "f.id=s.file_id")
        .leftJoin(ReviewClaimEntity, "c", "c.submission_id=s.id")
        .select("s.id", "submissionId")
        .addSelect(
          "CASE WHEN c.id IS NOT NULL THEN 'in_revision' ELSE s.status END",
          "status",
        )
        .addSelect(
          "jsonb_build_object('id',a.id,'fullName',a.full_name)",
          "applicant",
        )
        .addSelect("CASE WHEN c.reviewer_id=:p2 THEN c.id END", "claimId")
        .setParameters({ p2: claimant ?? null })
        .addSelect(
          "CASE WHEN c.reviewer_id=:p2 THEN jsonb_build_array(jsonb_build_object('id',f.id,'contentType',f.mime,'size',f.byte_count)) END",
          "files",
        )
        .setParameters({ p2: claimant ?? null })
        .where("s.id=:p1 AND a.deleted_at IS NULL", { p1: id })
        .getRawOne<
          { submissionId: string } & { status: string } & {
            applicant: { id: string; fullName: string | null };
          } & { claimId: string | null } & {
            files: { id: string; contentType: string; size: number }[] | null;
          }
        >(),
    );
    if (row.claimId) return row;
    const { claimId, files, ...summary } = row;
    return summary;
  }

  async register(req: RequestContext, body: RegistrationDto, upload: Upload) {
    this.accounts.origin(req);

    const name = string(body.fullName),
      login = email(body.email),
      supplied = password(body.password),
      input = inspect(upload);
    const proof = sign(
      process.env.JWT_SECRET!,
      "registration:" + JSON.stringify([login, supplied]),
    );
    const c = command("public", "registration", key(req), [
      login,
      name,
      proof,
      input.mime,
      input.checksum,
    ]);
    const hash = await bcrypt.hash(supplied, 12);
    const result = await this.core.db.transaction(async (tx) => {
      const previous = await replay(tx, c);
      if (previous) return { id: previous, replayed: true };
      await lock(tx, "login:" + login);
      const inserted = await returnedRow<Pick<AccountEntity, "id">>(
        tx
          .getRepository(AccountEntity)
          .createQueryBuilder()
          .insert()
          .values({ email: login, full_name: name, password_hash: hash })
          .orIgnore()
          .returning(["id"])
          .execute(),
      );
      if (!inserted) fail(409, "DUPLICATE_RESOURCE");
      const staged = await this.stage(tx, inserted.id, input);
      await remember(tx, c, staged.id);
      return { id: staged.id, replayed: false };
    });
    const status = await this.submit(result.id, input);
    return {
      replayed: result.replayed,
      body: await this.core.data({ attemptId: result.id, status }),
    };
  }

  async history(req: RequestContext, q: PageQueryDto) {
    const db = this.core.db.manager,
      a = await this.accounts.actor(db, req, { customer: true });
    const page = this.core.page(q, "identity:" + a.id);
    const ids = await db
      .getRepository(SubmissionEntity)
      .createQueryBuilder("record")
      .select("record.id", "id")
      .where("applicant_id=:p1 AND (CAST(:p2 AS uuid) IS NULL OR id>:p2)", {
        p1: a.id,
        p2: page.after,
      })
      .orderBy("id")
      .limit(page.limit + 1)
      .getRawMany<Pick<SubmissionEntity, "id">>();
    return this.core.list(
      await Promise.all(ids.map((x) => this.own(db, x.id))),
      page,
      (x) => x.id,
    );
  }

  async correct(req: RequestContext, body: EmptyBodyDto, upload: Upload) {
    const input = inspect(upload),
      k = key(req);
    const result = await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        write: true,
        customer: true,
        lockAccount: true,
      });
      const c = command(a.id, "identity-correction", k, [
        input.mime,
        input.checksum,
      ]);
      const previous = await replay(tx, c);
      if (previous) return { id: previous, replayed: true };
      const current = await tx
        .getRepository(SubmissionEntity)
        .createQueryBuilder("record")
        .select("record.id", "id")
        .addSelect("record.status", "status")
        .where("applicant_id=:p1", { p1: a.id })
        .orderBy("attempt_expires_at", "DESC")
        .addOrderBy("id", "DESC")
        .limit(1)
        .getRawOne<
          Pick<SubmissionEntity, "id"> & Pick<SubmissionEntity, "status">
        >();
      if (!current || !["failed", "rejected"].includes(current.status))
        fail(409, "IDENTITY_SUBMISSION_IN_PROGRESS");
      const staged = await this.stage(tx, a.id, input);
      await remember(tx, c, staged.id);
      return { id: staged.id, replayed: false };
    });
    await this.submit(result.id, input);
    return {
      replayed: result.replayed,
      body: await this.core.data(
        await this.own(this.core.db.manager, result.id),
      ),
    };
  }

  async directory(req: RequestContext, q: ReviewListDto) {
    return this.core.db.transaction(async (tx) => {
      await this.accounts.actor(tx, req, { staff: "employee" });
      const status =
          q.status === undefined ? null : choice(q.status, REVIEW_STATES),
        page = this.core.page(q, "review", { status });
      const ids = await tx
        .getRepository(SubmissionEntity)
        .createQueryBuilder("s")
        .innerJoin(AccountEntity, "a", "a.id=s.applicant_id")
        .leftJoin(ReviewClaimEntity, "c", "c.submission_id=s.id")
        .select("s.id", "id")
        .where(
          "a.deleted_at IS NULL AND (CAST(:p1 AS uuid) IS NULL OR s.id>:p1) AND (CASE WHEN CAST(:p2 AS text) IS NULL THEN s.status='pending' ELSE (CASE WHEN c.id IS NULL THEN s.status ELSE 'in_revision' END)=:p2 END)",
          { p1: page.after, p2: status },
        )
        .orderBy("s.id")
        .limit(page.limit + 1)
        .getRawMany<Pick<SubmissionEntity, "id">>();
      return this.core.list(
        await Promise.all(ids.map((x) => this.staffView(tx, x.id))),
        page,
        (x) => x.submissionId,
        tx,
      );
    });
  }

  private findApplicant(tx: EntityManager, id: string) {
    return tx
      .getRepository(SubmissionEntity)
      .createQueryBuilder("s")
      .innerJoin(AccountEntity, "a", "a.id=s.applicant_id")
      .select("s.*")
      .addSelect("a.deleted_at", "deleted_at")
      .where("s.id=:p1 AND a.deleted_at IS NULL", { p1: id })
      .setLock("pessimistic_write", undefined, ["a", "s"])
      .getRawOne<SubmissionEntity & Pick<AccountEntity, "deleted_at">>()
      .then(found);
  }

  async claim(req: RequestContext, raw: string, body: EmptyBodyDto) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "employee",
          write: true,
        });
        const s = await this.findApplicant(tx, id);
        if (s.applicant_id === a.id) fail(403, "FORBIDDEN");
        if (s.status !== "pending") fail(409, "REVIEW_ALREADY_FINAL");
        const current = await tx
          .getRepository(ReviewClaimEntity)
          .findOneBy({ applicant_id: s.applicant_id });
        if (current && current.reviewer_id !== a.id)
          fail(409, "REVIEW_CLAIMED", { status: "in_revision" });
        if (!current)
          await tx.getRepository(ReviewClaimEntity).insert({
            applicant_id: s.applicant_id,
            submission_id: id,
            reviewer_id: a.id,
          });
        return this.staffView(tx, id, a.id);
      }),
    );
  }

  private async evidence(
    tx: EntityManager,
    req: RequestContext,
    id: string,
    claim: string,
    file: string,
  ) {
    const a = await this.accounts.actor(tx, req, { staff: "employee" });
    const candidate = await tx
      .getRepository(SubmissionEntity)
      .createQueryBuilder("s")
      .innerJoin(StoredFileEntity, "f", "f.id=s.file_id")
      .innerJoin(AccountEntity, "a", "a.id=s.applicant_id")
      .leftJoin(ReviewClaimEntity, "c", "c.submission_id=s.id")
      .select("f.*")
      .addSelect("s.status", "status")
      .addSelect("c.reviewer_id", "reviewer_id")
      .addSelect("c.id", "claim_id")
      .addSelect(
        "f.deleted_at IS NOT NULL OR coalesce(f.delete_after<=clock_timestamp(),false)",
        "unavailable",
      )
      .where("s.id=:p1 AND f.id=:p2 AND a.deleted_at IS NULL", {
        p1: id,
        p2: file,
      })
      .setLock("pessimistic_read", undefined, ["s", "a", "f"])
      .getRawOne<
        StoredFileEntity &
          Pick<SubmissionEntity, "status"> &
          Pick<ReviewClaimEntity, "reviewer_id"> & {
            claim_id: string | null;
          } & { unavailable: boolean }
      >();
    if (!candidate) fail(404, "NOT_FOUND");
    if (
      candidate.claim_id !== claim ||
      candidate.reviewer_id !== a.id ||
      candidate.status !== "pending"
    )
      fail(409, "CLAIM_LOST");
    if (candidate.unavailable) fail(410, "FILE_UNAVAILABLE");
    return candidate;
  }

  async download(
    req: RequestContext,
    raw: string,
    rawClaim: string,
    rawFile: string,
  ) {
    const id = uuid(raw),
      claim = uuid(rawClaim),
      file = uuid(rawFile);
    const selected = await this.core.db.transaction((tx) =>
      this.evidence(tx, req, id, claim, file),
    );
    const result = await this.storage.download(selected);
    await this.core.db.transaction(async (tx) => {
      await this.evidence(tx, req, id, claim, file);
    });
    return result;
  }

  async review(req: RequestContext, raw: string, body: ReviewIdentityDto) {
    const id = uuid(raw),
      claimId = uuid(body.claimId),
      decision = choice(body.decision, ["approved", "rejected"] as const);
    const reason =
      body.reason === undefined && decision === "approved"
        ? null
        : string(body.reason, 1000);
    const result = await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "employee",
        write: true,
      });
      const s = await this.findApplicant(tx, id);
      if (s.applicant_id === a.id) fail(403, "FORBIDDEN");
      if (s.reviewed_at) {
        if (
          s.reviewer_id === a.id &&
          s.decision_claim_id === claimId &&
          s.status === decision &&
          s.reason === reason
        )
          return { replayed: true, data: await this.own(tx, id) };
        fail(409, "REVIEW_ALREADY_FINAL");
      }
      const c = await tx
        .getRepository(ReviewClaimEntity)
        .findOneBy({ submission_id: id });
      if (s.status !== "pending" || c?.id !== claimId || c.reviewer_id !== a.id)
        fail(409, "CLAIM_LOST");
      await this.finishReview(tx, s, decision, reason, a.id, claimId);
      await tx.getRepository(ReviewClaimEntity).delete({ id: claimId });
      await audit(tx, a.id, id, "identity." + decision);
      return { replayed: false, data: await this.own(tx, id) };
    });
    return {
      replayed: result.replayed,
      body: await this.core.data(result.data),
    };
  }

  private async finishReview(
    tx: EntityManager,
    submission: SubmissionEntity,
    decision: string,
    reason: string | null,
    reviewer: string,
    claimId: string,
  ) {
    const reviewedAt = await now(tx);
    await tx.getRepository(SubmissionEntity).update(submission.id, {
      status: decision,
      reason,
      reviewed_at: reviewedAt,
      reviewer_id: reviewer,
      decision_claim_id: claimId,
    });
    await tx.getRepository(StoredFileEntity).update(submission.file_id, {
      delete_after: new Date(reviewedAt.getTime() + 30 * 24 * 60 * 60 * 1000),
    });
  }

  async picture(req: RequestContext) {
    const db = this.core.db.manager,
      a = await this.accounts.actor(db, req, { customer: true });
    const file = found(
      await db
        .getRepository(StoredFileEntity)
        .createQueryBuilder("f")
        .innerJoin(AccountEntity, "a", "a.picture_id=f.id")
        .select("f.*")
        .where("a.id=:p1 AND a.deleted_at IS NULL AND f.deleted_at IS NULL", {
          p1: a.id,
        })
        .getRawOne<StoredFileEntity>(),
    );
    const result = await this.storage.download(file);
    await this.core.db.transaction(async (tx) => {
      const current = await this.accounts.actor(tx, req, {
        customer: true,
        lockAccount: true,
      });
      if (
        !(await tx
          .getRepository(AccountEntity)
          .createQueryBuilder("record")
          .select("record.id", "id")
          .where("id=:p1 AND picture_id=:p2", { p1: current.id, p2: file.id })
          .getRawOne<Pick<AccountEntity, "id">>())
      )
        fail(404, "NOT_FOUND");
    });
    return result;
  }

  async replacePicture(
    req: RequestContext,
    body: EmptyBodyDto,
    upload: Upload,
  ) {
    const input = inspect(upload, true);
    const file = await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        customer: true,
        write: true,
        lockAccount: true,
      });
      return this.stageFile(tx, a.id, input, true);
    });
    const result = await this.storage.withFile(file.id, async (manager) => {
      const version = await this.storage.put(file, input);
      return manager.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          customer: true,
          write: true,
          lockAccount: true,
        });
        const account = found(
          await tx
            .getRepository(AccountEntity)
            .createQueryBuilder("record")
            .select("record.picture_id", "picture_id")
            .where("id=:p1", { p1: a.id })
            .getRawOne<Pick<AccountEntity, "picture_id">>(),
        );
        if (account.picture_id)
          await tx
            .getRepository(StoredFileEntity)
            .update(
              { id: account.picture_id },
              { delete_after: () => "clock_timestamp()" },
            );
        await tx.getRepository(StoredFileEntity).update(
          { id: file.id },
          {
            stored_at: () => "clock_timestamp()",
            version: version,
            delete_after: null,
          },
        );
        await tx
          .getRepository(AccountEntity)
          .update({ id: a.id }, { picture_id: file.id });
        return this.accounts.projection(tx, a.id);
      });
    });
    return this.core.data(result);
  }
}
