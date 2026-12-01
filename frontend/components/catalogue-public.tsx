"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  endpoint,
  type Query,
  type Route,
  type State,
  type Trip,
} from "../lib/contracts";
import { copy } from "../lib/es-MX";
import { dateRange } from "../lib/time";
import { Masonry } from "./masonry";
import {
  allPages,
  Empty,
  Feedback,
  Field,
  Form,
  formValue,
  Heading,
  Loading,
  Schedule,
  useResource,
} from "./ui";

export function PublicCatalogue({
  filters,
}: {
  filters: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const states = useResource(useCallback(() => allPages<State>("/states"), []));
  const origin = filters.origen ?? "",
    destination = filters.destino ?? "",
    date = filters.fecha ?? "";
  const [draft, setDraft] = useState({ origin, destination, date });
  useEffect(() => {
    setDraft({ origin, destination, date });
  }, [origin, destination, date]);
  const catalogue = useResource(
    useCallback(async () => {
      const [routes, dates] = await Promise.all([
        allPages<Route>("/routes", {
          originStateId: origin || undefined,
          destinationStateId: destination || undefined,
        }),
        date ? dateRange(date) : {},
      ]);
      const query: Query = dates;
      const trips =
        origin || destination
          ? (
              await Promise.all(
                routes.items.map((route) =>
                  allPages<Trip>("/trips", { ...query, routeId: route.id }),
                ),
              )
            ).flatMap((result) => result.items)
          : (await allPages<Trip>("/trips", query)).items;
      return {
        routes: routes.items,
        trips: trips.sort(
          (a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt),
        ),
      };
    }, [origin, destination, date]),
  );
  const search = (form: FormData) => {
    router.push(
      endpoint("/", {
        origen: formValue(form, "origen"),
        destino: formValue(form, "destino"),
        fecha: formValue(form, "fecha"),
      }),
      { scroll: false },
    );
  };
  return (
    <>
      <section className="hero">
        <Heading title={copy.trip.title} description={copy.trip.intro}>
          <span className="hero-route" aria-hidden="true" />
        </Heading>
        <div className="search-card" role="search">
          <Form onSubmit={search} className="search-form">
            <label>
              {copy.trip.origin}
              <select
                name="origen"
                value={draft.origin}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setDraft((previous) => ({ ...previous, origin: value }));
                }}
                disabled={!states.value}
              >
                <option value="">{copy.all}</option>
                {states.value?.items.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {copy.trip.destination}
              <select
                name="destino"
                value={draft.destination}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setDraft((previous) => ({ ...previous, destination: value }));
                }}
                disabled={!states.value}
              >
                <option value="">{copy.all}</option>
                {states.value?.items.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>
            <Field
              name="fecha"
              title={copy.trip.date}
              type="date"
              value={draft.date}
              onChange={(value) =>
                setDraft((previous) => ({ ...previous, date: value }))
              }
              required={false}
              hint={copy.trip.dateZone}
            />
            <button className="primary" type="submit">
              {copy.search}
            </button>
          </Form>
          <Feedback error={states.error} retry={states.refresh} />
        </div>
      </section>
      <section className="content-section">
        <div className="inline-heading">
          <h2>{copy.trip.results}</h2>
          {(origin || destination || date) && (
            <Link href="/" scroll={false}>
              {copy.clear}
            </Link>
          )}
        </div>
        <Feedback error={catalogue.error} retry={catalogue.refresh} />
        {catalogue.loading && <Loading />}
        {catalogue.value &&
          (!catalogue.value.trips.length ? (
            <Empty>{copy.trip.empty}</Empty>
          ) : (
            <Masonry>
              {catalogue.value.trips.map((trip) => (
                <article className="panel trip-card" key={trip.id}>
                  <Schedule trip={trip} />
                  <Link className="button primary" href={"/viajes/" + trip.id}>
                    {copy.view}
                  </Link>
                </article>
              ))}
            </Masonry>
          ))}
      </section>
      {catalogue.value && catalogue.value.routes.length > 0 && (
        <section className="content-section route-section">
          <h2>{copy.trip.routes}</h2>
          <Masonry as="ul" className="routes-list">
            {catalogue.value.routes.map((route) => (
              <li key={route.id}>
                <Link
                  href={endpoint("/", {
                    origen: route.origin.id,
                    destino: route.destination.id,
                  })}
                >
                  <span>{route.origin.name}</span>
                  <span aria-hidden="true">→</span>
                  <strong>{route.destination.name}</strong>
                </Link>
              </li>
            ))}
          </Masonry>
        </section>
      )}
    </>
  );
}
