import type { RequestContext } from "../config/request-context";
import { Injectable } from "@nestjs/common";
import {
  EntityManager,
  type ObjectLiteral,
  type SelectQueryBuilder,
} from "typeorm";
import { AccountsService } from "../accounts/accounts.service";
import { PageQueryDto } from "../config/request.dto";
import {
  HoldEntity,
  RouteEntity,
  SeatEntity,
  StateEntity,
  TripEntity,
} from "../database/entities";
import { returnedRow } from "../database/results";
import {
  Core,
  audit,
  choice,
  fail,
  found,
  integer,
  lock,
  now,
  string,
  uuid,
} from "../v1/core";
import {
  CreateRouteDto,
  RouteListDto,
  StaffTripListDto,
  StateDto,
  TripDto,
  TripListDto,
  TripRevisionDto,
  UpdateTripDto,
} from "./dto/catalogue.dto";
const SALES = ["draft", "open", "closed"] as const;
const ROUTE_SQL = `jsonb_build_object('id',r.id,'origin',jsonb_build_object('id',o.id,'name',o.name),
  'destination',jsonb_build_object('id',d.id,'name',d.name))`;
type StateView = Pick<StateEntity, "id" | "name">;
type RouteView = { id: string; origin: StateView; destination: StateView };
export type TripView = {
  id: string;
  route: RouteView;
  departureAt: Date;
  arrivalAt: Date;
  departureTimeZone: string;
  arrivalTimeZone: string;
  capacity: number;
  basePrice: string;
  currency: "MXN";
};
type StaffTripView = TripView & {
  salesStatus: string;
  revision: number;
  firstReservedAt: Date | null;
};
function withRouteEndpoints<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
) {
  return query
    .innerJoin(StateEntity, "o", "o.id = r.origin_id")
    .innerJoin(StateEntity, "d", "d.id = r.destination_id");
}
function routeQuery(db: EntityManager) {
  return withRouteEndpoints(
    db.getRepository(RouteEntity).createQueryBuilder("r"),
  ).select(ROUTE_SQL, "route");
}
function tripQuery(db: EntityManager, staff: boolean) {
  const query = withRouteEndpoints(
    db
      .getRepository(TripEntity)
      .createQueryBuilder("t")
      .innerJoin(RouteEntity, "r", "r.id = t.route_id"),
  )
    .select("t.id", "id")
    .addSelect(ROUTE_SQL, "route")
    .addSelect("t.departure_at", "departureAt")
    .addSelect("t.arrival_at", "arrivalAt")
    .addSelect("t.departure_zone", "departureTimeZone")
    .addSelect("t.arrival_zone", "arrivalTimeZone")
    .addSelect("t.capacity", "capacity")
    .addSelect("t.base_price::text", "basePrice")
    .addSelect("'MXN'", "currency");
  if (staff)
    query
      .addSelect("t.sales_status", "salesStatus")
      .addSelect("t.revision", "revision")
      .addSelect("t.first_reserved_at", "firstReservedAt");
  return query;
}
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
export class CatalogueService {
  constructor(
    private readonly core: Core,
    private readonly accounts: AccountsService,
  ) {}

  async trip(
    db: EntityManager,
    id: string,
    options: { staff?: boolean; public?: boolean } = {},
  ) {
    return found(
      await tripQuery(db, !!options.staff)
        .where("t.id = :id", { id })
        .andWhere(
          options.public
            ? "t.sales_status = 'open' AND t.departure_at > clock_timestamp()"
            : "TRUE",
        )
        .getRawOne<StaffTripView>(),
    );
  }

  async seats(db: EntityManager, id: string) {
    return db
      .getRepository(SeatEntity)
      .createQueryBuilder("s")
      .leftJoin(HoldEntity, "h", "h.id=s.hold_id")
      .select("s.id", "id")
      .addSelect("s.seat_number", "seatNumber")
      .addSelect(
        "CASE WHEN s.purchased_seat_id IS NOT NULL THEN 'purchased' WHEN h.status='held' AND h.expires_at>statement_timestamp() THEN 'held' ELSE 'available' END",
        "status",
      )
      .where("s.trip_id=:p1", { p1: id })
      .orderBy("s.seat_number")
      .getRawMany<
        Pick<SeatEntity, "id"> & { seatNumber: number } & { status: string }
      >();
  }

  async lockTrip(db: EntityManager, id: string) {
    return found(
      await db
        .getRepository(TripEntity)
        .findOne({ where: { id: id }, lock: { mode: "pessimistic_write" } }),
    );
  }

  async states(q: PageQueryDto) {
    const page = this.core.page(q, "states");
    const states = await this.core.db.manager
      .getRepository(StateEntity)
      .createQueryBuilder("record")
      .select("record.id", "id")
      .addSelect("record.name", "name")
      .where("(CAST(:p1 AS uuid) IS NULL OR id>:p1)", { p1: page.after })
      .orderBy("id")
      .limit(page.limit + 1)
      .getRawMany<Pick<StateEntity, "id"> & Pick<StateEntity, "name">>();
    return this.core.list(states, page, (s) => s.id);
  }

