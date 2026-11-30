import {
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { EntityManager } from "typeorm";
import { Accounts } from "./accounts";
import {
  type ApiRequest,
  type Input,
  Core,
  audit,
  choice,
  fail,
  fields,
  found,
  integer,
  lock,
  now,
  one,
  rows,
  string,
  uuid,
} from "./core";

const SALES = ["draft", "open", "closed"] as const;
const ROUTE_SQL = `jsonb_build_object('id',r.id,'origin',jsonb_build_object('id',o.id,'name',o.name),
  'destination',jsonb_build_object('id',d.id,'name',d.name))`;
const ROUTE_JOIN =
  "JOIN v1.states o ON o.id=r.origin_id JOIN v1.states d ON d.id=r.destination_id";
const TRIP_SQL = `SELECT t.id,${ROUTE_SQL} AS route,t.departure_at AS "departureAt",t.arrival_at AS "arrivalAt",
  t.departure_zone AS "departureTimeZone",t.arrival_zone AS "arrivalTimeZone",t.capacity,t.base_price::text AS "basePrice",'MXN' AS currency`;
const STAFF_TRIP_SQL =
  ',t.sales_status AS "salesStatus",t.revision,t.first_reserved_at AS "firstReservedAt"';
const TRIP_JOIN = `FROM v1.trips t JOIN v1.routes r ON r.id=t.route_id ${ROUTE_JOIN}`;

function instant(value: unknown): Date {
  if (typeof value !== "string") fail(400, "VALIDATION_ERROR");
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  if (!match) fail(400, "VALIDATION_ERROR");
  const date = new Date(value);
  const calendar = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    !Number.isFinite(calendar.getTime()) ||
    calendar.toISOString().slice(0, 10) !== value.slice(0, 10)
  )
    fail(400, "VALIDATION_ERROR");
  return date;
}
function zone(value: unknown) {
  const name = string(value, 100);
  try {
    if (!/^[A-Za-z][A-Za-z0-9_+/-]*$/.test(name)) fail(400, "VALIDATION_ERROR");
    new Intl.DateTimeFormat("en", { timeZone: name });
    return name;
  } catch {
    return fail(400, "VALIDATION_ERROR");
  }
}
function money(value: unknown) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value))
    fail(400, "VALIDATION_ERROR");
  return value;
}

@Injectable()
export class Catalogue {
  async trip(
    db: EntityManager,
    id: string,
    options: { staff?: boolean; public?: boolean } = {},
  ) {
    return found(
      await one(
        db,
        `${TRIP_SQL}${options.staff ? STAFF_TRIP_SQL : ""} ${TRIP_JOIN} WHERE t.id=$1
      ${options.public ? "AND t.sales_status='open' AND t.departure_at>clock_timestamp()" : ""}`,
        [id],
      ),
    );
  }
  async seats(db: EntityManager, id: string) {
    return rows(
      db,
      `SELECT s.id,s.seat_number AS "seatNumber",CASE WHEN s.purchased_seat_id IS NOT NULL THEN 'purchased'
      WHEN h.status='held' AND h.expires_at>statement_timestamp() THEN 'held' ELSE 'available' END AS status
      FROM v1.seats s LEFT JOIN v1.holds h ON h.id=s.hold_id WHERE s.trip_id=$1 ORDER BY s.seat_number`,
      [id],
    );
  }
  async lockTrip(db: EntityManager, id: string) {
    return found(
      await one(db, "SELECT * FROM v1.trips WHERE id=$1 FOR UPDATE", [id]),
    );
  }
}

@Controller("v1")
export class CatalogueController {
  constructor(
    private readonly core: Core,
    private readonly accounts: Accounts,
    private readonly catalogue: Catalogue,
  ) {}

  @Get("states")
  async states(@Query() q: Input) {
    const page = this.core.page(q, "states");
    const states = await rows(
      this.core.db.manager,
      "SELECT id,name FROM v1.states WHERE ($1::uuid IS NULL OR id>$1) ORDER BY id LIMIT $2",
      [page.after, page.limit + 1],
    );
    return this.core.list(states, page, (s) => s.id);
  }
  @Get("routes")
  async routes(@Query() q: Input) {
    const filters = {
      originStateId:
        q.originStateId === undefined ? null : uuid(q.originStateId),
      destinationStateId:
        q.destinationStateId === undefined ? null : uuid(q.destinationStateId),
    };
    const page = this.core.page(q, "routes", filters);
    const list = await rows(
      this.core.db.manager,
      `SELECT ${ROUTE_SQL} AS route FROM v1.routes r ${ROUTE_JOIN}
      WHERE ($1::uuid IS NULL OR r.id>$1) AND ($2::uuid IS NULL OR r.origin_id=$2) AND ($3::uuid IS NULL OR r.destination_id=$3)
      ORDER BY r.id LIMIT $4`,
      [
        page.after,
        filters.originStateId,
        filters.destinationStateId,
        page.limit + 1,
      ],
    );
    return this.core.list(
      list.map((x) => x.route),
      page,
      (x) => x.id,
    );
  }
  private async route(db: EntityManager, id: string) {
    return found(
      await one(
        db,
        `SELECT ${ROUTE_SQL} AS route FROM v1.routes r ${ROUTE_JOIN} WHERE r.id=$1`,
        [id],
      ),
    ).route;
  }
  @Get("routes/:id")
  async routeDetail(@Param("id") id: string) {
    return this.core.data(await this.route(this.core.db.manager, uuid(id)));
  }

