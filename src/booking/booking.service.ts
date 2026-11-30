import type { RequestContext } from "../config/request-context";
import { Injectable } from "@nestjs/common";
import { EntityManager, In, IsNull } from "typeorm";
import { AccountsService } from "../accounts/accounts.service";
import {
  CatalogueService,
  type TripView,
} from "../catalogue/catalogue.service";
import { EmptyBodyDto, PageQueryDto } from "../config/request.dto";
import {
  CartEntity,
  HoldEntity,
  PurchaseEntity,
  PurchasedSeatEntity,
  SeatEntity,
  SubmissionEntity,
  TicketEntity,
  TripEntity,
} from "../database/entities";
import { multiplyFare, returnedRow } from "../database/results";
import {
  Core,
  choice,
  command,
  fail,
  found,
  integer,
  key,
  lock,
  now,
  remember,
  replay,
  string,
  uuid,
} from "../v1/core";
import {
  CheckoutDto,
  HoldSeatDto,
  IssueTicketsDto,
  PurchaseListDto,
  SetPassengerCountDto,
  TripHistoryDto,
} from "./dto/booking.dto";
const PURCHASE_STATUS = [
  "passenger_details_required",
  "tickets_issued",
  "cancelled",
  "departed_unissued",
] as const;
type TicketRow = Pick<PurchasedSeatEntity, "id"> &
  Pick<SeatEntity, "seat_number"> & {
    ticket_id: string | null;
    passenger_name: string | null;
    issued_at: Date | null;
    ticket_cancelled_at: Date | null;
  };

const STATUS_SQL = `CASE WHEN count(i.id) FILTER(WHERE i.cancelled_at IS NULL)=0 THEN 'cancelled'
  WHEN count(i.id) FILTER(WHERE i.cancelled_at IS NULL AND tk.id IS NULL)=0 THEN 'tickets_issued'
  WHEN t.departure_at<=:time THEN 'departed_unissued' ELSE 'passenger_details_required' END`;
@Injectable()
export class BookingService {
  constructor(
    private readonly core: Core,
    private readonly accounts: AccountsService,
    private readonly catalogue: CatalogueService,
  ) {}

  private async allocatePurchase(
    db: EntityManager,
    purchaseId: string,
    holds: HoldEntity[],
  ) {
    const items = db.getRepository(PurchasedSeatEntity);
    await items.insert(
      holds.map((hold) => ({
        purchase_id: purchaseId,
        trip_id: hold.trip_id,
        seat_id: hold.seat_id,
        hold_id: hold.id,
        unit_price: hold.unit_price,
      })),
    );
    const itemForSeat = items
      .createQueryBuilder("item")
      .select("item.id")
      .where("item.purchase_id = :purchaseId", { purchaseId })
      .andWhere("item.seat_id = seats.id");
    await db
      .getRepository(SeatEntity)
      .createQueryBuilder()
      .update()
      .set({
        hold_id: null,
        purchased_seat_id: () => "(" + itemForSeat.getQuery() + ")",
      })
      .where({ id: In(holds.map((hold) => hold.seat_id)) })
      .setParameters(itemForSeat.getParameters())
      .execute();
  }

  ownedCart(db: EntityManager, id: string, buyer: string) {
    return db
      .getRepository(CartEntity)
      .findOneBy({ id: id, buyer_id: buyer })
      .then(found);
  }

  ownedPurchase(db: EntityManager, id: string, buyer: string) {
    return db
      .getRepository(PurchaseEntity)
      .findOneBy({ id: id, buyer_id: buyer })
      .then(found);
  }

  live(db: EntityManager, id: string, time: Date) {
    return db
      .getRepository(HoldEntity)
      .createQueryBuilder("h")
      .innerJoin(SeatEntity, "s", "s.hold_id=h.id")
      .select("h.*")
      .addSelect("s.seat_number", "seat_number")
      .where("h.cart_id=:p1 AND h.status='held' AND h.expires_at>:p2", {
        p1: id,
        p2: time,
      })
      .orderBy("s.seat_number")
      .getRawMany<HoldEntity & Pick<SeatEntity, "seat_number">>();
  }

