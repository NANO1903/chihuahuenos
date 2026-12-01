"use client";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { ApiError, read, write } from "../lib/api";
import type {
  Purchase,
  PurchasedSeat,
  Ticket,
  TripHistoryItem,
} from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import { money, routeName, toMillis } from "../lib/time";
import dynamic from "next/dynamic";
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
  Schedule,
  Status,
  useClock,
  useResource,
  useWork,
} from "./ui";

const TicketQr = dynamic(() => import("./ticket-qr"), { ssr: false });

export function PurchaseList() {
  const purchases = useResource(
    useCallback(() => allPages<Purchase>("/me/purchases"), []),
    true,
  );
  const pending =
    purchases.value?.items.filter(
      (item) => item.status === "passenger_details_required",
    ) ?? [];
  const other =
    purchases.value?.items.filter(
      (item) => item.status !== "passenger_details_required",
    ) ?? [];
  const card = (purchase: Purchase) => (
    <article className="panel trip-card" key={purchase.id}>
      <Schedule trip={purchase.trip} showFare={false} />
      <div className="card-actions">
        <Status value={purchase.status} />
        <Link className="button" href={"/cuenta/boletos/" + purchase.id}>
          {copy.order.open}
        </Link>
      </div>
    </article>
  );
  return (
    <>
      <Heading title={copy.tickets} />
      <Feedback error={purchases.error} retry={purchases.refresh} />
      {purchases.loading && <Loading />}
      {purchases.value && !purchases.value.items.length && (
        <Empty>{copy.order.empty}</Empty>
      )}
      {pending.length > 0 && (
        <section className="content-section">
          <h2>{label("passenger_details_required")}</h2>
          <Masonry>{pending.map(card)}</Masonry>
        </section>
      )}
      {other.length > 0 && (
        <section className="content-section">
          <Masonry>{other.map(card)}</Masonry>
        </section>
      )}
    </>
  );
}
export function PurchasePage({
  id,
  confirmed,
}: {
  id: string;
  confirmed: boolean;
}) {
  const purchase = useResource(
    useCallback(() => read<Purchase>(`/me/purchases/${id}`), [id]),
    true,
  );
  const work = useWork();
  const attempt = useRef<{ fingerprint: string; key: string }>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [cancel, setCancel] = useState<PurchasedSeat>();
  const now = useClock(purchase.value?.serverNow);
  const item = purchase.value?.data;
  const departed = !!item && toMillis(item.trip.departureAt) <= now;
  const unassigned = item?.items.filter((seat) => !seat.cancelledAt) ?? [];
  async function issue(data: FormData) {
    const passengers = unassigned
      .map((seat) => ({
        purchasedSeatId: seat.id,
        fullName: formValue(data, seat.id).trim(),
      }))
      .sort((a, b) => a.purchasedSeatId.localeCompare(b.purchasedSeatId));
    if (
      passengers.some(
        (passenger) => !passenger.fullName || passenger.fullName.length > 200,
      )
    )
      throw new ApiError(400, "VALIDATION_ERROR");
    const fingerprint = JSON.stringify(passengers);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const result = await write<Purchase>(
        `/me/purchases/${id}/issue-tickets`,
        "POST",
        { passengers },
        attempt.current.key,
      );
      attempt.current = undefined;
      purchase.setValue(result);
      setDrafts({});
      work.setNotice(label("tickets_issued"));
    } catch (error) {
      if (error instanceof ApiError && error.status < 500)
        attempt.current = undefined;
      await purchase.refresh();
      throw error;
    }
  }
  async function cancelSeat(seat: PurchasedSeat) {
    try {
      purchase.setValue(
        await write<Purchase>(
          `/me/purchases/${id}/seats/${seat.id}/cancel`,
          "POST",
        ),
      );
    } catch (error) {
      await purchase.refresh();
      throw error;
    }
  }
  return (
    <>
      <Heading title={item ? routeName(item.trip) : copy.order.purchase}>
        <Link href="/cuenta/boletos">{copy.back}</Link>
      </Heading>
      <Feedback
        error={work.error ?? purchase.error}
        notice={
          work.notice || (confirmed && item ? copy.order.success : undefined)
        }
        retry={purchase.refresh}
      />
      {purchase.loading && <Loading />}
      {item && (
        <>
          <article className="panel">
            <Schedule trip={item.trip} showFare={false} />
            <div className="inline-heading">
              <Status value={item.status} />
              <strong>
                {copy.trip.total} · {money(item.totalAmount, item.currency)}
              </strong>
            </div>
          </article>
          <section className="content-section">
            <h2>{copy.trip.seats}</h2>
            <ul className="panel divided">
              {item.items.map((seat) => (
                <li key={seat.id}>
                  <strong>
                    {copy.trip.seat} {seat.seatNumber}
                  </strong>
                  {seat.ticket && (
                    <>
                      <span>{seat.ticket.passengerFullName}</span>
                      <Link href={"/cuenta/boletos/boleto/" + seat.ticket.id}>
                        {copy.order.ticket}
                      </Link>
                    </>
                  )}
                  {seat.cancelledAt ? (
                    <Status value="cancelled" />
                  ) : (
                    !departed && (
                      <button
                        type="button"
                        className="quiet danger-text"
                        disabled={work.busy}
                        onClick={() => setCancel(seat)}
                      >
                        {copy.order.cancelSeat}
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
          </section>
          {item.status === "passenger_details_required" && !departed && (
            <section className="panel content-section">
              <h2>{label(item.status)}</h2>
              <p>{copy.order.namesHelp}</p>
              <Form onSubmit={(data) => void work.run(() => issue(data))}>
                {unassigned.map((seat) => (
                  <Field
                    key={seat.id}
                    name={seat.id}
                    title={
                      copy.order.passenger +
                      " · " +
                      copy.trip.seat +
                      " " +
                      seat.seatNumber
                    }
                    value={drafts[seat.id] ?? ""}
                    onChange={(value) =>
                      setDrafts((previous) => ({
                        ...previous,
                        [seat.id]: value,
                      }))
                    }
                  />
                ))}
                <button className="primary" disabled={work.busy} type="submit">
                  {copy.order.issue}
                </button>
              </Form>
            </section>
          )}
          {departed && <p className="muted">{copy.order.departurePassed}</p>}
        </>
      )}
      {cancel && (
        <Confirm
          title={copy.order.cancelTitle}
          body={
            <p>
              {copy.trip.seat} {cancel.seatNumber}. {copy.order.cancelBody}
            </p>
          }
          action={copy.order.cancelSeat}
          onClose={() => setCancel(undefined)}
          onConfirm={() => void work.run(() => cancelSeat(cancel))}
        />
      )}
    </>
  );
}
export function TicketPage({ id }: { id: string }) {
  const ticket = useResource(
    useCallback(() => read<Ticket>(`/me/tickets/${id}`), [id]),
    true,
  );
  const item = ticket.value?.data;
  return (
    <>
      <div className="no-print">
        <Heading title={copy.order.ticket}>
          <Link href="/cuenta/boletos">{copy.back}</Link>
        </Heading>
        <Feedback error={ticket.error} retry={ticket.refresh} />
        {ticket.loading && <Loading />}
      </div>
      {item && (
        <article className="panel print-ticket">
          <div className="inline-heading">
            <h2>{item.passengerFullName}</h2>
            <Status
              value={item.status === "valid" ? copy.order.valid : "cancelled"}
            />
          </div>
          <Schedule trip={item.trip} showFare={false} />
          <div className="inline-heading">
            <strong>
              {copy.trip.seat} {item.seatNumber}
            </strong>
            <span>
              {copy.order.ticketId} <code>{item.id}</code>
            </span>
          </div>
          {item.status === "valid" && item.qrPayload && (
            <TicketQr payload={item.qrPayload} />
          )}
          <button
            type="button"
            className="no-print primary"
            onClick={() => window.print()}
          >
            {copy.order.print}
          </button>
        </article>
      )}
    </>
  );
}
export function HistoryPage({ scope }: { scope: "upcoming" | "history" }) {
  const list = useResource(
    useCallback(
      () => allPages<TripHistoryItem>("/me/trips", { scope }),
      [scope],
    ),
    true,
  );
  return (
    <>
      <Heading title={copy.history} />
      <nav className="pills" aria-label={copy.history}>
        <Link
          aria-current={scope === "upcoming" ? "page" : undefined}
          href="/cuenta/viajes"
        >
          {copy.order.upcoming}
        </Link>
        <Link
          aria-current={scope === "history" ? "page" : undefined}
          href="/cuenta/viajes?vista=historial"
        >
          {copy.order.history}
        </Link>
      </nav>
      <Feedback error={list.error} retry={list.refresh} />
      {list.loading && <Loading />}
      {list.value && !list.value.items.length && <Empty />}
      <Masonry className="content-section">
        {list.value?.items.map((item) => (
          <article className="panel trip-card" key={item.purchaseId}>
            <Schedule trip={item.trip} showFare={false} />
            <div className="card-actions">
              <Status value={item.purchaseStatus} />
              <span>
                {copy.trip.seats} {item.remainingSeatCount}
              </span>
              <Link
                className="button"
                href={"/cuenta/boletos/" + item.purchaseId}
              >
                {copy.order.open}
              </Link>
            </div>
          </article>
        ))}
      </Masonry>
    </>
  );
}