  @Post("states")
  createState(@Req() req: ApiRequest, @Body() body: Input) {
    return this.state(req, undefined, body);
  }

  @Patch("states/:id")
  editState(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Body() body: Input,
  ) {
    return this.state(req, raw, body);
  }

  private async state(req: ApiRequest, raw: string | undefined, body: Input) {
    fields(body, ["name"]);
    const name = string(body.name, 100),
      id = raw === undefined ? null : uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "employee",
          write: true,
        });
        await lock(tx, "catalogue");
        if (
          id &&
          (await one(
            tx,
            `SELECT t.id FROM v1.trips t JOIN v1.routes r ON r.id=t.route_id
        WHERE (r.origin_id=$1 OR r.destination_id=$1) AND t.first_reserved_at IS NOT NULL LIMIT 1`,
            [id],
          ))
        )
          fail(409, "TRIP_LOCKED");
        const state = found(
          await (id
            ? one(
                tx,
                "UPDATE v1.states SET name=$2 WHERE id=$1 RETURNING id,name",
                [id, name],
              )
            : one(
                tx,
                "INSERT INTO v1.states(name) VALUES($1) RETURNING id,name",
                [name],
              )),
        );
        await audit(tx, a.id, state.id, id ? "state.edit" : "state.create");
        return state;
      }),
    );
  }

  @Post("routes")
  async createRoute(@Req() req: ApiRequest, @Body() body: Input) {
    fields(body, ["originStateId", "destinationStateId"]);
    const origin = uuid(body.originStateId),
      destination = uuid(body.destinationStateId);
    if (origin === destination) fail(400, "VALIDATION_ERROR");
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "employee",
          write: true,
        });
        await lock(tx, "catalogue");
        const inserted = await one(
          tx,
          `INSERT INTO v1.routes(origin_id,destination_id) VALUES($1,$2)
        ON CONFLICT(origin_id,destination_id) DO NOTHING RETURNING id`,
          [origin, destination],
        );
        if (!inserted) {
          const existing = found(
            await one(
              tx,
              "SELECT id FROM v1.routes WHERE origin_id=$1 AND destination_id=$2",
              [origin, destination],
            ),
          );
          fail(409, "DUPLICATE_RESOURCE", { routeId: existing.id });
        }
        await audit(tx, a.id, inserted.id, "route.create");
        return this.route(tx, inserted.id);
      }),
    );
  }

  private async trips(q: Input, staff: boolean, db: EntityManager) {
    const filters = {
      routeId: q.routeId === undefined ? null : uuid(q.routeId),
      departureFrom:
        q.departureFrom === undefined ? null : instant(q.departureFrom),
      departureTo: q.departureTo === undefined ? null : instant(q.departureTo),
      ...(staff
        ? {
            salesStatus:
              q.salesStatus === undefined ? null : choice(q.salesStatus, SALES),
          }
        : {}),
    };
    if (
      filters.departureFrom &&
      filters.departureTo &&
      filters.departureFrom >= filters.departureTo
    )
      fail(400, "VALIDATION_ERROR");
    const page = this.core.page(q, staff ? "staff-trips" : "trips", filters);
    const list = await rows(
      db,
      `${TRIP_SQL}${staff ? STAFF_TRIP_SQL : ""} ${TRIP_JOIN}
      WHERE ($1::uuid IS NULL OR t.id>$1) AND ($2::uuid IS NULL OR t.route_id=$2)
      AND ($3::timestamptz IS NULL OR t.departure_at >= $3) AND ($4::timestamptz IS NULL OR t.departure_at<$4)
      AND ($5::text IS NULL OR t.sales_status=$5) ${staff ? "" : "AND t.departure_at>statement_timestamp()"}
      ORDER BY t.id LIMIT $6`,
      [
        page.after,
        filters.routeId,
        filters.departureFrom,
        filters.departureTo,
        staff ? filters.salesStatus : "open",
        page.limit + 1,
      ],
    );
    return this.core.list(list, page, (x) => x.id, db);
  }
  @Get("trips")
  publicTrips(@Query() q: Input) {
    return this.trips(q, false, this.core.db.manager);
  }

  @Get("admin/trips")
  staffTrips(@Req() req: ApiRequest, @Query() q: Input) {
    return this.core.db.transaction(async (tx) => {
      await this.accounts.actor(tx, req, { staff: "employee" });
      return this.trips(q, true, tx);
    });
  }
  @Get("trips/:id")
  async publicTrip(@Param("id") id: string) {
    return this.core.data(
      await this.catalogue.trip(this.core.db.manager, uuid(id), {
        public: true,
      }),
    );
  }

  @Get("trips/:id/seats")
  async publicSeats(@Param("id") raw: string) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction("REPEATABLE READ", async (tx) => {
        await this.catalogue.trip(tx, id, { public: true });
        return { tripId: id, seats: await this.catalogue.seats(tx, id) };
      }),
    );
  }
  @Get("admin/trips/:id")
  async staffTrip(@Req() req: ApiRequest, @Param("id") raw: string) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        await this.accounts.actor(tx, req, { staff: "employee" });
        return {
          ...(await this.catalogue.trip(tx, id, { staff: true })),
          seats: await this.catalogue.seats(tx, id),
        };
      }),
    );
  }

  private tripWrite(req: ApiRequest, body: Input, id?: string) {
    const names = [
      "routeId",
      "departureAt",
      "arrivalAt",
      "departureTimeZone",
      "arrivalTimeZone",
      "capacity",
      "basePrice",
    ];
    fields(body, id ? [...names, "revision"] : names);
    if (!names.some((name) => name in body)) fail(400, "VALIDATION_ERROR");
    const revision = id ? integer(body.revision) : null;
    const read = <T>(name: string, parse: (value: unknown) => T) =>
      body[name] === undefined && id ? null : parse(body[name]);
    const values = [
      read("routeId", uuid),
      read("departureAt", instant),
      read("arrivalAt", instant),
      read("departureTimeZone", zone),
      read("arrivalTimeZone", zone),
      read("capacity", (v) => integer(v, 1000)),
      read("basePrice", money),
    ];
    return this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "employee",
        write: true,
      });
      await lock(tx, "catalogue", true);
      const current = id ? await this.catalogue.lockTrip(tx, id) : null;
      if (current?.first_reserved_at) fail(409, "TRIP_LOCKED");
      if (current && current.revision !== revision) fail(409, "STALE_REVISION");
      const trip = found(
        await (id
          ? one(
              tx,
              `UPDATE v1.trips SET route_id=coalesce($1,route_id),departure_at=coalesce($2,departure_at),
        arrival_at=coalesce($3,arrival_at),departure_zone=coalesce($4,departure_zone),arrival_zone=coalesce($5,arrival_zone),
        capacity=coalesce($6,capacity),base_price=coalesce($7,base_price),revision=revision+1 WHERE id=$8 RETURNING id,capacity`,
              [...values, id],
            )
          : one(
              tx,
              `INSERT INTO v1.trips(route_id,departure_at,arrival_at,departure_zone,arrival_zone,capacity,base_price)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,capacity`,
              values,
            )),
      );
      if (!current || current.capacity !== trip.capacity) {
        await rows(tx, "DELETE FROM v1.seats WHERE trip_id=$1", [trip.id]);
        await rows(
          tx,
          "INSERT INTO v1.seats(trip_id,seat_number) SELECT $1,n FROM generate_series(1,$2::integer) n",
          [trip.id, trip.capacity],
        );
      }
      await audit(tx, a.id, trip.id, id ? "trip.edit" : "trip.create");
      return this.catalogue.trip(tx, trip.id, { staff: true });
    });
  }
  @Post("trips")
  async createTrip(@Req() req: ApiRequest, @Body() body: Input) {
    return this.core.data(await this.tripWrite(req, body));
  }

  @Patch("trips/:id")
  async editTrip(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Body() body: Input,
  ) {
    return this.core.data(await this.tripWrite(req, body, uuid(raw)));
  }

  @Post("trips/:id/:action")
  @HttpCode(200)
  async sale(
    @Req() req: ApiRequest,
    @Param("id") raw: string,
    @Param("action") action: string,
    @Body() body: Input,
  ) {
    const id = uuid(raw);
    if (action !== "publish" && action !== "close") fail(404, "NOT_FOUND");
    fields(body, ["revision"]);
    const revision = integer(body.revision);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "employee",
          write: true,
        });
        const trip = await this.catalogue.lockTrip(tx, id);
        if (trip.revision !== revision) fail(409, "STALE_REVISION");
        const publish = action === "publish";
        if (
          trip.sales_status !== (publish ? "draft" : "open") ||
          (publish && trip.departure_at <= (await now(tx)))
        )
          fail(409, "TRIP_UNAVAILABLE");
        await rows(
          tx,
          "UPDATE v1.trips SET sales_status=$2,revision=revision+1 WHERE id=$1",
          [id, publish ? "open" : "closed"],
        );
        await audit(tx, a.id, id, "trip." + action);
        return this.catalogue.trip(tx, id, { staff: true });
      }),
    );
  }
}