  async holdView(db: EntityManager, id: string, cartId: string, time: Date) {
    return found(
      await db
        .getRepository(HoldEntity)
        .createQueryBuilder("h")
        .innerJoin(SeatEntity, "s", "s.id=h.seat_id")
        .select("h.id", "id")
        .addSelect("h.seat_id", "seatId")
        .addSelect("s.seat_number", "seatNumber")
        .addSelect("h.unit_price::text", "unitPrice")
        .addSelect("'MXN'", "currency")
        .addSelect(
          "CASE WHEN h.status='held' AND expires_at<=:p3 THEN 'expired' ELSE h.status END",
          "status",
        )
        .setParameters({ p3: time })
        .addSelect("h.expires_at", "expiresAt")
        .where("h.id=:p1 AND h.cart_id=:p2", { p1: id, p2: cartId })
        .getRawOne<
          Pick<HoldEntity, "id"> & { seatId: string } & {
            seatNumber: number;
          } & { unitPrice: string } & { currency: "MXN" } & {
            status: string;
          } & { expiresAt: Date }
        >(),
    );
  }

  async cartView(db: EntityManager, c: CartEntity, time: Date) {
    const trip = await this.catalogue.trip(db, c.trip_id, { staff: true });
    const { salesStatus, revision, firstReservedAt, ...itinerary } = trip;
    const liveHolds = (await this.live(db, c.id, time)).map((h) => ({
      id: h.id,
      seatId: h.seat_id,
      seatNumber: h.seat_number,
      unitPrice: h.unit_price,
      currency: "MXN",
      status: "held",
      expiresAt: h.expires_at,
    }));
    const total = found(
      await { amount: multiplyFare(itinerary.basePrice, c.passenger_count) },
    );
    return {
      id: c.id,
      trip: itinerary,
      tripSalesStatus: salesStatus,
      passengerCount: c.passenger_count,
      revision: c.revision,
      liveHolds,
      totalAmount: total.amount,
      currency: "MXN",
    };
  }

  async purchaseList(
    db: EntityManager,
    buyer: string,
    time: Date,
    after: string | null,
    limit: number,
    status: string | null,
    scope: string | null,
  ) {
    return db
      .getRepository(PurchaseEntity)
      .createQueryBuilder("p")
      .innerJoin(TripEntity, "t", "t.id = p.trip_id")
      .innerJoin(PurchasedSeatEntity, "i", "i.purchase_id = p.id")
      .leftJoin(TicketEntity, "tk", "tk.item_id = i.id")
      .select("p.id", "id")
      .addSelect("p.trip_id", "trip_id")
      .addSelect("p.purchased_at", "purchased_at")
      .addSelect(STATUS_SQL, "status")
      .addSelect(
        "count(i.id) FILTER (WHERE i.cancelled_at IS NULL)::integer",
        "remaining",
      )
      .where("p.buyer_id = :buyer", { buyer })
      .andWhere("(CAST(:after AS uuid) IS NULL OR p.id > :after)", { after })
      .groupBy("p.id")
      .addGroupBy("t.departure_at")
      .having(
        "(CAST(:status AS text) IS NULL OR (" + STATUS_SQL + ") = :status)",
        { status, time },
      )
      .andHaving(
        "(CAST(:scope AS text) IS NULL OR (:scope = 'upcoming' AND (" +
          STATUS_SQL +
          ") <> 'cancelled' AND t.departure_at > :time) OR (:scope = 'history' AND ((" +
          STATUS_SQL +
          ") = 'cancelled' OR t.departure_at <= :time)))",
        { scope },
      )
      .orderBy("p.id")
      .limit(limit)
      .getRawMany<{
        id: string;
        trip_id: string;
        purchased_at: Date;
        status: (typeof PURCHASE_STATUS)[number];
        remaining: number;
      }>();
  }

  private ticketView(row: TicketRow, trip: TripView) {
    return {
      id: row.ticket_id,
      purchasedSeatId: row.id,
      passengerFullName: row.passenger_name,
      seatNumber: row.seat_number,
      trip,
      issuedAt: row.issued_at,
      status: row.ticket_cancelled_at ? "cancelled" : "valid",
      qrPayload: row.ticket_id,
    };
  }

