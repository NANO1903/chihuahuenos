import {
  DeleteObjectCommand,
  GetBucketVersioningCommand,
  GetPublicAccessBlockCommand,
  ListObjectVersionsCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { DataSource } from "typeorm";
import { configureHttp } from "../config/http";
import { StorageService, type Inspected } from "../storage/storage.service";
import { Core, fail, one, rows } from "./core";

const integration =
  process.env.RUN_V1_INTEGRATION === "1" ? describe : describe.skip;
const ORIGIN = "http://localhost:3000";
const PASSWORD = "Integration-permanent-password!";
const TEMP = "Integration-temporary-password!";
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n",
);
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jCFsAAAAASUVORK5CYII=",
  "base64",
);

interface Session {
  cookie: string;
  csrf: string;
}
integration("v1 API against PostgreSQL", () => {
  jest.setTimeout(45_000);
  const database = "chihuahuenos_v1_test_" + randomBytes(6).toString("hex");
  let app: NestExpressApplication, db: DataSource, maintenance: DataSource;
  const inputDatabase = process.env.DB_NAME;
  const stored = new Map<string, Inspected>();
  let failUpload = false;
  let primary: Session, reviewer: Session, buyer: Session, other: Session;
  let staffId: string, routeId: string, tripId: string, seats: string[];
  let purchaseId: string, ticketId: string, remaining: string;

  beforeAll(async () => {
    const options = {
      type: "postgres" as const,
      host: process.env.DB_HOST ?? "127.0.0.1",
      port: Number(
        process.env.DB_PUBLISHED_PORT ?? process.env.DB_PORT ?? 5432,
      ),
      username: process.env.DB_USERNAME ?? "postgres",
      password: process.env.DB_PASSWORD,
    };
    maintenance = await new DataSource({
      ...options,
      database: "postgres",
    }).initialize();
    await maintenance.query(`CREATE DATABASE "${database}"`);
    process.env.DB_NAME = database;
    process.env.DB_PORT = String(options.port);
    process.env.COOKIE_SECURE = "false";
    process.env.AWS_REGION = "us-east-1";
    process.env.AWS_S3_BUCKET = "integration-test-invalid";
    const { AppModule } =
      jest.requireActual<typeof import("../app.module")>("../app.module");
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    const storage = app.get(StorageService);
    jest.spyOn(storage, "put").mockImplementation(async (file, input) => {
      stored.set(file.object_key, input);
      if (failUpload) {
        failUpload = false;
        fail(503, "STORAGE_UNAVAILABLE");
      }
      return "test-version";
    });
    jest.spyOn(storage, "download").mockImplementation(async (file) => {
      const input = stored.get(file.object_key);
      if (!input) fail(503, "STORAGE_UNAVAILABLE");
      return {
        buffer: Buffer.from(input.bytes),
        mime: input.mime,
        extension: input.mime === "image/png" ? "png" : "pdf",
      };
    });
    configureHttp(app);
    await app.init();
    db = app.get(Core).db;
    const pwd = await bcrypt.hash(PASSWORD, 12);
    for (const [email, role] of [
      ["admin@example.test", "Admin"],
      ["admin2@example.test", "Admin"],
    ]) {
      const a = await one(
        db.manager,
        "INSERT INTO v1.accounts(email,full_name,password_hash) VALUES($1,$1,$2) RETURNING id",
        [email, pwd],
      );
      await rows(
        db.manager,
        "INSERT INTO v1.staff(account_id,full_name,contact_email,role,status) VALUES($1,$2,$2,$3,'active')",
        [a.id, email, role],
      );
    }
    primary = await login("admin@example.test");
    reviewer = await login("admin2@example.test");
  });
  afterAll(async () => {
    if (app) await app.close();
    if (maintenance) {
      try {
        await maintenance.query(
          `DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`,
        );
      } finally {
        await maintenance.destroy();
      }
    }
    if (inputDatabase) process.env.DB_NAME = inputDatabase;
    else delete process.env.DB_NAME;
  });
  const http = () => request(app.getHttpServer());
  const setSession = (call: request.Test, session: Session) =>
    call
      .set("Cookie", session.cookie)
      .set("Origin", ORIGIN)
      .set("X-CSRF-Token", session.csrf);
  const key = (call: request.Test, value: string = randomUUID()) =>
    call.set("Idempotency-Key", value);
  const from = (response: request.Response): Session => ({
    cookie: response.headers["set-cookie"][0].split(";")[0],
    csrf: response.headers["x-csrf-token"],
  });
  const data = (response: request.Response) => response.body.data;
  const check = (code: string) => (response: request.Response) =>
    expect(response.body.error.code).toBe(code);
  async function login(email: string, password = PASSWORD) {
    return from(
      await http()
        .post("/v1/session")
        .set("Origin", ORIGIN)
        .send({ email, password })
        .expect(200),
    );
  }
  function registration(email: string, id: string, bytes = PDF) {
    return key(http().post("/v1/registrations"), id)
      .set("Origin", ORIGIN)
      .field("fullName", "Test Buyer")
      .field("email", email)
      .field("password", PASSWORD)
      .attach("files", bytes, "synthetic.pdf");
  }
  const reviewPath = (id: string) => "/v1/admin/identity-submissions/" + id;
  async function approve(id: string, session: Session) {
    const claim = data(
      await setSession(http().post(reviewPath(id) + "/claim"), session)
        .send({})
        .expect(201),
    );
    await setSession(http().post(reviewPath(id) + "/review"), session)
      .send({ claimId: claim.claimId, decision: "approved" })
      .expect(201);
  }

  it("migrates an empty database and publishes directional catalogue data with distinct zones", async () => {
    expect(await db.runMigrations()).toHaveLength(0);
    const metadata = await one(
      db.manager,
      "SELECT to_regclass('public.typeorm_metadata') AS name",
    );
    expect(metadata.name).toBeNull();
    const routes = await http().get("/v1/routes").expect(200);
    expect(routes.body.items).toHaveLength(4);
    const first = await http().get("/v1/routes?limit=2").expect(200);
    await http()
      .get("/v1/routes")
      .query({
        cursor: first.body.nextCursor,
        originStateId: routes.body.items[0].origin.id,
      })
      .expect(400)
      .expect(check("INVALID_CURSOR"));
    routeId = routes.body.items[0].id;
    const departure = new Date(Date.now() + 3_600_000).toISOString(),
      arrival = new Date(Date.now() + 7_200_000).toISOString();
    const tripFields = {
      routeId,
      departureAt: departure,
      arrivalAt: arrival,
      departureTimeZone: "America/Chihuahua",
      arrivalTimeZone: "America/Mexico_City",
      capacity: 5,
      basePrice: "100.05",
    };
    await setSession(http().post("/v1/trips"), primary)
      .send({ ...tripFields, arrivalAt: departure })
      .expect(400);
    const trip = data(
      await setSession(http().post("/v1/trips"), primary)
        .send(tripFields)
        .expect(201),
    );
    tripId = trip.id;
    await http()
      .get("/v1/trips/" + tripId)
      .expect(404);
    await setSession(http().post("/v1/trips/" + tripId + "/publish"), primary)
      .send({ revision: trip.revision })
      .expect(200);
    const result = data(
      await http()
        .get("/v1/trips/" + tripId)
        .expect(200),
    );
    expect([
      result.departureTimeZone,
      result.arrivalTimeZone,
      result.basePrice,
    ]).toEqual(["America/Chihuahua", "America/Mexico_City", "100.05"]);
    seats = data(
      await http()
        .get("/v1/trips/" + tripId + "/seats")
        .expect(200),
    ).seats.map((x) => x.id);
    await http().get("/routes").expect(404);
  });

  it("recovers a lost storage acknowledgement, enforces claim exclusivity and permits approved buyers to reserve", async () => {
    const attempt = randomUUID();
    await registration(
      "invalid@example.test",
      randomUUID(),
      Buffer.from("invalid"),
    ).expect(415);
    failUpload = true;
    await registration("buyer@example.test", attempt)
      .expect(503)
      .expect(check("STORAGE_UNAVAILABLE"));
    expect(
      (
        await http()
          .get("/v1/admin/identity-submissions")
          .set("Cookie", primary.cookie)
          .expect(200)
      ).body.items,
    ).toHaveLength(0);
    const id = data(
      await registration("buyer@example.test", attempt).expect(202),
    ).attemptId;
    expect(stored.size).toBe(1);
    buyer = await login("buyer@example.test");
    const cartPath = "/v1/me/cart/trips/" + tripId;
    await http()
      .put(cartPath)
      .set("Cookie", buyer.cookie)
      .set("Origin", ORIGIN)
      .send({ passengerCount: 1 })
      .expect(403)
      .expect(check("CSRF_REJECTED"));
    const cart = data(
      await setSession(http().put(cartPath), buyer)
        .send({ passengerCount: 2 })
        .expect(201),
    );
    await key(
      setSession(http().post("/v1/me/cart/" + cart.id + "/holds"), buyer),
    )
      .send({ seatId: seats[0] })
      .expect(403)
      .expect(check("IDENTITY_REQUIRED"));
    const claims = await Promise.all(
      [primary, reviewer].map((session) =>
        setSession(http().post(reviewPath(id) + "/claim"), session).send({}),
      ),
    );
    expect(claims.map((x) => x.status).sort()).toEqual([201, 409]);
    const winner = claims[0].status === 201 ? 0 : 1,
      sessions = [primary, reviewer],
      claim = data(claims[winner]);
    const filePath =
      reviewPath(id) +
      "/claims/" +
      claim.claimId +
      "/files/" +
      claim.files[0].id;
    await setSession(http().get(filePath), sessions[1 - winner])
      .expect(409)
      .expect(check("CLAIM_LOST"));
    await setSession(http().get(filePath), sessions[winner])
      .expect("Cache-Control", "no-store")
      .expect(200);
    await setSession(http().post(reviewPath(id) + "/review"), sessions[winner])
      .send({ claimId: claim.claimId, decision: "approved" })
      .expect(201);
    const next = data(
      await registration("other@example.test", randomUUID()).expect(202),
    ).attemptId;
    await approve(next, primary);
    other = await login("other@example.test");

    const rejectedId = data(
      await registration("rejected@example.test", randomUUID()).expect(202),
    ).attemptId;
    const rejectedClaim = data(
      await setSession(http().post(reviewPath(rejectedId) + "/claim"), primary)
        .send({})
        .expect(201),
    );
    await setSession(http().post(reviewPath(rejectedId) + "/review"), primary)
      .send({
        claimId: rejectedClaim.claimId,
        decision: "rejected",
        reason: "Unreadable ID",
      })
      .expect(201);
    const rejectedBuyer = await login("rejected@example.test");
    const history = await setSession(
      http().get("/v1/me/identity-submissions"),
      rejectedBuyer,
    ).expect(200);
    expect(history.body.items[0].decision.reason).toBe("Unreadable ID");
    const deadline = await one(
      db.manager,
      `SELECT f.delete_after=s.reviewed_at+interval '30 days' AS exact
      FROM v1.submissions s JOIN v1.files f ON f.id=s.file_id WHERE s.id=$1`,
      [rejectedId],
    );
    expect(deadline.exact).toBe(true);
    const correction = await key(
      setSession(http().post("/v1/me/identity-submissions"), rejectedBuyer),
    )
      .attach("files", PDF, "correction.pdf")
      .expect(202);
    expect(data(correction).status).toBe("pending");
    await approve(data(correction).id, primary);
  });

  it("serializes seat contention, locks trip fields and checks out exact confirmed seats after closure", async () => {
    const c1 = (await setSession(http().get("/v1/me/cart"), buyer).expect(200))
      .body.items[0];
    const c2 = data(
      await setSession(http().put("/v1/me/cart/trips/" + tripId), other)
        .send({ passengerCount: 1 })
        .expect(201),
    );
    const hold = (c: string, s: Session, seatId: string) =>
      key(setSession(http().post("/v1/me/cart/" + c + "/holds"), s)).send({
        seatId,
      });
    const outcomes = await Promise.all([
      hold(c1.id, buyer, seats[0]),
      hold(c2.id, other, seats[0]),
    ]);
    expect(outcomes.map((x) => x.status).sort()).toEqual([201, 409]);
    const current =
      outcomes[0].status === 201
        ? data(outcomes[0])
        : data(await hold(c1.id, buyer, seats[1]).expect(201));
    await new Promise((resolve) => setTimeout(resolve, 15));
    const second = data(await hold(c1.id, buyer, seats[2]).expect(201));
    const durations = await rows(
      db.manager,
      "SELECT id, expires_at, extract(epoch from expires_at-created_at)::int AS seconds FROM v1.holds WHERE id=ANY($1::uuid[])",
      [[current.id, second.id]],
    );
    expect(durations).toHaveLength(2);
    for (const hold of [current, second]) {
      const stored = durations.find((row) => row.id === hold.id);
      expect(stored.seconds).toBe(600);
      expect(stored.expires_at.toISOString()).toBe(hold.expiresAt);
    }
    expect(second.expiresAt).not.toBe(current.expiresAt);
    const trip = data(
      await setSession(http().get("/v1/admin/trips/" + tripId), primary).expect(
        200,
      ),
    );
    await setSession(http().patch("/v1/trips/" + tripId), primary)
      .send({ revision: trip.revision, basePrice: "99.00" })
      .expect(409)
      .expect(check("TRIP_LOCKED"));
    await setSession(
      http().patch("/v1/states/" + trip.route.origin.id),
      primary,
    )
      .send({ name: "Changed origin" })
      .expect(409)
      .expect(check("TRIP_LOCKED"));
    await setSession(http().post("/v1/trips/" + tripId + "/close"), primary)
      .send({ revision: trip.revision })
      .expect(200);
    await http()
      .get("/v1/trips/" + tripId)
      .expect(404);
    const cart = (
      await setSession(http().get("/v1/me/cart"), buyer).expect(200)
    ).body.items[0];
    const path = "/v1/me/cart/" + cart.id + "/checkout",
      intent = randomUUID();
    const payload = {
      revision: cart.revision,
      holdIds: [current.id, second.id],
    };
    await key(setSession(http().post(path), buyer))
      .send({ ...payload, holdIds: [randomUUID()] })
      .expect(409);
    const purchased = data(
      await key(setSession(http().post(path), buyer), intent)
        .send(payload)
        .expect(201),
    );
    expect([
      purchased.totalAmount,
      purchased.status,
      purchased.paymentMode,
    ]).toEqual(["200.10", "passenger_details_required", "no_charge"]);
    purchaseId = purchased.id;
    await key(setSession(http().post(path), buyer), intent)
      .send(payload)
      .expect("Idempotent-Replayed", "true")
      .expect(200);
    await key(setSession(http().post(path), buyer))
      .send(payload)
      .expect(409)
      .expect(check("CART_ALREADY_CHECKED_OUT"));
    await setSession(
      http().get("/v1/me/purchases/" + purchaseId),
      other,
    ).expect(404);
  });

  it("serializes issuance and cancellation and enforces departure and account boundaries", async () => {
    const path = "/v1/me/purchases/" + purchaseId;
    const p = data(await setSession(http().get(path), buyer).expect(200));
    const history = await setSession(
      http().get("/v1/me/trips?scope=upcoming"),
      buyer,
    ).expect(200);
    expect(history.body.items).toEqual([
      expect.objectContaining({ purchaseId, remainingSeatCount: 2 }),
    ]);
    const purchases = await setSession(
      http().get("/v1/me/purchases?status=passenger_details_required"),
      buyer,
    ).expect(200);
    expect(purchases.body.items).toEqual([
      expect.objectContaining({ id: purchaseId }),
    ]);
    expect(
      (await setSession(http().get("/v1/me/purchases"), other).expect(200)).body
        .items,
    ).toEqual([]);
    const [first, second] = p.items;
    const payload = {
      passengers: p.items.map((item, i) => ({
        purchasedSeatId: item.id,
        fullName: "Passenger " + i,
      })),
    };
    const results = await Promise.all([
      key(setSession(http().post(path + "/issue-tickets"), buyer)).send(
        payload,
      ),
      setSession(
        http().post(path + "/seats/" + first.id + "/cancel"),
        buyer,
      ).send({}),
    ]);
    expect(results[1].status).toBe(200);
    if (results[0].status === 409) {
      check("PURCHASE_CHANGED")(results[0]);
      await key(setSession(http().post(path + "/issue-tickets"), buyer))
        .send({ passengers: payload.passengers.slice(1) })
        .expect(201);
    } else expect(results[0].status).toBe(201);
    const issued = data(await setSession(http().get(path), buyer).expect(200));
    ticketId = issued.items[1].ticket.id;
    remaining = second.id;
    expect(issued.items[1].ticket.qrPayload).toBe(ticketId);
    expect(issued.items[0].cancelledAt).toBeTruthy();
    await rows(
      db.manager,
      "UPDATE v1.trips SET departure_at=clock_timestamp() WHERE id=$1",
      [tripId],
    );
    await setSession(
      http().post(path + "/seats/" + remaining + "/cancel"),
      buyer,
    )
      .send({})
      .expect(409)
      .expect(check("TRIP_DEPARTED"));
    await key(setSession(http().post(path + "/issue-tickets"), buyer))
      .send(payload)
      .expect(409)
      .expect(check("TRIP_DEPARTED"));
    await setSession(
      http().post(path + "/seats/" + first.id + "/cancel"),
      buyer,
    )
      .send({})
      .expect(200);
    await setSession(http().put("/v1/me/profile/picture"), buyer)
      .attach("picture", PNG, "pixel.png")
      .expect(200);
    await setSession(http().get("/v1/me/profile/picture"), buyer).expect(200);
    await setSession(http().delete("/v1/me"), buyer).expect(204);
    await setSession(http().get("/v1/me/tickets/" + ticketId), buyer).expect(
      401,
    );
    expect(
      (
        await one(
          db.manager,
          "SELECT cancelled_at FROM v1.tickets WHERE id=$1",
          [ticketId],
        )
      ).cancelled_at,
    ).toBeNull();
    const identity = await one(
      db.manager,
      `SELECT count(*)::int AS due FROM v1.files f JOIN v1.accounts a ON a.id=f.account_id
      WHERE a.deleted_at IS NOT NULL AND f.delete_after<=clock_timestamp()`,
    );
    expect(identity.due).toBe(2);
  });

  it("uses the post-lock clock after a hold expires while checkout is waiting", async () => {
    const trip = data(
      await setSession(http().post("/v1/trips"), primary)
        .send({
          routeId,
          departureAt: new Date(Date.now() + 3_600_000).toISOString(),
          arrivalAt: new Date(Date.now() + 7_200_000).toISOString(),
          departureTimeZone: "America/Chihuahua",
          arrivalTimeZone: "America/Mexico_City",
          capacity: 1,
          basePrice: "7.25",
        })
        .expect(201),
    );
    await setSession(http().post("/v1/trips/" + trip.id + "/publish"), primary)
      .send({ revision: trip.revision })
      .expect(200);
    const seat = data(
      await http()
        .get("/v1/trips/" + trip.id + "/seats")
        .expect(200),
    ).seats[0];
    const cart = data(
      await setSession(http().put("/v1/me/cart/trips/" + trip.id), other)
        .send({ passengerCount: 1 })
        .expect(201),
    );
    const held = data(
      await key(
        setSession(http().post("/v1/me/cart/" + cart.id + "/holds"), other),
      )
        .send({ seatId: seat.id })
        .expect(201),
    );
    const connection = db.createQueryRunner();
    await connection.connect();
    await connection.startTransaction();
    let attempt: Promise<request.Response> | undefined;
    try {
      const [{ pid: blocker }] = await connection.query(
        "SELECT pg_backend_pid() AS pid",
      );
      await connection.query("SELECT id FROM v1.trips WHERE id=$1 FOR UPDATE", [
        trip.id,
      ]);
      const checkout = key(
        setSession(http().post("/v1/me/cart/" + cart.id + "/checkout"), other),
      ).send({ revision: cart.revision + 1, holdIds: [held.id] });
      attempt = checkout.then((response) => response);
      let waiting = false;
      for (let i = 0; i < 40 && !waiting; i++) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        const stat = await one(
          db.manager,
          `SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname=current_database() AND $1=ANY(pg_blocking_pids(pid))`,
          [blocker],
        );
        waiting = stat.waiting > 0;
      }
      expect(waiting).toBe(true);
      await connection
        .query(
          `UPDATE v1.holds SET created_at=statement_timestamp()-interval '11 minutes',
        expires_at=statement_timestamp()-interval '1 minute' WHERE id=$1`,
          [held.id],
        )
        .catch(async () => {
          await connection.rollbackTransaction();
          throw new Error("Unable to stage expiry");
        });
      await connection.commitTransaction();
    } finally {
      if (connection.isTransactionActive)
        await connection.rollbackTransaction();
      await connection.release();
    }
    const expired = await attempt!;
    expect(expired.status).toBe(409);
    check("HOLD_EXPIRED")(expired);
    await rows(
      db.manager,
      "UPDATE v1.trips SET departure_at=date_trunc('milliseconds',clock_timestamp()) WHERE id=$1",
      [trip.id],
    );
    await key(
      setSession(http().post("/v1/me/cart/" + cart.id + "/checkout"), other),
    )
      .send({ revision: cart.revision + 1, holdIds: [held.id] })
      .expect(409)
      .expect(check("TRIP_DEPARTED"));
  });

  it("requires temporary password replacement and returns claims when staff are removed", async () => {
    const create = data(
      await setSession(http().post("/v1/admin/staff"), primary)
        .send({
          fullName: "Staff",
          email: "staff@example.test",
          role: "Employee",
        })
        .expect(201),
    );
    staffId = create.id;
    await setSession(
      http().post("/v1/admin/staff/" + staffId + "/activate"),
      primary,
    )
      .send({ temporaryPassword: TEMP })
      .expect(200);
    let staff = await login("staff@example.test", TEMP);
    await setSession(http().get("/v1/me"), staff)
      .expect(403)
      .expect(check("PASSWORD_CHANGE_REQUIRED"));
    staff = from(
      await setSession(http().put("/v1/session/password"), staff)
        .send({ password: PASSWORD })
        .expect(200),
    );
    const id = data(
      await registration("pending@example.test", randomUUID()).expect(202),
    ).attemptId;
    await setSession(http().post(reviewPath(id) + "/claim"), staff)
      .send({})
      .expect(201);
    const claims = await Promise.all(
      [primary, reviewer].map((session) =>
        setSession(
          http().post("/v1/admin/staff/" + staffId + "/edit-claim"),
          session,
        ).send({}),
      ),
    );
    expect(claims.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    const idx = claims[0].status === 201 ? 0 : 1,
      claim = data(claims[idx]);
    await setSession(
      http().post("/v1/admin/staff/" + staffId + "/remove"),
      [primary, reviewer][idx],
    )
      .send({ claimId: claim.claimId, revision: claim.revision })
      .expect(200);
    await setSession(
      http().get("/v1/admin/identity-submissions"),
      staff,
    ).expect(401);
    await setSession(http().post(reviewPath(id) + "/claim"), primary)
      .send({})
      .expect(201);
  });

  it("retries version deletion before confirming erasure", async () => {
    const files = await rows(
      db.manager,
      `SELECT f.id,object_key FROM v1.files f JOIN v1.accounts a ON a.id=f.account_id
      WHERE a.deleted_at IS NOT NULL AND f.delete_after<=clock_timestamp()`,
    );
    const deleted = new Set<string>();
    let rejectDelete = true;
    const send = jest
      .spyOn(S3Client.prototype, "send")
      .mockImplementation(async (command) => {
        if (command instanceof GetBucketVersioningCommand)
          return { Status: "Enabled" };
        if (command instanceof GetPublicAccessBlockCommand)
          return {
            PublicAccessBlockConfiguration: {
              BlockPublicAcls: true,
              IgnorePublicAcls: true,
              BlockPublicPolicy: true,
              RestrictPublicBuckets: true,
            },
          };
        if (command instanceof ListObjectVersionsCommand) {
          const Key = command.input.Prefix!;
          return {
            Versions: deleted.has(Key)
              ? []
              : [{ Key, VersionId: "test-version" }],
          };
        }
        if (command instanceof DeleteObjectCommand) {
          expect(command.input.VersionId).toBe("test-version");
          if (rejectDelete) throw new Error("transient storage failure");
          deleted.add(command.input.Key!);
          return {};
        }
        throw new Error("Unexpected command");
      });
    try {
      await app.get(StorageService).sweep();
      const due = await rows(
        db.manager,
        "SELECT deleted_at,cleanup_attempted_at FROM v1.files WHERE id=ANY($1::uuid[])",
        [files.map((f) => f.id)],
      );
      expect(due).toHaveLength(2);
      expect(due.every((f) => !f.deleted_at && f.cleanup_attempted_at)).toBe(
        true,
      );
      rejectDelete = false;
      await app.get(StorageService).sweep();
      const erased = await rows(
        db.manager,
        "SELECT deleted_at FROM v1.files WHERE id=ANY($1::uuid[])",
        [files.map((f) => f.id)],
      );
      expect(erased.every((f) => f.deleted_at)).toBe(true);
      expect(deleted.size).toBe(2);
    } finally {
      send.mockRestore();
    }
  });

  it("serializes competing admin changes and expires sessions", async () => {
    const admins = await rows(
      db.manager,
      "SELECT id,contact_email FROM v1.staff WHERE role='Admin' ORDER BY contact_email",
    );
    const sessions = [primary, reviewer];
    const targets = ["admin2@example.test", "admin@example.test"].map(
      (email) => admins.find((a) => a.contact_email === email).id,
    );
    const claims = await Promise.all(
      targets.map(async (id, i) =>
        data(
          await setSession(
            http().post("/v1/admin/staff/" + id + "/edit-claim"),
            sessions[i],
          )
            .send({})
            .expect(201),
        ),
      ),
    );
    const changes = await Promise.all(
      targets.map((id, i) =>
        setSession(
          http().post("/v1/admin/staff/" + id + "/role"),
          sessions[i],
        ).send({
          claimId: claims[i].claimId,
          revision: claims[i].revision,
          role: "Employee",
        }),
      ),
    );
    expect(changes.map((response) => response.status).sort()).toEqual([
      200, 403,
    ]);
    const alive = await one(
      db.manager,
      "SELECT count(*)::int AS total FROM v1.staff WHERE role='Admin' AND status='active'",
    );
    expect(alive.total).toBe(1);
    await rows(
      db.manager,
      "UPDATE v1.sessions SET expires_at=clock_timestamp() WHERE account_id=(SELECT id FROM v1.accounts WHERE email='other@example.test')",
    );
    await setSession(http().get("/v1/me"), other).expect(401);
  });
});