  async routes(q: RouteListDto) {
    const filters = {
      originStateId:
        q.originStateId === undefined ? null : uuid(q.originStateId),
      destinationStateId:
        q.destinationStateId === undefined ? null : uuid(q.destinationStateId),
    };
    const page = this.core.page(q, "routes", filters);
    const list = await routeQuery(this.core.db.manager)
      .where("(CAST(:after AS uuid) IS NULL OR r.id > :after)", {
        after: page.after,
      })
      .andWhere("(CAST(:origin AS uuid) IS NULL OR r.origin_id = :origin)", {
        origin: filters.originStateId,
      })
      .andWhere(
        "(CAST(:destination AS uuid) IS NULL OR r.destination_id = :destination)",
        { destination: filters.destinationStateId },
      )
      .orderBy("r.id")
      .limit(page.limit + 1)
      .getRawMany<{ route: RouteView }>();
    return this.core.list(
      list.map((x) => x.route),
      page,
      (x) => x.id,
    );
  }

  private async route(db: EntityManager, id: string) {
    return found(
      await routeQuery(db)
        .where("r.id = :id", { id })
        .getRawOne<{ route: RouteView }>(),
    ).route;
  }

  async routeDetail(id: string) {
    return this.core.data(await this.route(this.core.db.manager, uuid(id)));
  }

  createState(req: RequestContext, body: StateDto) {
    return this.state(req, undefined, body);
  }

  editState(req: RequestContext, raw: string, body: StateDto) {
    return this.state(req, raw, body);
  }