  async ticketById(db: EntityManager, id: string, buyer: string) {
    const row = found(
      await db
        .getRepository(TicketEntity)
        .createQueryBuilder("t")
        .innerJoin(PurchasedSeatEntity, "i", "i.id=t.item_id")
        .innerJoin(SeatEntity, "s", "s.id=i.seat_id")
        .innerJoin(PurchaseEntity, "p", "p.id=i.purchase_id")
        .select("i.id", "id")
        .addSelect("i.trip_id", "trip_id")
        .addSelect("s.seat_number", "seat_number")
        .addSelect("t.id", "ticket_id")
        .addSelect("t.passenger_name", "passenger_name")
        .addSelect("t.issued_at", "issued_at")
        .addSelect("t.cancelled_at", "ticket_cancelled_at")
        .where("t.id=:p1 AND p.buyer_id=:p2", { p1: id, p2: buyer })
        .getRawOne<TicketRow & Pick<PurchasedSeatEntity, "trip_id">>(),
    );
    return this.ticketView(row, await this.catalogue.trip(db, row.trip_id));
  }

  async purchaseView(db: EntityManager, p: PurchaseEntity, time: Date) {
    const trip = await this.catalogue.trip(db, p.trip_id);
    const total = found(
      await db
        .getRepository(PurchasedSeatEntity)
        .createQueryBuilder("record")
        .select("sum(unit_price)::text", "amount")
        .where("purchase_id=:p1", { p1: p.id })
        .getRawOne<{ amount: string | null }>(),
    );
    const items = (
      await db
        .getRepository(PurchasedSeatEntity)
        .createQueryBuilder("i")
        .innerJoin(SeatEntity, "s", "s.id=i.seat_id")
        .leftJoin(TicketEntity, "t", "t.item_id=i.id")
        .select("i.*")
        .addSelect("s.seat_number", "seat_number")
        .addSelect("t.id", "ticket_id")
        .addSelect("t.passenger_name", "passenger_name")
        .addSelect("t.issued_at", "issued_at")
        .addSelect("t.cancelled_at", "ticket_cancelled_at")
        .where("i.purchase_id=:p1", { p1: p.id })
        .orderBy("s.seat_number")
        .getRawMany<PurchasedSeatEntity & TicketRow>()
    ).map((row) => ({
      id: row.id,
      seatId: row.seat_id,
      seatNumber: row.seat_number,
      unitPrice: row.unit_price,
      cancelledAt: row.cancelled_at,
      ticket: row.ticket_id ? this.ticketView(row, trip) : null,
    }));
    const remaining = items.filter((i) => !i.cancelledAt);
    const status =
      remaining.length === 0
        ? "cancelled"
        : remaining.every((i) => i.ticket)
          ? "tickets_issued"
          : trip.departureAt <= time
            ? "departed_unissued"
            : "passenger_details_required";
    return {
      id: p.id,
      cartId: p.cart_id,
      trip,
      purchasedAt: p.purchased_at,
      totalAmount: total.amount,
      currency: "MXN",
      paymentMode: "no_charge",
      status,
      items,
    };
  }

  private read<T>(
    req: RequestContext,
    callback: (tx: EntityManager, buyer: string, time: Date) => Promise<T>,
  ) {
    return this.core.db.transaction("REPEATABLE READ", async (tx) => {
      const { id } = await this.accounts.actor(tx, req, { customer: true });
      return callback(tx, id, await now(tx));
    });
  }

  private write<T>(
    req: RequestContext,
    callback: (tx: EntityManager, buyer: string) => Promise<T>,
  ) {
    return this.core.db.transaction(async (tx) => {
      const { id } = await this.accounts.actor(tx, req, {
        customer: true,
        write: true,
        lockAccount: true,
      });
      return callback(tx, id);
    });
  }

  private async saved(result: { data: unknown; replayed?: boolean }) {
    return {
      replayed: !!result.replayed,
      body: await this.core.data(result.data),
    };
  }

