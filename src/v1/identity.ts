import { randomUUID } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { EntityManager } from "typeorm";
import * as bcrypt from "bcrypt";
import { Accounts } from "./accounts";
import {
  type ApiRequest,
  type Input,
  Core,
  audit,
  choice,
  command,
  email,
  fail,
  fields,
  found,
  key,
  lock,
  one,
  password,
  remember,
  replay,
  rows,
  sign,
  string,
  uuid,
} from "./core";
import {
  type Inspected,
  type Upload,
  Storage,
  inspect,
  multipartLimits,
} from "./storage";

const REVIEW_STATES = [
  "pending",
  "in_revision",
  "approved",
  "rejected",
] as const;

@Injectable()
export class Identity {
  constructor(
    private readonly core: Core,
    private readonly storage: Storage,
  ) {}

  async stageFile(
    tx: EntityManager,
    account: string,
    input: Inspected,
    picture = false,
  ) {
    const id = randomUUID();
    return found(
      await one(
        tx,
        `INSERT INTO v1.files(id,account_id,object_key,mime,byte_count,checksum,delete_after)
      VALUES($1,$2,$3,$4,$5,$6,CASE WHEN $7 THEN clock_timestamp()+interval '1 day' END) RETURNING *`,
        [
          id,
          account,
          this.storage.objectKey(id),
          input.mime,
          input.bytes.length,
          input.checksum,
          picture,
        ],
      ),
    );
  }
  async stage(tx: EntityManager, account: string, input: Inspected) {
    const file = await this.stageFile(tx, account, input);
    return found(
      await one(
        tx,
        "INSERT INTO v1.submissions(applicant_id,file_id) VALUES($1,$2) RETURNING id,file_id",
        [account, file.id],
      ),
    );
  }
  async submit(id: string, input: Inspected) {
    const staged = found(
      await one(
        this.core.db.manager,
        "SELECT * FROM v1.submissions WHERE id=$1",
        [id],
      ),
    );
    return this.storage.withFile(staged.file_id, async (manager) => {
      const current = found(
        await one(
          manager,
          `SELECT s.*,a.deleted_at,a.email FROM v1.submissions s JOIN v1.accounts a ON a.id=s.applicant_id WHERE s.id=$1`,
          [id],
        ),
      );
      if (current.deleted_at) fail(404, "NOT_FOUND");
      if (current.status !== "uploading") return current.status;
      const file = found(
        await one(manager, "SELECT * FROM v1.files WHERE id=$1", [
          staged.file_id,
        ]),
      );
      if (file.checksum !== input.checksum || file.mime !== input.mime)
        fail(409, "IDEMPOTENCY_KEY_REUSED");
      const version = await this.storage.put(file, input);
      return manager.transaction(async (tx) => {
        const account = found(
          await one(
            tx,
            "SELECT deleted_at FROM v1.accounts WHERE id=$1 FOR UPDATE",
            [staged.applicant_id],
          ),
        );
        const updated = account.deleted_at
          ? undefined
          : await one(
              tx,
              `UPDATE v1.submissions SET status='pending',submitted_at=clock_timestamp()
          WHERE id=$1 AND status='uploading' AND attempt_expires_at>clock_timestamp() RETURNING status`,
              [id],
            );
        await rows(
          tx,
          `UPDATE v1.files SET version=$2,stored_at=clock_timestamp(),
          delete_after=CASE WHEN $3 THEN delete_after ELSE clock_timestamp() END WHERE id=$1`,
          [file.id, version, !!updated],
        );
        if (!updated)
          await rows(
            tx,
            "UPDATE v1.submissions SET status='failed' WHERE id=$1 AND status='uploading'",
            [id],
          );
        return updated?.status ?? "failed";
      });
    });
  }

  async own(db: EntityManager, id: string) {
    return found(
      await one(
        db,
        `SELECT id,status,submitted_at AS "submittedAt",CASE WHEN reviewed_at IS NOT NULL THEN
      jsonb_build_object('result',status,'reason',reason,'reviewedAt',to_char(reviewed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) END AS decision
      FROM v1.submissions WHERE id=$1`,
        [id],
      ),
    );
  }

  async staffView(db: EntityManager, id: string, claimant?: string) {
    const row = found(
      await one(
        db,
        `SELECT s.id AS "submissionId",CASE WHEN c.id IS NOT NULL THEN 'in_revision' ELSE s.status END AS status,
      jsonb_build_object('id',a.id,'fullName',a.full_name) AS applicant,
      CASE WHEN c.reviewer_id=$2 THEN c.id END AS "claimId",
      CASE WHEN c.reviewer_id=$2 THEN jsonb_build_array(jsonb_build_object('id',f.id,'contentType',f.mime,'size',f.byte_count)) END AS files
      FROM v1.submissions s JOIN v1.accounts a ON a.id=s.applicant_id JOIN v1.files f ON f.id=s.file_id
      LEFT JOIN v1.review_claims c ON c.submission_id=s.id WHERE s.id=$1 AND a.deleted_at IS NULL`,
        [id, claimant ?? null],
      ),
    );
    if (!row.claimId) {
      delete row.claimId;
      delete row.files;
    }
    return row;
  }
}

