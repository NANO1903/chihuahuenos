"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, operationKey, read, write } from "../lib/api";
import type {
  Account,
  Cart,
  Hold,
  Purchase,
  Seat,
  Trip,
} from "../lib/contracts";
import { copy } from "../lib/es-MX";
import { dateTime, money, routeName, toMillis } from "../lib/time";
import { BusSeatMap } from "./bus-seat-map";
import { Masonry } from "./masonry";
import {
  allPages,
  Confirm,
  Empty,
  Feedback,
  Field,
  Form,
  formValue,
  Heading,
  Loading,
  remainingText,
  Schedule,
  useClock,
  useResource,
  useWork,
} from "./ui";

function liveHolds(cart: Cart, now: number) {
  return cart.liveHolds.filter((hold) => toMillis(hold.expiresAt) > now);
}
function recovery(error: unknown, go: (url: string) => void) {
  if (
    error instanceof ApiError &&
    ["CART_ALREADY_CHECKED_OUT", "HOLD_ALREADY_PURCHASED"].includes(
      error.code,
    ) &&
    typeof error.details?.purchaseId === "string"
  ) {
    go("/cuenta/boletos/" + error.details.purchaseId);
    return true;
  }
  return false;
}
function definitive(error: unknown) {
  return error instanceof ApiError && error.status < 500;
}
function HoldClock({
  hold,
  now,
  zone,
}: {
  hold: Hold;
  now: number;
  zone: string;
}) {
  const ms = toMillis(hold.expiresAt) - now;
  return (
    <span className={"hold-time" + (ms <= 60000 ? " soon" : "")}>
      <span>
        {ms > 0
          ? copy.trip.expires + " " + remainingText(ms)
          : copy.trip.expired}
      </span>
      <small>
        {copy.trip.deadline}{" "}
        <time dateTime={hold.expiresAt}>{dateTime(hold.expiresAt, zone)}</time>
      </small>
    </span>
  );
}
function useHoldExpiry(holds: Hold[], now: number, refresh: () => void) {
  const seen = useRef(new Set<string>());
  useEffect(() => {
    let changed = false;
    for (const hold of holds)
      if (!seen.current.has(hold.id) && toMillis(hold.expiresAt) <= now) {
        seen.current.add(hold.id);
        changed = true;
      }
    if (changed) refresh();
  }, [holds, now, refresh]);
}
export function TripDetail({
  id,
  account,
}: {
  id: string;
  account: Account | null;
}) {
  const router = useRouter(),
    work = useWork();
  const approved =
    account?.roles.includes("Client") && account.identityStatus === "approved";
  const trip = useResource(useCallback(() => read<Trip>(`/trips/${id}`), [id]));
  const seats = useResource(
    useCallback(
      () => read<{ tripId: string; seats: Seat[] }>(`/trips/${id}/seats`),
      [id],
    ),
    !!approved,
  );
  const [cart, setCart] = useState<Cart>(),
    [cartError, setCartError] = useState<Error>(),
    [count, setCount] = useState("");
  const [serverNow, setServerNow] = useState<string>(),
    [release, setRelease] = useState<Hold>();
  const [pendingSeat, setPendingSeat] = useState<string>();
  const [confirmedHold, setConfirmedHold] = useState<Hold>();
  const refreshCart = useCallback(async () => {
    if (!approved) return;
    try {
      const data = await allPages<Cart>("/me/cart");
      setCart(data.items.find((item) => item.trip.id === id));
      setServerNow(data.serverNow);
      setCartError(undefined);
    } catch (error) {
      if (error instanceof Error) setCartError(error);
    }
  }, [id, approved]);
  useEffect(() => {
    void refreshCart();
    if (!approved) return;
    const update = () => {
      if (document.visibilityState === "visible") void refreshCart();
    };
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    return () => {
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
    };
  }, [refreshCart, approved]);
  const refreshSeats = seats.refresh;
  const refresh = useCallback(() => {
    void refreshSeats();
    void refreshCart();
  }, [refreshSeats, refreshCart]);
  const now = useClock(serverNow ?? seats.value?.serverNow);
  const active = cart ? liveHolds(cart, now) : [];
  useHoldExpiry(cart?.liveHolds ?? [], now, refresh);
  async function saveCount(data: FormData) {
    const passengerCount = Number(formValue(data, "count"));
    if (
      !trip.value ||
      !Number.isSafeInteger(passengerCount) ||
      passengerCount < 1 ||
      passengerCount > trip.value.data.capacity
    )
      throw new ApiError(400, "VALIDATION_ERROR");
    try {
      const result = await write<Cart>(`/me/cart/trips/${id}`, "PUT", {
        passengerCount,
        ...(cart ? { cartId: cart.id, revision: cart.revision } : {}),
      });
      setCart(result.data);
      setServerNow(result.serverNow);
      setCount("");
    } catch (error) {
      refresh();
      throw error;
    }
  }
  async function select(seat: Seat) {
    if (!cart || !account) return;
    const current = active.find((hold) => hold.seatId === seat.id);
    if (current) {
      setRelease(current);
      return;
    }
    const intent = operationKey("hold", account.id, cart.id + ":" + seat.id);
    setPendingSeat(seat.id);
    try {
      const result = await write<Hold>(
        `/me/cart/${cart.id}/holds`,
        "POST",
        { seatId: seat.id },
        intent.key,
      );
      intent.done();
      if (
        result.data.status !== "held" ||
        toMillis(result.data.expiresAt) <= toMillis(result.serverNow)
      )
        throw new Error(copy.trip.holdInactive);
      setServerNow(result.serverNow);
      setConfirmedHold(result.data);
    } catch (error) {
      if (definitive(error)) intent.done();
      if (!recovery(error, router.push)) throw error;
    } finally {
      await Promise.all([refreshSeats(), refreshCart()]);
      setPendingSeat(undefined);
    }
  }
  async function releaseHold(hold: Hold) {
    if (!cart) return;
    try {
      await write<Hold>(`/me/cart/${cart.id}/holds/${hold.id}/release`, "POST");
    } catch (error) {
      if (!recovery(error, router.push)) throw error;
    } finally {
      refresh();
    }
  }
  const tripData = trip.value?.data;
  return (
    <>
      <Heading
        title={tripData ? routeName(tripData) : copy.trip.publicDetail}
      />
      <Feedback error={trip.error} retry={trip.refresh} />
      {trip.loading && <Loading />}
      {tripData && (
        <article className="panel">
          <Schedule trip={tripData} />
        </article>
      )}
      <section className="content-section">
        <div className="inline-heading">
          <h2>{copy.trip.seats}</h2>
          {approved && <Link href="/cuenta/carrito">{copy.trip.goCart}</Link>}
        </div>
        {tripData && !account && (
          <Link
            className="button primary"
            href={"/ingresar?volver=" + encodeURIComponent("/viajes/" + id)}
          >
            {copy.signIn}
          </Link>
        )}
        {tripData && account?.roles.includes("Client") && !approved && (
          <>
            <Empty>{copy.trip.approvedOnly}</Empty>
            <Link href="/cuenta/informacion">{copy.profile}</Link>
          </>
        )}
        {tripData && approved && (
          <Form
            className="inline-form panel"
            onSubmit={(data) => void work.run(() => saveCount(data))}
          >
            <Field
              name="count"
              title={copy.trip.passengerCount}
              type="number"
              value={count || cart?.passengerCount || ""}
              onChange={setCount}
              hint={copy.trip.maximum + " " + tripData.capacity}
            />
            <button className="primary" disabled={work.busy} type="submit">
              {copy.trip.confirmCount}
            </button>
          </Form>
        )}
        {tripData && approved && !cart && (
          <p className="muted">{copy.trip.chooseCount}</p>
        )}
        <div className="seat-feedback">
          <Feedback
            error={work.error ?? cartError ?? seats.error}
            retry={refresh}
          />
        </div>
        {seats.loading && <Loading />}
        {seats.value && (
          <>
            <BusSeatMap
              seats={seats.value.data.seats}
              selection={{
                heldSeatIds: new Set(active.map((hold) => hold.seatId)),
                pendingSeatId: pendingSeat,
                enabled: Boolean(approved && cart),
                busy: work.busy,
                onSelect: (seat) => void work.run(() => select(seat)),
              }}
            />
            {active.length > 0 && (
              <ul className="divided">
                {active.map((hold) => (
                  <li key={hold.id}>
                    <strong>
                      {copy.trip.seat} {hold.seatNumber}
                    </strong>
                    <HoldClock
                      hold={hold}
                      now={now}
                      zone={
                        tripData?.departureTimeZone ?? "America/Mexico_City"
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
            <div role="status" className="muted">
              {active.some((hold) => toMillis(hold.expiresAt) - now < 60000)
                ? copy.trip.expiring
                : ""}
            </div>
          </>
        )}
      </section>
      {approved && confirmedHold && toMillis(confirmedHold.expiresAt) > now && (
        <Confirm
          title={copy.trip.holdAdded(confirmedHold.seatNumber)}
          body={
            <p>
              {copy.trip.deadline}{" "}
              <time dateTime={confirmedHold.expiresAt}>
                {dateTime(confirmedHold.expiresAt, tripData?.departureTimeZone)}
              </time>
            </p>
          }
          action={copy.trip.goCart}
          cancelLabel={copy.trip.keepChoosing}
          onClose={() => setConfirmedHold(undefined)}
          onConfirm={() => router.push("/cuenta/carrito")}
        />
      )}
      {release && (
        <Confirm
          title={copy.trip.release + " " + release.seatNumber}
          body={copy.trip.releaseDescription}
          action={copy.trip.release}
          onClose={() => setRelease(undefined)}
          onConfirm={() => void work.run(() => releaseHold(release))}
        />
      )}
    </>
  );
}

export function CartPage({ account }: { account: Account }) {
  const router = useRouter(),
    work = useWork();
  const [release, setRelease] = useState<{ cart: Cart; hold: Hold }>();
  const [checkout, setCheckout] = useState<Cart>();
  const cart = useResource(
    useCallback(() => allPages<Cart>("/me/cart"), []),
    true,
  );
  const now = useClock(cart.value?.serverNow);
  const items = cart.value?.items
    .map((item) => ({ item, holds: liveHolds(item, now) }))
    .filter(({ holds }) => holds.length > 0);
  useHoldExpiry(
    cart.value?.items.flatMap((item) => item.liveHolds) ?? [],
    now,
    cart.refresh,
  );
  async function sendCheckout(item: Cart) {
    const holds = liveHolds(item, now)
      .map((hold) => hold.id)
      .sort();
    if (
      holds.length !== item.passengerCount ||
      toMillis(item.trip.departureAt) <= now
    ) {
      void cart.refresh();
      throw new ApiError(409, "CART_INCOMPLETE");
    }
    const intent = operationKey(
      "checkout",
      account.id,
      [item.id, item.revision, ...holds].join(":"),
    );
    try {
      const result = await write<Purchase>(
        `/me/cart/${item.id}/checkout`,
        "POST",
        { revision: item.revision, holdIds: holds },
        intent.key,
      );
      intent.done();
      router.push("/cuenta/boletos/" + result.data.id + "?compra=confirmada");
    } catch (error) {
      if (definitive(error)) intent.done();
      if (recovery(error, router.push)) return;
      if (!definitive(error)) {
        const recovered = await allPages<Purchase>("/me/purchases")
          .then((result) =>
            result.items.find((purchase) => purchase.cartId === item.id),
          )
          .catch(() => undefined);
        if (recovered) {
          intent.done();
          router.push("/cuenta/boletos/" + recovered.id + "?compra=confirmada");
          return;
        }
      }
      throw error;
    } finally {
      void cart.refresh();
    }
  }
  async function sendRelease(item: Cart, hold: Hold) {
    try {
      await write<Hold>(`/me/cart/${item.id}/holds/${hold.id}/release`, "POST");
      work.setNotice(copy.trip.holdRemoved(hold.seatNumber));
    } catch (error) {
      if (!recovery(error, router.push)) throw error;
    } finally {
      await cart.refresh();
    }
  }
  return (
    <>
      <Heading title={copy.cart} description={copy.trip.cartIntro} />
      <Feedback
        error={work.error ?? cart.error}
        notice={work.notice}
        retry={cart.refresh}
      />
      {cart.loading && <Loading />}
      {items && !items.length && (
        <Empty>
          {copy.trip.cartEmpty} <Link href="/">{copy.browse}</Link>
        </Empty>
      )}
      <Masonry>
        {items?.map(({ item, holds }) => {
          const complete = holds.length === item.passengerCount;
          const ready = complete && toMillis(item.trip.departureAt) > now;
          return (
            <article className="panel" key={item.id}>
              <Schedule trip={item.trip} />
              <div className="inline-heading">
                <h2>
                  {copy.trip.seats} {holds.length}/{item.passengerCount}
                </h2>
                <strong>
                  {complete ? copy.trip.total : copy.trip.confirmedTotal} ·{" "}
                  {money(item.totalAmount, item.currency)}
                </strong>
              </div>
              {item.tripSalesStatus === "closed" && ready && (
                <p className="muted">{copy.trip.closed}</p>
              )}
              <ul className="divided">
                {holds.map((hold) => (
                  <li key={hold.id}>
                    <strong>
                      {copy.trip.seat} {hold.seatNumber}
                    </strong>
                    <HoldClock
                      hold={hold}
                      now={now}
                      zone={item.trip.departureTimeZone}
                    />
                    <button
                      className="danger-text"
                      type="button"
                      aria-label={
                        copy.trip.removeFromCart +
                        " · " +
                        copy.trip.seat +
                        " " +
                        hold.seatNumber
                      }
                      disabled={work.busy}
                      onClick={() => setRelease({ cart: item, hold })}
                    >
                      {copy.trip.removeFromCart}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="actions">
                {item.tripSalesStatus === "open" && (
                  <Link className="button" href={"/viajes/" + item.trip.id}>
                    {complete ? copy.trip.choose : copy.trip.adjustCart}
                  </Link>
                )}
                <button
                  className="primary"
                  disabled={!ready || work.busy}
                  type="button"
                  onClick={() => setCheckout(item)}
                >
                  {copy.trip.checkout}
                </button>
              </div>
              <p className="muted" role="status">
                {ready
                  ? copy.trip.checkoutNote
                  : item.tripSalesStatus === "closed"
                    ? copy.trip.closedIncomplete
                    : copy.trip.checkoutReady}
              </p>
            </article>
          );
        })}
      </Masonry>
      {release && (
        <Confirm
          title={copy.trip.removeSeatTitle(release.hold.seatNumber)}
          body={copy.trip.releaseDescription}
          action={copy.trip.removeFromCart}
          onClose={() => setRelease(undefined)}
          onConfirm={() =>
            void work.run(() => sendRelease(release.cart, release.hold))
          }
        />
      )}
      {checkout && (
        <Confirm
          title={copy.trip.checkout}
          body={
            <>
              <p>
                {routeName(checkout.trip)} ·{" "}
                {money(checkout.totalAmount, checkout.currency)}
              </p>
              <p>{copy.trip.checkoutNote}</p>
            </>
          }
          action={copy.confirm}
          onClose={() => setCheckout(undefined)}
          onConfirm={() => void work.run(() => sendCheckout(checkout))}
        />
      )}
    </>
  );
}