  cart(req: RequestContext, q: PageQueryDto) {
    return this.read(req, async (tx, buyer, time) => {
      const page = this.core.page(q, "cart:" + buyer);
      const liveHolds = tx
        .getRepository(HoldEntity)
        .createQueryBuilder("h")
        .select("1")
        .innerJoin(SeatEntity, "s", "s.hold_id=h.id")
        .where("h.cart_id=c.id AND h.status='held' AND h.expires_at>:time", {
          time,
        });
      const carts = await tx
        .getRepository(CartEntity)
        .createQueryBuilder("c")
        .innerJoin(TripEntity, "t", "t.id=c.trip_id")
        .select("c.*")
        .where(
          "c.buyer_id=:buyer AND NOT c.checked_out AND (CAST(:after AS uuid) IS NULL OR c.id>:after) AND t.departure_at>:time",
          { buyer, after: page.after, time },
        )
        .andWhere(
          "(t.sales_status='open' OR EXISTS (" + liveHolds.getQuery() + "))",
          liveHolds.getParameters(),
        )
        .orderBy("c.id")
        .limit(page.limit + 1)
        .getRawMany<CartEntity>();
      return this.core.list(
        await Promise.all(carts.map((c) => this.cartView(tx, c, time))),
        page,
        (c) => c.id,
        tx,
      );
    });
  }

  async count(req: RequestContext, raw: string, body: SetPassengerCountDto) {
    const tripId = uuid(raw),
      count = integer(body.passengerCount);
    const expectedId = body.cartId === undefined ? null : uuid(body.cartId);
    const revision =
      body.revision === undefined ? null : integer(body.revision);
    if ((expectedId === null) !== (revision === null))
      fail(400, "VALIDATION_ERROR");
    const result = await this.write(req, async (tx, buyer) => {
      const trip = await this.catalogue.lockTrip(tx, tripId),
        time = await now(tx);
      if (trip.sales_status !== "open" || trip.departure_at <= time)
        fail(409, "TRIP_UNAVAILABLE");
      if (count > trip.capacity) fail(400, "VALIDATION_ERROR");
      const current = await tx.getRepository(CartEntity).findOne({
        where: { buyer_id: buyer, trip_id: tripId, checked_out: false },
        lock: { mode: "pessimistic_write" },
      });
      if (
        (current?.id ?? null) !== expectedId ||
        (current && current.revision !== revision)
      )
        fail(409, "CART_CHANGED");
      if (current && (await this.live(tx, current.id, time)).length > count)
        fail(409, "CART_CHANGED");
      const cart = found(
        await (current
          ? returnedRow<CartEntity>(
              tx
                .getRepository(CartEntity)
                .createQueryBuilder()
                .update()
                .set({ passenger_count: count, revision: () => "revision+1" })
                .where("id=:p1", { p1: current.id })
                .returning("*")
                .execute(),
            )
          : returnedRow<CartEntity>(
              tx
                .getRepository(CartEntity)
                .createQueryBuilder()
                .insert()
                .values({
                  buyer_id: buyer,
                  trip_id: tripId,
                  passenger_count: count,
                })
                .returning("*")
                .execute(),
            )),
      );
      return {
        data: await this.cartView(tx, cart, time),
        replayed: !!current,
      };
    });
    return {
      replayed: result.replayed,
      body: await this.core.data(result.data),
    };
  }