@Controller("v1")
export class IdentityController {
  constructor(
    private readonly core: Core,
    private readonly accounts: Accounts,
    private readonly identity: Identity,
    private readonly storage: Storage,
  ) {}

  private async finish(
    id: string,
    file: Inspected,
    res: Response,
    replayed: boolean,
  ) {
    const status = await this.identity.submit(id, file);
    if (replayed) res.setHeader("Idempotent-Replayed", "true");
    return status;
  }

  @Post("registrations")
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("files", { limits: multipartLimits }))
  async register(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Input,
    @UploadedFile() upload: Upload,
  ) {
    this.accounts.origin(req);
    fields(body, ["fullName", "email", "password"]);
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
      const inserted = await one(
        tx,
        "INSERT INTO v1.accounts(email,full_name,password_hash) VALUES($1,$2,$3) ON CONFLICT(email) DO NOTHING RETURNING id",
        [login, name, hash],
      );
      if (!inserted) fail(409, "DUPLICATE_RESOURCE");
      const staged = await this.identity.stage(tx, inserted.id, input);
      await remember(tx, c, staged.id);
      return { id: staged.id, replayed: false };
    });
    const status = await this.finish(result.id, input, res, result.replayed);
    return this.core.data({ attemptId: result.id, status });
  }
  @Get("me/identity-submissions")
  async history(@Req() req: ApiRequest, @Query() q: Input) {
    const db = this.core.db.manager,
      a = await this.accounts.actor(db, req, { customer: true });
    const page = this.core.page(q, "identity:" + a.id);
    const ids = await rows(
      db,
      "SELECT id FROM v1.submissions WHERE applicant_id=$1 AND ($2::uuid IS NULL OR id>$2) ORDER BY id LIMIT $3",
      [a.id, page.after, page.limit + 1],
    );
    return this.core.list(
      await Promise.all(ids.map((x) => this.identity.own(db, x.id))),
      page,
      (x) => x.id,
    );
  }
  @Post("me/identity-submissions")
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("files", { limits: multipartLimits }))
  async correct(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Input,
    @UploadedFile() upload: Upload,
  ) {
    fields(body ?? {}, []);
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
      const current = await one(
        tx,
        "SELECT id,status FROM v1.submissions WHERE applicant_id=$1 ORDER BY attempt_expires_at DESC,id DESC LIMIT 1",
        [a.id],
      );
      if (!current || !["failed", "rejected"].includes(current.status))
        fail(409, "IDENTITY_SUBMISSION_IN_PROGRESS");
      const staged = await this.identity.stage(tx, a.id, input);
      await remember(tx, c, staged.id);
      return { id: staged.id, replayed: false };
    });
    await this.finish(result.id, input, res, result.replayed);
    return this.core.data(
      await this.identity.own(this.core.db.manager, result.id),
    );
  }

  @Get("admin/identity-submissions")
  async directory(@Req() req: ApiRequest, @Query() q: Input) {
    return this.core.db.transaction(async (tx) => {
      await this.accounts.actor(tx, req, { staff: "employee" });
      const status =
          q.status === undefined ? null : choice(q.status, REVIEW_STATES),
        page = this.core.page(q, "review", { status });
      const ids = await rows(
        tx,
        `SELECT s.id FROM v1.submissions s JOIN v1.accounts a ON a.id=s.applicant_id
        LEFT JOIN v1.review_claims c ON c.submission_id=s.id WHERE a.deleted_at IS NULL AND ($1::uuid IS NULL OR s.id>$1)
        AND (CASE WHEN $2::text IS NULL THEN s.status='pending' ELSE
          (CASE WHEN c.id IS NULL THEN s.status ELSE 'in_revision' END)=$2 END) ORDER BY s.id LIMIT $3`,
        [page.after, status, page.limit + 1],
      );
      return this.core.list(
        await Promise.all(ids.map((x) => this.identity.staffView(tx, x.id))),
        page,
        (x) => x.submissionId,
        tx,
      );
    });
  }

  private findApplicant(tx: EntityManager, id: string) {
    return one(
      tx,
      `SELECT s.*,a.deleted_at FROM v1.submissions s JOIN v1.accounts a ON a.id=s.applicant_id
      WHERE s.id=$1 AND a.deleted_at IS NULL FOR UPDATE OF a,s`,
      [id],
    ).then(found);
  }

  @Post("admin/identity-submissions/:id/claim")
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
          staff: "employee",
          write: true,
        });
        const s = await this.findApplicant(tx, id);
        if (s.applicant_id === a.id) fail(403, "FORBIDDEN");
        if (s.status !== "pending") fail(409, "REVIEW_ALREADY_FINAL");
        const current = await one(
          tx,
          "SELECT * FROM v1.review_claims WHERE applicant_id=$1",
          [s.applicant_id],
        );
        if (current && current.reviewer_id !== a.id)
          fail(409, "REVIEW_CLAIMED", { status: "in_revision" });
        if (!current)
          await rows(
            tx,
            "INSERT INTO v1.review_claims(applicant_id,submission_id,reviewer_id) VALUES($1,$2,$3)",
            [s.applicant_id, id, a.id],
          );
        return this.identity.staffView(tx, id, a.id);
      }),
    );
  }

  private async evidence(
    tx: EntityManager,
    req: ApiRequest,
    id: string,
    claim: string,
    file: string,
  ) {
    const a = await this.accounts.actor(tx, req, { staff: "employee" });
    const candidate = await one(
      tx,
      `SELECT f.*,s.status,c.reviewer_id,c.id AS claim_id,
      f.deleted_at IS NOT NULL OR coalesce(f.delete_after<=clock_timestamp(),false) AS unavailable
      FROM v1.submissions s JOIN v1.files f ON f.id=s.file_id JOIN v1.accounts a ON a.id=s.applicant_id
      LEFT JOIN v1.review_claims c ON c.submission_id=s.id WHERE s.id=$1 AND f.id=$2 AND a.deleted_at IS NULL
      FOR SHARE OF s,a,f`,
      [id, file],
    );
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
  @Get("admin/identity-submissions/:id/claims/:claim/files/:file")
  async download(
    @Req() req: ApiRequest,
    @Res() res: Response,
    @Param("id") raw: string,
    @Param("claim") rawClaim: string,
    @Param("file") rawFile: string,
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
      this.send(res, result, "identity");
    });
  }

  @Post("admin/identity-submissions/:id/review")
  async review(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Param("id") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["claimId", "decision", "reason"]);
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
          return { replayed: true, data: await this.identity.own(tx, id) };
        fail(409, "REVIEW_ALREADY_FINAL");
      }
      const c = await one(
        tx,
        "SELECT * FROM v1.review_claims WHERE submission_id=$1",
        [id],
      );
      if (s.status !== "pending" || c?.id !== claimId || c.reviewer_id !== a.id)
        fail(409, "CLAIM_LOST");
      await rows(
        tx,
        `WITH reviewed AS (UPDATE v1.submissions SET status=$2,reviewed_at=clock_timestamp(),reviewer_id=$3,
        decision_claim_id=$4,reason=$5 WHERE id=$1 RETURNING file_id,reviewed_at)
        UPDATE v1.files f SET delete_after=r.reviewed_at+interval '30 days' FROM reviewed r WHERE f.id=r.file_id`,
        [id, decision, a.id, claimId, reason],
      );
      await rows(tx, "DELETE FROM v1.review_claims WHERE id=$1", [claimId]);
      await audit(tx, a.id, id, "identity." + decision);
      return { replayed: false, data: await this.identity.own(tx, id) };
    });
    res.status(result.replayed ? 200 : 201);
    return this.core.data(result.data);
  }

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
  @Get("me/profile/picture")
  async picture(@Req() req: ApiRequest, @Res() res: Response) {
    const db = this.core.db.manager,
      a = await this.accounts.actor(db, req, { customer: true });
    const file = found(
      await one(
        db,
        `SELECT f.* FROM v1.files f JOIN v1.accounts a ON a.picture_id=f.id
      WHERE a.id=$1 AND a.deleted_at IS NULL AND f.deleted_at IS NULL`,
        [a.id],
      ),
    );
    const result = await this.storage.download(file);
    await this.core.db.transaction(async (tx) => {
      const current = await this.accounts.actor(tx, req, {
        customer: true,
        lockAccount: true,
      });
      if (
        !(await one(
          tx,
          "SELECT id FROM v1.accounts WHERE id=$1 AND picture_id=$2",
          [current.id, file.id],
        ))
      )
        fail(404, "NOT_FOUND");
      this.send(res, result, "profile");
    });
  }
  @Put("me/profile/picture")
  @UseInterceptors(
    FileInterceptor("picture", { limits: { ...multipartLimits, fields: 0 } }),
  )
  async replacePicture(
    @Req() req: ApiRequest,
    @Body() body: Input,
    @UploadedFile() upload: Upload,
  ) {
    fields(body ?? {}, []);
    const input = inspect(upload, true);
    const file = await this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        customer: true,
        write: true,
        lockAccount: true,
      });
      return this.identity.stageFile(tx, a.id, input, true);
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
          await one(tx, "SELECT picture_id FROM v1.accounts WHERE id=$1", [
            a.id,
          ]),
        );
        if (account.picture_id)
          await rows(
            tx,
            "UPDATE v1.files SET delete_after=clock_timestamp() WHERE id=$1",
            [account.picture_id],
          );
        await rows(
          tx,
          "UPDATE v1.files SET stored_at=clock_timestamp(),version=$2,delete_after=NULL WHERE id=$1",
          [file.id, version],
        );
        await rows(tx, "UPDATE v1.accounts SET picture_id=$2 WHERE id=$1", [
          a.id,
          file.id,
        ]);
        return this.accounts.projection(tx, a.id);
      });
    });
    return this.core.data(result);
  }
}