  private async state(
    req: RequestContext,
    raw: string | undefined,
    body: StateDto,
  ) {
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
          (await tx
            .getRepository(TripEntity)
            .createQueryBuilder("t")
            .innerJoin(RouteEntity, "r", "r.id=t.route_id")
            .select("t.id", "id")
            .where(
              "(r.origin_id=:p1 OR r.destination_id=:p1) AND t.first_reserved_at IS NOT NULL",
              { p1: id },
            )
            .limit(1)
            .getRawOne<Pick<TripEntity, "id">>())
        )
          fail(409, "TRIP_LOCKED");
        const state = found(
          await (id
            ? returnedRow<Pick<StateEntity, "id" | "name">>(
                tx
                  .getRepository(StateEntity)
                  .createQueryBuilder()
                  .update()
                  .set({ name: name })
                  .where("id=:p1", { p1: id })
                  .returning(["id", "name"])
                  .execute(),
              )
            : returnedRow<Pick<StateEntity, "id" | "name">>(
                tx
                  .getRepository(StateEntity)
                  .createQueryBuilder()
                  .insert()
                  .values({ name: name })
                  .returning(["id", "name"])
                  .execute(),
              )),
        );
        await audit(tx, a.id, state.id, id ? "state.edit" : "state.create");
        return { id: state.id, name: state.name };
      }),
    );
  }

  async createRoute(req: RequestContext, body: CreateRouteDto) {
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
        const inserted = await returnedRow<Pick<RouteEntity, "id">>(
          tx
            .getRepository(RouteEntity)
            .createQueryBuilder()
            .insert()
            .values({ origin_id: origin, destination_id: destination })
            .orIgnore()
            .returning(["id"])
            .execute(),
        );
        if (!inserted) {
          const existing = found(
            await tx
              .getRepository(RouteEntity)
              .createQueryBuilder("record")
              .select("record.id", "id")
              .where("origin_id=:p1 AND destination_id=:p2", {
                p1: origin,
                p2: destination,
              })
              .getRawOne<Pick<RouteEntity, "id">>(),
          );
          fail(409, "DUPLICATE_RESOURCE", { routeId: existing.id });
        }
        await audit(tx, a.id, inserted.id, "route.create");
        return this.route(tx, inserted.id);
      }),
    );
  }

  private async trips(q: StaffTripListDto, staff: boolean, db: EntityManager) {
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
    const list = await tripQuery(db, staff)
      .where("(CAST(:after AS uuid) IS NULL OR t.id > :after)", {
        after: page.after,
      })
      .andWhere("(CAST(:routeId AS uuid) IS NULL OR t.route_id = :routeId)", {
        routeId: filters.routeId,
      })
      .andWhere(
        "(CAST(:departureFrom AS timestamptz) IS NULL OR t.departure_at >= :departureFrom)",
        { departureFrom: filters.departureFrom },
      )
      .andWhere(
        "(CAST(:departureTo AS timestamptz) IS NULL OR t.departure_at < :departureTo)",
        { departureTo: filters.departureTo },
      )
      .andWhere(
        "(CAST(:salesStatus AS text) IS NULL OR t.sales_status = :salesStatus)",
        { salesStatus: staff ? filters.salesStatus : "open" },
      )
      .andWhere(staff ? "TRUE" : "t.departure_at > statement_timestamp()")
      .orderBy("t.id")
      .limit(page.limit + 1)
      .getRawMany<TripView>();
    return this.core.list(list, page, (x) => x.id, db);
  }

  publicTrips(q: TripListDto) {
    return this.trips(q, false, this.core.db.manager);
  }

  staffTrips(req: RequestContext, q: StaffTripListDto) {
    return this.core.db.transaction(async (tx) => {
      await this.accounts.actor(tx, req, { staff: "employee" });
      return this.trips(q, true, tx);
    });
  }

  async publicTrip(id: string) {
    return this.core.data(
      await this.trip(this.core.db.manager, uuid(id), {
        public: true,
      }),
    );
  }

  async publicSeats(raw: string) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction("REPEATABLE READ", async (tx) => {
        await this.trip(tx, id, { public: true });
        return { tripId: id, seats: await this.seats(tx, id) };
      }),
    );
  }

  async staffTrip(req: RequestContext, raw: string) {
    const id = uuid(raw);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        await this.accounts.actor(tx, req, { staff: "employee" });
        return {
          ...(await this.trip(tx, id, { staff: true })),
          seats: await this.seats(tx, id),
        };
      }),
    );
  }

  private tripWrite(
    req: RequestContext,
    body: TripDto | UpdateTripDto,
    id?: string,
  ) {
    const names = [
      "routeId",
      "departureAt",
      "arrivalAt",
      "departureTimeZone",
      "arrivalTimeZone",
      "capacity",
      "basePrice",
    ] as const;

    if (!names.some((name) => body[name] !== undefined))
      fail(400, "VALIDATION_ERROR");
    const revision = id && "revision" in body ? body.revision : null;
    const read = <T>(name: keyof TripDto, parse: (value: unknown) => T) =>
      body[name] === undefined && id ? null : parse(body[name]);
    const values = {
      route_id: read("routeId", uuid) ?? undefined,
      departure_at: read("departureAt", instant) ?? undefined,
      arrival_at: read("arrivalAt", instant) ?? undefined,
      departure_zone: read("departureTimeZone", zone) ?? undefined,
      arrival_zone: read("arrivalTimeZone", zone) ?? undefined,
      capacity: read("capacity", (v) => integer(v, 1000)) ?? undefined,
      base_price: read("basePrice", money) ?? undefined,
    };
    return this.core.db.transaction(async (tx) => {
      const a = await this.accounts.actor(tx, req, {
        staff: "employee",
        write: true,
      });
      await lock(tx, "catalogue", true);
      const current = id ? await this.lockTrip(tx, id) : null;
      if (current?.first_reserved_at) fail(409, "TRIP_LOCKED");
      if (current && current.revision !== revision) fail(409, "STALE_REVISION");
      const trip = found(
        await (id
          ? returnedRow<Pick<TripEntity, "id" | "capacity">>(
              tx
                .getRepository(TripEntity)
                .createQueryBuilder()
                .update()
                .set({ ...values, revision: () => "revision + 1" })
                .where({ id })
                .returning(["id", "capacity"])
                .execute(),
            )
          : returnedRow<Pick<TripEntity, "id" | "capacity">>(
              tx
                .getRepository(TripEntity)
                .createQueryBuilder()
                .insert()
                .values(values)
                .returning(["id", "capacity"])
                .execute(),
            )),
      );
      if (!current || current.capacity !== trip.capacity) {
        await tx.getRepository(SeatEntity).delete({ trip_id: trip.id });
        await tx.getRepository(SeatEntity).insert(
          Array.from({ length: trip.capacity }, (_, index) => ({
            trip_id: trip.id,
            seat_number: index + 1,
          })),
        );
      }
      await audit(tx, a.id, trip.id, id ? "trip.edit" : "trip.create");
      return this.trip(tx, trip.id, { staff: true });
    });
  }

  async createTrip(req: RequestContext, body: TripDto) {
    return this.core.data(await this.tripWrite(req, body));
  }

  async editTrip(req: RequestContext, raw: string, body: UpdateTripDto) {
    return this.core.data(await this.tripWrite(req, body, uuid(raw)));
  }

  async sale(
    req: RequestContext,
    raw: string,
    action: string,
    body: TripRevisionDto,
  ) {
    const id = uuid(raw);
    if (action !== "publish" && action !== "close") fail(404, "NOT_FOUND");

    const revision = integer(body.revision);
    return this.core.data(
      await this.core.db.transaction(async (tx) => {
        const a = await this.accounts.actor(tx, req, {
          staff: "employee",
          write: true,
        });
        const trip = await this.lockTrip(tx, id);
        if (trip.revision !== revision) fail(409, "STALE_REVISION");
        const publish = action === "publish";
        if (
          trip.sales_status !== (publish ? "draft" : "open") ||
          (publish && trip.departure_at <= (await now(tx)))
        )
          fail(409, "TRIP_UNAVAILABLE");
        await tx.getRepository(TripEntity).update(
          { id: id },
          {
            sales_status: publish ? "open" : "closed",
            revision: () => "revision+1",
          },
        );
        await audit(tx, a.id, id, "trip." + action);
        return this.trip(tx, id, { staff: true });
      }),
    );
  }
}