  async hold(req: RequestContext, raw: string, body: HoldSeatDto) {
    const cartId = uuid(raw),
      seatId = uuid(body.seatId),
      k = key(req);
    return this.saved(
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "hold", k, [cartId, seatId]);
        const old = await replay(tx, c);
        if (old)
          return {
            data: await this.holdView(tx, old, cartId, await now(tx)),
            replayed: true,
          };
        if (
          !(await tx
            .getRepository(SubmissionEntity)
            .createQueryBuilder("record")
            .select("record.id", "id")
            .where("applicant_id=:p1 AND status='approved'", { p1: buyer })
            .getRawOne<Pick<SubmissionEntity, "id">>())
        )
          fail(403, "IDENTITY_REQUIRED");
        const cart = await this.ownedCart(tx, cartId, buyer);
        await lock(tx, "catalogue", true);
        const trip = await this.catalogue.lockTrip(tx, cart.trip_id);
        const seat = await tx.getRepository(SeatEntity).findOne({
          where: { id: seatId, trip_id: cart.trip_id },
          lock: { mode: "pessimistic_write" },
        });
        const time = await now(tx);
        if (!seat) fail(400, "VALIDATION_ERROR");
        if (trip.sales_status !== "open" || trip.departure_at <= time)
          fail(409, "TRIP_UNAVAILABLE");
        if (cart.checked_out)
          fail(409, "CART_ALREADY_CHECKED_OUT", {
            purchaseId: found(
              await tx
                .getRepository(PurchaseEntity)
                .createQueryBuilder("record")
                .select("record.id", "id")
                .where("cart_id=:p1", { p1: cartId })
                .getRawOne<Pick<PurchaseEntity, "id">>(),
            ).id,
          });
        if (seat.purchased_seat_id) fail(409, "SEAT_UNAVAILABLE");
        if (seat.hold_id) {
          const previous = found(
            await tx
              .getRepository(HoldEntity)
              .createQueryBuilder("record")
              .select("record.status", "status")
              .addSelect("record.expires_at", "expires_at")
              .where("id=:p1", { p1: seat.hold_id })
              .getRawOne<
                Pick<HoldEntity, "status"> & Pick<HoldEntity, "expires_at">
              >(),
          );
          if (previous.status === "held" && previous.expires_at > time)
            fail(409, "SEAT_UNAVAILABLE");
          await tx
            .getRepository(HoldEntity)
            .update(
              { id: seat.hold_id, status: "held" },
              { status: "expired", ended_at: time },
            );
        }
        if ((await this.live(tx, cartId, time)).length >= cart.passenger_count)
          fail(409, "CART_CHANGED");
        const h = found(
          await returnedRow<Pick<HoldEntity, "id">>(
            tx
              .getRepository(HoldEntity)
              .createQueryBuilder()
              .insert()
              .values({
                cart_id: cartId,
                trip_id: cart.trip_id,
                seat_id: seatId,
                unit_price: trip.base_price,
                created_at: time,
                expires_at: () =>
                  "CAST(:p5 AS timestamptz)+interval '10 minutes'",
              })
              .setParameters({ p5: time })
              .returning(["id"])
              .execute(),
          ),
        );
        await tx
          .getRepository(SeatEntity)
          .update({ id: seatId }, { hold_id: h.id });
        await tx
          .getRepository(CartEntity)
          .update({ id: cartId }, { revision: () => "revision+1" });
        await tx
          .getRepository(TripEntity)
          .update(
            { id: cart.trip_id, first_reserved_at: IsNull() },
            { first_reserved_at: time, revision: () => "revision+1" },
          );
        await remember(tx, c, h.id);
        return { data: await this.holdView(tx, h.id, cartId, time) };
      }),
    );
  }

  async release(
    req: RequestContext,
    raw: string,
    rawHold: string,
    body: EmptyBodyDto,
  ) {
    const cartId = uuid(raw),
      holdId = uuid(rawHold);
    return this.core.data(
      await this.write(req, async (tx, buyer) => {
        const cart = await this.ownedCart(tx, cartId, buyer);
        await this.catalogue.lockTrip(tx, cart.trip_id);
        const hold = found(
          await tx.getRepository(HoldEntity).findOne({
            where: { id: holdId, cart_id: cartId },
            lock: { mode: "pessimistic_write" },
          }),
        );
        const time = await now(tx);
        if (hold.status === "purchased")
          fail(409, "HOLD_ALREADY_PURCHASED", {
            purchaseId: found(
              await tx
                .getRepository(PurchaseEntity)
                .createQueryBuilder("record")
                .select("record.id", "id")
                .where("cart_id=:p1", { p1: cartId })
                .getRawOne<Pick<PurchaseEntity, "id">>(),
            ).id,
          });
        if (hold.status === "held") {
          await tx
            .getRepository(SeatEntity)
            .update({ id: hold.seat_id, hold_id: holdId }, { hold_id: null });
          await tx.getRepository(HoldEntity).update(
            { id: holdId },
            {
              status: hold.expires_at <= time ? "expired" : "released",
              ended_at: time,
            },
          );
          await tx
            .getRepository(CartEntity)
            .update({ id: cartId }, { revision: () => "revision+1" });
        }
        return this.holdView(tx, holdId, cartId, time);
      }),
    );
  }

  async checkout(req: RequestContext, raw: string, body: CheckoutDto) {
    const cartId = uuid(raw),
      revision = integer(body.revision),
      k = key(req);
    if (!Array.isArray(body.holdIds) || body.holdIds.length > 1000)
      fail(400, "VALIDATION_ERROR");
    const ids = body.holdIds.map(uuid).sort();
    if (new Set(ids).size !== ids.length) fail(400, "VALIDATION_ERROR");
    return this.saved(
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "checkout", k, [cartId, revision, ids]),
          old = await replay(tx, c);
        if (old)
          return {
            data: await this.purchaseView(
              tx,
              await this.ownedPurchase(tx, old, buyer),
              await now(tx),
            ),
            replayed: true,
          };
        const cart = await this.ownedCart(tx, cartId, buyer);
        const trip = await this.catalogue.lockTrip(tx, cart.trip_id);
        const time = await now(tx);
        if (cart.checked_out)
          fail(409, "CART_ALREADY_CHECKED_OUT", {
            purchaseId: found(
              await tx
                .getRepository(PurchaseEntity)
                .createQueryBuilder("record")
                .select("record.id", "id")
                .where("cart_id=:p1", { p1: cartId })
                .getRawOne<Pick<PurchaseEntity, "id">>(),
            ).id,
          });
        if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
        const provided = await tx
          .getRepository(HoldEntity)
          .createQueryBuilder("record")
          .select("record.id", "id")
          .addSelect("record.status", "status")
          .addSelect("record.expires_at", "expires_at")
          .where("id=ANY(CAST(:p1 AS uuid[])) AND cart_id=:p2", {
            p1: ids,
            p2: cartId,
          })
          .getRawMany<
            Pick<HoldEntity, "id"> &
              Pick<HoldEntity, "status"> &
              Pick<HoldEntity, "expires_at">
          >();
        if (provided.length !== ids.length) fail(409, "CART_CHANGED");
        if (
          provided.some(
            (h) =>
              h.status === "expired" ||
              (h.status === "held" && h.expires_at <= time),
          )
        )
          fail(409, "HOLD_EXPIRED");
        if (cart.revision !== revision) fail(409, "CART_CHANGED");
        const live = await this.live(tx, cartId, time);
        if (live.length !== cart.passenger_count) fail(409, "CART_INCOMPLETE");
        if (
          live
            .map((h) => h.id)
            .sort()
            .join() !== ids.join()
        )
          fail(409, "CART_CHANGED");
        const purchase = found(
          await returnedRow<PurchaseEntity>(
            tx
              .getRepository(PurchaseEntity)
              .createQueryBuilder()
              .insert()
              .values({
                cart_id: cartId,
                buyer_id: buyer,
                trip_id: cart.trip_id,
                purchased_at: time,
              })
              .returning("*")
              .execute(),
          ),
        );
        await this.allocatePurchase(tx, purchase.id, live);
        await tx
          .getRepository(HoldEntity)
          .update({ id: In(ids) }, { status: "purchased", ended_at: time });
        await tx
          .getRepository(CartEntity)
          .update(
            { id: cartId },
            { checked_out: true, revision: () => "revision+1" },
          );
        await remember(tx, c, purchase.id);
        return { data: await this.purchaseView(tx, purchase, time) };
      }),
    );
  }

  purchases(req: RequestContext, q: PurchaseListDto) {
    return this.read(req, async (tx, buyer, time) => {
      const status =
        q.status === undefined ? null : choice(q.status, PURCHASE_STATUS);
      const page = this.core.page(q, "purchases:" + buyer, { status });
      const records = await this.purchaseList(
        tx,
        buyer,
        time,
        page.after,
        page.limit + 1,
        status,
        null,
      );
      const list = await Promise.all(
        records.map((r) =>
          this.ownedPurchase(tx, r.id, buyer).then((p) =>
            this.purchaseView(tx, p, time),
          ),
        ),
      );
      return this.core.list(list, page, (p) => p.id, tx);
    });
  }

  purchase(req: RequestContext, raw: string) {
    return this.read(req, async (tx, buyer, time) =>
      this.core.data(
        await this.purchaseView(
          tx,
          await this.ownedPurchase(tx, uuid(raw), buyer),
          time,
        ),
        tx,
      ),
    );
  }

  trips(req: RequestContext, q: TripHistoryDto) {
    return this.read(req, async (tx, buyer, time) => {
      const scope = choice(q.scope, ["upcoming", "history"] as const);
      const page = this.core.page(q, "history:" + buyer, { scope });
      const records = await this.purchaseList(
        tx,
        buyer,
        time,
        page.after,
        page.limit + 1,
        null,
        scope,
      );
      const list = await Promise.all(
        records.map(async (r) => ({
          purchaseId: r.id,
          trip: await this.catalogue.trip(tx, r.trip_id),
          purchasedAt: r.purchased_at,
          purchaseStatus: r.status,
          remainingSeatCount: r.remaining,
        })),
      );
      return this.core.list(list, page, (p) => p.purchaseId, tx);
    });
  }

  ticket(req: RequestContext, raw: string) {
    return this.read(req, async (tx, buyer) =>
      this.core.data(await this.ticketById(tx, uuid(raw), buyer), tx),
    );
  }

  async issue(req: RequestContext, raw: string, body: IssueTicketsDto) {
    const purchaseId = uuid(raw),
      k = key(req);
    if (
      !Array.isArray(body.passengers) ||
      !body.passengers.length ||
      body.passengers.length > 1000
    )
      fail(400, "VALIDATION_ERROR");
    const passengers = body.passengers
      .map((entry) => {
        return {
          id: uuid(entry.purchasedSeatId),
          name: string(entry.fullName),
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
    const ids = passengers.map((p) => p.id);
    if (new Set(ids).size !== ids.length) fail(400, "VALIDATION_ERROR");
    return this.saved(
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "issue", k, [purchaseId, passengers]),
          old = await replay(tx, c);
        const purchase = await this.ownedPurchase(tx, purchaseId, buyer);
        if (old)
          return {
            data: await this.purchaseView(tx, purchase, await now(tx)),
            replayed: true,
          };
        const trip = await this.catalogue.lockTrip(tx, purchase.trip_id);
        const time = await now(tx);
        if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
        const items = await tx
          .getRepository(PurchasedSeatEntity)
          .createQueryBuilder("i")
          .leftJoin(TicketEntity, "t", "t.item_id=i.id")
          .select("i.id", "id")
          .addSelect("t.id", "ticket_id")
          .where("i.purchase_id=:p1 AND i.cancelled_at IS NULL", {
            p1: purchaseId,
          })
          .orderBy("i.id")
          .getRawMany<
            Pick<PurchasedSeatEntity, "id"> & { ticket_id: string | null }
          >();
        if (items.map((i) => i.id).join() !== ids.join())
          fail(409, "PURCHASE_CHANGED");
        if (items.some((i) => i.ticket_id)) fail(409, "ALREADY_ISSUED");
        await tx.getRepository(TicketEntity).insert(
          passengers.map(({ id, name }) => ({
            item_id: id,
            passenger_name: name,
            issued_at: time,
          })),
        );
        await remember(tx, c, purchaseId);
        return { data: await this.purchaseView(tx, purchase, time) };
      }),
    );
  }

  async cancel(
    req: RequestContext,
    raw: string,
    rawSeat: string,
    body: EmptyBodyDto,
  ) {
    const id = uuid(raw),
      itemId = uuid(rawSeat);
    return this.core.data(
      await this.write(req, async (tx, buyer) => {
        const p = await this.ownedPurchase(tx, id, buyer),
          trip = await this.catalogue.lockTrip(tx, p.trip_id);
        const item = found(
          await tx.getRepository(PurchasedSeatEntity).findOne({
            where: { id: itemId, purchase_id: id },
            lock: { mode: "pessimistic_write" },
          }),
        );
        const time = await now(tx);
        if (!item.cancelled_at) {
          if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
          await tx
            .getRepository(PurchasedSeatEntity)
            .update({ id: itemId }, { cancelled_at: time });
          await tx
            .getRepository(TicketEntity)
            .update({ item_id: itemId }, { cancelled_at: time });
          await tx
            .getRepository(SeatEntity)
            .update(
              { id: item.seat_id, purchased_seat_id: itemId },
              { purchased_seat_id: null },
            );
        }
        return this.purchaseView(tx, p, time);
      }),
    );
  }
}
