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
} from "@nestjs/common";
import type { Response } from "express";
import { EntityManager } from "typeorm";
import { Accounts } from "./accounts";
import { Catalogue } from "./catalogue";
import {
  type ApiRequest,
  type Input,
  Core,
  choice,
  command,
  fail,
  fields,
  found,
  integer,
  key,
  lock,
  now,
  one,
  remember,
  replay,
  rows,
  string,
  uuid,
} from "./core";

const PURCHASE_STATUS = [
  "passenger_details_required",
  "tickets_issued",
  "cancelled",
  "departed_unissued",
] as const;
const STATUS_SQL = `CASE WHEN count(i.id) FILTER(WHERE i.cancelled_at IS NULL)=0 THEN 'cancelled'
  WHEN count(i.id) FILTER(WHERE i.cancelled_at IS NULL AND tk.id IS NULL)=0 THEN 'tickets_issued'
  WHEN t.departure_at<=$1 THEN 'departed_unissued' ELSE 'passenger_details_required' END`;

@Injectable()
export class Booking {
  constructor(private readonly catalogue: Catalogue) {}

  ownedCart(db: EntityManager, id: string, buyer: string) {
    return one(db, "SELECT * FROM v1.carts WHERE id=$1 AND buyer_id=$2", [
      id,
      buyer,
    ]).then(found);
  }
  ownedPurchase(db: EntityManager, id: string, buyer: string) {
    return one(db, "SELECT * FROM v1.purchases WHERE id=$1 AND buyer_id=$2", [
      id,
      buyer,
    ]).then(found);
  }
  live(db: EntityManager, id: string, time: Date) {
    return rows(
      db,
      `SELECT h.*,s.seat_number FROM v1.holds h JOIN v1.seats s ON s.hold_id=h.id
      WHERE h.cart_id=$1 AND h.status='held' AND h.expires_at>$2 ORDER BY s.seat_number`,
      [id, time],
    );
  }
  async hold(db: EntityManager, id: string, cartId: string, time: Date) {
    return found(
      await one(
        db,
        `SELECT h.id,h.seat_id AS "seatId",s.seat_number AS "seatNumber",h.unit_price::text AS "unitPrice",'MXN' AS currency,
      CASE WHEN h.status='held' AND expires_at<=$3 THEN 'expired' ELSE h.status END AS status,h.expires_at AS "expiresAt"
      FROM v1.holds h JOIN v1.seats s ON s.id=h.seat_id WHERE h.id=$1 AND h.cart_id=$2`,
        [id, cartId, time],
      ),
    );
  }
  async cart(db: EntityManager, c: any, time: Date) {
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
      await one(db, "SELECT ($1::numeric*$2::integer)::text AS amount", [
        itinerary.basePrice,
        c.passenger_count,
      ]),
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
  async purchases(
    db: EntityManager,
    buyer: string,
    time: Date,
    after: string | null,
    limit: number,
    status: string | null,
    scope: string | null,
  ) {
    return rows(
      db,
      `WITH records AS (
      SELECT p.id,p.trip_id,p.purchased_at,${STATUS_SQL} AS status,
      count(i.id) FILTER(WHERE i.cancelled_at IS NULL)::integer AS remaining
      FROM v1.purchases p JOIN v1.trips t ON t.id=p.trip_id JOIN v1.purchased_seats i ON i.purchase_id=p.id
      LEFT JOIN v1.tickets tk ON tk.item_id=i.id WHERE p.buyer_id=$2 AND ($3::uuid IS NULL OR p.id>$3)
      GROUP BY p.id,t.departure_at)
      SELECT * FROM records WHERE ($4::text IS NULL OR status=$4)
      AND ($5::text IS NULL OR ($5='upcoming' AND status<>'cancelled' AND EXISTS(
        SELECT 1 FROM v1.trips t WHERE t.id=records.trip_id AND t.departure_at>$1))
        OR ($5='history' AND (status='cancelled' OR EXISTS(
          SELECT 1 FROM v1.trips t WHERE t.id=records.trip_id AND t.departure_at<=$1))))
      ORDER BY id LIMIT $6`,
      [time, buyer, after, status, scope, limit],
    );
  }
  private ticket(row: any, trip: any) {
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
      await one(
        db,
        `SELECT i.id,i.trip_id,s.seat_number,t.id AS ticket_id,t.passenger_name,t.issued_at,t.cancelled_at AS ticket_cancelled_at
      FROM v1.tickets t JOIN v1.purchased_seats i ON i.id=t.item_id JOIN v1.seats s ON s.id=i.seat_id
      JOIN v1.purchases p ON p.id=i.purchase_id WHERE t.id=$1 AND p.buyer_id=$2`,
        [id, buyer],
      ),
    );
    return this.ticket(row, await this.catalogue.trip(db, row.trip_id));
  }
  async purchase(db: EntityManager, p: any, time: Date) {
    const trip = await this.catalogue.trip(db, p.trip_id);
    const total = found(
      await one(
        db,
        "SELECT sum(unit_price)::text AS amount FROM v1.purchased_seats WHERE purchase_id=$1",
        [p.id],
      ),
    );
    const items = (
      await rows(
        db,
        `SELECT i.*,s.seat_number,t.id AS ticket_id,t.passenger_name,t.issued_at,t.cancelled_at AS ticket_cancelled_at
      FROM v1.purchased_seats i JOIN v1.seats s ON s.id=i.seat_id LEFT JOIN v1.tickets t ON t.item_id=i.id
      WHERE i.purchase_id=$1 ORDER BY s.seat_number`,
        [p.id],
      )
    ).map((row) => ({
      id: row.id,
      seatId: row.seat_id,
      seatNumber: row.seat_number,
      unitPrice: row.unit_price,
      cancelledAt: row.cancelled_at,
      ticket: row.ticket_id ? this.ticket(row, trip) : null,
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
}

@Controller("v1/me")
export class BookingController {
  constructor(
    private readonly core: Core,
    private readonly accounts: Accounts,
    private readonly catalogue: Catalogue,
    private readonly booking: Booking,
  ) {}

  private read<T>(
    req: ApiRequest,
    callback: (tx: EntityManager, buyer: string, time: Date) => Promise<T>,
  ) {
    return this.core.db.transaction("REPEATABLE READ", async (tx) => {
      const { id } = await this.accounts.actor(tx, req, { customer: true });
      return callback(tx, id, await now(tx));
    });
  }
  private write<T>(
    req: ApiRequest,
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
  private async saved(
    res: Response,
    result: { data: unknown; replayed?: boolean },
    status = 201,
  ) {
    res.status(result.replayed ? 200 : status);
    if (result.replayed) res.setHeader("Idempotent-Replayed", "true");
    return this.core.data(result.data);
  }

  @Get("cart")
  cart(@Req() req: ApiRequest, @Query() q: Input) {
    return this.read(req, async (tx, buyer, time) => {
      const page = this.core.page(q, "cart:" + buyer);
      const carts = await rows(
        tx,
        `SELECT c.* FROM v1.carts c JOIN v1.trips t ON t.id=c.trip_id
        WHERE c.buyer_id=$1 AND NOT c.checked_out AND ($2::uuid IS NULL OR c.id>$2) AND t.departure_at>$3
        AND (t.sales_status='open' OR EXISTS(SELECT 1 FROM v1.holds h JOIN v1.seats s ON s.hold_id=h.id
          WHERE h.cart_id=c.id AND h.status='held' AND h.expires_at>$3)) ORDER BY c.id LIMIT $4`,
        [buyer, page.after, time, page.limit + 1],
      );
      return this.core.list(
        await Promise.all(carts.map((c) => this.booking.cart(tx, c, time))),
        page,
        (c) => c.id,
        tx,
      );
    });
  }

  @Put("cart/trips/:trip")
  async count(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Param("trip") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["passengerCount", "cartId", "revision"]);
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
      const current = await one(
        tx,
        "SELECT * FROM v1.carts WHERE buyer_id=$1 AND trip_id=$2 AND NOT checked_out FOR UPDATE",
        [buyer, tripId],
      );
      if (
        (current?.id ?? null) !== expectedId ||
        (current && current.revision !== revision)
      )
        fail(409, "CART_CHANGED");
      if (
        current &&
        (await this.booking.live(tx, current.id, time)).length > count
      )
        fail(409, "CART_CHANGED");
      const cart = found(
        await (current
          ? one(
              tx,
              "UPDATE v1.carts SET passenger_count=$2,revision=revision+1 WHERE id=$1 RETURNING *",
              [current.id, count],
            )
          : one(
              tx,
              "INSERT INTO v1.carts(buyer_id,trip_id,passenger_count) VALUES($1,$2,$3) RETURNING *",
              [buyer, tripId, count],
            )),
      );
      return {
        data: await this.booking.cart(tx, cart, time),
        replayed: !!current,
      };
    });
    res.status(result.replayed ? 200 : 201);
    return this.core.data(result.data);
  }

  @Post("cart/:cart/holds")
  async hold(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Param("cart") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["seatId"]);
    const cartId = uuid(raw),
      seatId = uuid(body.seatId),
      k = key(req);
    return this.saved(
      res,
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "hold", k, [cartId, seatId]);
        const old = await replay(tx, c);
        if (old)
          return {
            data: await this.booking.hold(tx, old, cartId, await now(tx)),
            replayed: true,
          };
        if (
          !(await one(
            tx,
            "SELECT id FROM v1.submissions WHERE applicant_id=$1 AND status='approved'",
            [buyer],
          ))
        )
          fail(403, "IDENTITY_REQUIRED");
        const cart = await this.booking.ownedCart(tx, cartId, buyer);
        await lock(tx, "catalogue", true);
        const trip = await this.catalogue.lockTrip(tx, cart.trip_id);
        const seat = await one(
          tx,
          "SELECT * FROM v1.seats WHERE id=$1 AND trip_id=$2 FOR UPDATE",
          [seatId, cart.trip_id],
        );
        const time = await now(tx);
        if (!seat) fail(400, "VALIDATION_ERROR");
        if (trip.sales_status !== "open" || trip.departure_at <= time)
          fail(409, "TRIP_UNAVAILABLE");
        if (cart.checked_out)
          fail(409, "CART_ALREADY_CHECKED_OUT", {
            purchaseId: found(
              await one(tx, "SELECT id FROM v1.purchases WHERE cart_id=$1", [
                cartId,
              ]),
            ).id,
          });
        if (seat.purchased_seat_id) fail(409, "SEAT_UNAVAILABLE");
        if (seat.hold_id) {
          const previous = found(
            await one(
              tx,
              "SELECT status,expires_at FROM v1.holds WHERE id=$1",
              [seat.hold_id],
            ),
          );
          if (previous.status === "held" && previous.expires_at > time)
            fail(409, "SEAT_UNAVAILABLE");
          await rows(
            tx,
            "UPDATE v1.holds SET status='expired',ended_at=$2 WHERE id=$1 AND status='held'",
            [seat.hold_id, time],
          );
        }
        if (
          (await this.booking.live(tx, cartId, time)).length >=
          cart.passenger_count
        )
          fail(409, "CART_CHANGED");
        const h = found(
          await one(
            tx,
            `INSERT INTO v1.holds(cart_id,trip_id,seat_id,unit_price,created_at,expires_at)
        VALUES($1,$2,$3,$4,$5,$5::timestamptz+interval '10 minutes') RETURNING id`,
            [cartId, cart.trip_id, seatId, trip.base_price, time],
          ),
        );
        await rows(tx, "UPDATE v1.seats SET hold_id=$2 WHERE id=$1", [
          seatId,
          h.id,
        ]);
        await rows(tx, "UPDATE v1.carts SET revision=revision+1 WHERE id=$1", [
          cartId,
        ]);
        await rows(
          tx,
          "UPDATE v1.trips SET first_reserved_at=$2,revision=revision+1 WHERE id=$1 AND first_reserved_at IS NULL",
          [cart.trip_id, time],
        );
        await remember(tx, c, h.id);
        return { data: await this.booking.hold(tx, h.id, cartId, time) };
      }),
    );
  }

  @Post("cart/:cart/holds/:hold/release")
  @HttpCode(200)
  async release(
    @Req() req: ApiRequest,
    @Param("cart") raw: string,
    @Param("hold") rawHold: string,
    @Body() body: Input,
  ) {
    fields(body ?? {}, []);
    const cartId = uuid(raw),
      holdId = uuid(rawHold);
    return this.core.data(
      await this.write(req, async (tx, buyer) => {
        const cart = await this.booking.ownedCart(tx, cartId, buyer);
        await this.catalogue.lockTrip(tx, cart.trip_id);
        const hold = found(
          await one(
            tx,
            "SELECT * FROM v1.holds WHERE id=$1 AND cart_id=$2 FOR UPDATE",
            [holdId, cartId],
          ),
        );
        const time = await now(tx);
        if (hold.status === "purchased")
          fail(409, "HOLD_ALREADY_PURCHASED", {
            purchaseId: found(
              await one(tx, "SELECT id FROM v1.purchases WHERE cart_id=$1", [
                cartId,
              ]),
            ).id,
          });
        if (hold.status === "held") {
          await rows(
            tx,
            "UPDATE v1.seats SET hold_id=NULL WHERE id=$1 AND hold_id=$2",
            [hold.seat_id, holdId],
          );
          await rows(
            tx,
            "UPDATE v1.holds SET status=$2,ended_at=$3 WHERE id=$1",
            [holdId, hold.expires_at <= time ? "expired" : "released", time],
          );
          await rows(
            tx,
            "UPDATE v1.carts SET revision=revision+1 WHERE id=$1",
            [cartId],
          );
        }
        return this.booking.hold(tx, holdId, cartId, time);
      }),
    );
  }

  @Post("cart/:cart/checkout")
  async checkout(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Param("cart") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["revision", "holdIds"]);
    const cartId = uuid(raw),
      revision = integer(body.revision),
      k = key(req);
    if (!Array.isArray(body.holdIds) || body.holdIds.length > 1000)
      fail(400, "VALIDATION_ERROR");
    const ids = body.holdIds.map(uuid).sort();
    if (new Set(ids).size !== ids.length) fail(400, "VALIDATION_ERROR");
    return this.saved(
      res,
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "checkout", k, [cartId, revision, ids]),
          old = await replay(tx, c);
        if (old)
          return {
            data: await this.booking.purchase(
              tx,
              await this.booking.ownedPurchase(tx, old, buyer),
              await now(tx),
            ),
            replayed: true,
          };
        const cart = await this.booking.ownedCart(tx, cartId, buyer);
        const trip = await this.catalogue.lockTrip(tx, cart.trip_id);
        const time = await now(tx);
        if (cart.checked_out)
          fail(409, "CART_ALREADY_CHECKED_OUT", {
            purchaseId: found(
              await one(tx, "SELECT id FROM v1.purchases WHERE cart_id=$1", [
                cartId,
              ]),
            ).id,
          });
        if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
        const provided = await rows(
          tx,
          "SELECT id,status,expires_at FROM v1.holds WHERE id=ANY($1::uuid[]) AND cart_id=$2",
          [ids, cartId],
        );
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
        const live = await this.booking.live(tx, cartId, time);
        if (live.length !== cart.passenger_count) fail(409, "CART_INCOMPLETE");
        if (
          live
            .map((h) => h.id)
            .sort()
            .join() !== ids.join()
        )
          fail(409, "CART_CHANGED");
        const purchase = found(
          await one(
            tx,
            "INSERT INTO v1.purchases(cart_id,buyer_id,trip_id,purchased_at) VALUES($1,$2,$3,$4) RETURNING *",
            [cartId, buyer, cart.trip_id, time],
          ),
        );
        await rows(
          tx,
          `WITH items AS (INSERT INTO v1.purchased_seats(purchase_id,trip_id,seat_id,hold_id,unit_price)
        SELECT $1,trip_id,seat_id,id,unit_price FROM v1.holds WHERE id=ANY($2::uuid[]) RETURNING id,seat_id)
        UPDATE v1.seats s SET hold_id=NULL,purchased_seat_id=i.id FROM items i WHERE s.id=i.seat_id`,
          [purchase.id, ids],
        );
        await rows(
          tx,
          "UPDATE v1.holds SET status='purchased',ended_at=$2 WHERE id=ANY($1::uuid[])",
          [ids, time],
        );
        await rows(
          tx,
          "UPDATE v1.carts SET checked_out=true,revision=revision+1 WHERE id=$1",
          [cartId],
        );
        await remember(tx, c, purchase.id);
        return { data: await this.booking.purchase(tx, purchase, time) };
      }),
    );
  }

  @Get("purchases")
  purchases(@Req() req: ApiRequest, @Query() q: Input) {
    return this.read(req, async (tx, buyer, time) => {
      const status =
        q.status === undefined ? null : choice(q.status, PURCHASE_STATUS);
      const page = this.core.page(q, "purchases:" + buyer, { status });
      const records = await this.booking.purchases(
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
          this.booking
            .ownedPurchase(tx, r.id, buyer)
            .then((p) => this.booking.purchase(tx, p, time)),
        ),
      );
      return this.core.list(list, page, (p) => p.id, tx);
    });
  }
  @Get("purchases/:id")
  purchase(@Req() req: ApiRequest, @Param("id") raw: string) {
    return this.read(req, async (tx, buyer, time) =>
      this.core.data(
        await this.booking.purchase(
          tx,
          await this.booking.ownedPurchase(tx, uuid(raw), buyer),
          time,
        ),
        tx,
      ),
    );
  }
  @Get("trips")
  trips(@Req() req: ApiRequest, @Query() q: Input) {
    return this.read(req, async (tx, buyer, time) => {
      const scope = choice(q.scope, ["upcoming", "history"] as const);
      const page = this.core.page(q, "history:" + buyer, { scope });
      const records = await this.booking.purchases(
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
  @Get("tickets/:id")
  ticket(@Req() req: ApiRequest, @Param("id") raw: string) {
    return this.read(req, async (tx, buyer) =>
      this.core.data(await this.booking.ticketById(tx, uuid(raw), buyer), tx),
    );
  }

  @Post("purchases/:purchase/issue-tickets")
  async issue(
    @Req() req: ApiRequest,
    @Res({ passthrough: true }) res: Response,
    @Param("purchase") raw: string,
    @Body() body: Input,
  ) {
    fields(body, ["passengers"]);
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
        fields(entry, ["purchasedSeatId", "fullName"]);
        return {
          id: uuid(entry.purchasedSeatId),
          name: string(entry.fullName),
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
    const ids = passengers.map((p) => p.id);
    if (new Set(ids).size !== ids.length) fail(400, "VALIDATION_ERROR");
    return this.saved(
      res,
      await this.write(req, async (tx, buyer) => {
        const c = command(buyer, "issue", k, [purchaseId, passengers]),
          old = await replay(tx, c);
        const purchase = await this.booking.ownedPurchase(
          tx,
          purchaseId,
          buyer,
        );
        if (old)
          return {
            data: await this.booking.purchase(tx, purchase, await now(tx)),
            replayed: true,
          };
        const trip = await this.catalogue.lockTrip(tx, purchase.trip_id);
        const time = await now(tx);
        if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
        const items = await rows(
          tx,
          `SELECT i.id,t.id AS ticket_id FROM v1.purchased_seats i LEFT JOIN v1.tickets t ON t.item_id=i.id
        WHERE i.purchase_id=$1 AND i.cancelled_at IS NULL ORDER BY i.id`,
          [purchaseId],
        );
        if (items.map((i) => i.id).join() !== ids.join())
          fail(409, "PURCHASE_CHANGED");
        if (items.some((i) => i.ticket_id)) fail(409, "ALREADY_ISSUED");
        await rows(
          tx,
          `INSERT INTO v1.tickets(item_id,passenger_name,issued_at)
        SELECT id,name,$3 FROM unnest($1::uuid[],$2::text[]) AS p(id,name)`,
          [ids, passengers.map((p) => p.name), time],
        );
        await remember(tx, c, purchaseId);
        return { data: await this.booking.purchase(tx, purchase, time) };
      }),
    );
  }
  @Post("purchases/:purchase/seats/:seat/cancel")
  @HttpCode(200)
  async cancel(
    @Req() req: ApiRequest,
    @Param("purchase") raw: string,
    @Param("seat") rawSeat: string,
    @Body() body: Input,
  ) {
    fields(body ?? {}, []);
    const id = uuid(raw),
      itemId = uuid(rawSeat);
    return this.core.data(
      await this.write(req, async (tx, buyer) => {
        const p = await this.booking.ownedPurchase(tx, id, buyer),
          trip = await this.catalogue.lockTrip(tx, p.trip_id);
        const item = found(
          await one(
            tx,
            "SELECT * FROM v1.purchased_seats WHERE id=$1 AND purchase_id=$2 FOR UPDATE",
            [itemId, id],
          ),
        );
        const time = await now(tx);
        if (!item.cancelled_at) {
          if (trip.departure_at <= time) fail(409, "TRIP_DEPARTED");
          await rows(
            tx,
            "UPDATE v1.purchased_seats SET cancelled_at=$2 WHERE id=$1",
            [itemId, time],
          );
          await rows(
            tx,
            "UPDATE v1.tickets SET cancelled_at=$2 WHERE item_id=$1",
            [itemId, time],
          );
          await rows(
            tx,
            "UPDATE v1.seats SET purchased_seat_id=NULL WHERE id=$1 AND purchased_seat_id=$2",
            [item.seat_id, itemId],
          );
        }
        return this.booking.purchase(tx, p, time);
      }),
    );
  }
}
