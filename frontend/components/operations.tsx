"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ApiError, download, read, write } from "../lib/api";
import type {
  IdentityStatus,
  Review,
  Route,
  Sale,
  StaffTrip,
  State,
} from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import { BusSeatMap } from "./bus-seat-map";
import { Masonry } from "./masonry";
import { CatalogueNavigation, operationAreas } from "./operations-navigation";
import {
  localOptions,
  offsetFor,
  routeName,
  toMillis,
  zonedInput,
} from "../lib/time";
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
  Table,
  tripOption,
  useClock,
  useResource,
  useWork,
} from "./ui";

export function Operations({ isAdmin }: { isAdmin: boolean }) {
  const id = useId();
  return (
    <>
      <Heading title={copy.ops.homeTitle} />
      <Masonry className="feature-links">
        {operationAreas(isAdmin).map(({ href, title, description }, index) => (
          <Link
            key={href}
            href={href}
            aria-labelledby={id + "-title-" + index}
            aria-describedby={id + "-description-" + index}
          >
            <article>
              <h2 id={id + "-title-" + index}>{title}</h2>
              <p id={id + "-description-" + index}>{description}</p>
              <span className="operation-direction" aria-hidden="true">
                →
              </span>
            </article>
          </Link>
        ))}
      </Masonry>
    </>
  );
}
export function StaffCatalogue({
  view,
}: {
  view: "trips" | "routes" | "states";
}) {
  const router = useRouter(),
    work = useWork();
  const [sale, setSale] = useState<Sale | "">(""),
    [routeFilter, setRouteFilter] = useState("");
  const states = useResource(useCallback(() => allPages<State>("/states"), []));
  const routes = useResource(useCallback(() => allPages<Route>("/routes"), []));
  const trips = useResource(
    useCallback(
      () =>
        view === "trips"
          ? allPages<StaffTrip>("/admin/trips", {
              salesStatus: sale || undefined,
              routeId: routeFilter || undefined,
            })
          : Promise.resolve(null),
      [sale, routeFilter, view],
    ),
  );
  const [editState, setEditState] = useState<State>(),
    [duplicate, setDuplicate] = useState<string>();
  const active = view === "trips" ? trips : view === "routes" ? routes : states;
  async function saveState(data: FormData) {
    const name = formValue(data, "name").trim();
    if (!name || name.length > 100) throw new ApiError(400, "VALIDATION_ERROR");
    await write<State>(
      editState ? `/states/${editState.id}` : "/states",
      editState ? "PATCH" : "POST",
      { name },
    );
    setEditState(undefined);
    await Promise.all([states.refresh(), routes.refresh()]);
    work.setNotice(copy.done);
  }
  async function saveRoute(data: FormData) {
    setDuplicate(undefined);
    const originStateId = formValue(data, "origin"),
      destinationStateId = formValue(data, "destination");
    if (originStateId === destinationStateId)
      throw new ApiError(400, "VALIDATION_ERROR");
    try {
      await write<Route>("/routes", "POST", {
        originStateId,
        destinationStateId,
      });
      await routes.refresh();
      work.setNotice(copy.done);
    } catch (error) {
      if (
        error instanceof ApiError &&
        typeof error.details?.routeId === "string"
      )
        setDuplicate(error.details.routeId);
      throw error;
    }
  }
  return (
    <>
      <Heading title={copy.ops[view]} description={copy.ops[`${view}Intro`]}>
        {view === "trips" && (
          <Link
            className="button primary"
            href="/operacion/catalogo/salidas/nueva"
          >
            {copy.ops.newTrip}
          </Link>
        )}
      </Heading>
      <CatalogueNavigation active={view} />
      <Feedback
        error={
          work.error ??
          active.error ??
          (view === "states" ? undefined : (states.error ?? routes.error))
        }
        notice={work.notice}
        retry={active.refresh}
      />
      {duplicate && (
        <button
          type="button"
          onClick={() => router.push("/operacion/catalogo/rutas/" + duplicate)}
        >
          {copy.ops.duplicateRoute}
        </button>
      )}
      {view === "trips" && (
        <div className="inline-form panel content-section">
          <label>
            {copy.trip.route}
            <select
              value={routeFilter}
              onChange={(event) => setRouteFilter(event.currentTarget.value)}
            >
              <option value="">{copy.all}</option>
              {routes.value?.items.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.origin.name} → {route.destination.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {copy.ops.sale}
            <select
              value={sale}
              onChange={(event) =>
                setSale(event.currentTarget.value as Sale | "")
              }
            >
              <option value="">{copy.all}</option>
              {(["draft", "open", "closed"] as const).map((status) => (
                <option key={status} value={status}>
                  {label(status)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {view === "routes" && (
        <section className="panel content-section">
          <h2>{copy.ops.newRoute}</h2>
          <Form
            onSubmit={(data) => void work.run(() => saveRoute(data))}
            className="inline-form"
          >
            <StateSelect
              states={states.value?.items ?? []}
              name="origin"
              title={copy.trip.origin}
            />
            <StateSelect
              states={states.value?.items ?? []}
              name="destination"
              title={copy.trip.destination}
            />
            <button className="primary" disabled={work.busy} type="submit">
              {copy.ops.newRoute}
            </button>
          </Form>
        </section>
      )}
      {view === "states" && (
        <section className="panel content-section">
          <h2>{editState ? copy.ops.editState : copy.ops.newState}</h2>
          <Form
            key={editState?.id ?? "new"}
            onSubmit={(data) => void work.run(() => saveState(data))}
            className="inline-form"
          >
            <Field
              name="name"
              title={copy.ops.stateName}
              value={editState?.name}
            />
            <button className="primary" disabled={work.busy} type="submit">
              {editState ? copy.save : copy.ops.newState}
            </button>
            {editState && (
              <button type="button" onClick={() => setEditState(undefined)}>
                {copy.cancel}
              </button>
            )}
          </Form>
        </section>
      )}
      <section className="content-section">
        {active.loading && <Loading />}
        {active.value && !active.value.items.length && <Empty />}
        {view === "states" && states.value?.items.length ? (
          <Table caption={copy.ops.states} headers={[copy.ops.stateName, ""]}>
            {states.value.items.map((state) => (
              <tr key={state.id}>
                <th scope="row">{state.name}</th>
                <td>
                  <button
                    type="button"
                    onClick={() => {
                      setEditState(state);
                      document.getElementById("contenido")?.focus();
                    }}
                  >
                    {copy.ops.editState}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ) : null}
        {view === "routes" && routes.value?.items.length ? (
          <Table
            caption={copy.ops.routes}
            headers={[copy.trip.origin, copy.trip.destination, ""]}
          >
            {routes.value.items.map((route) => (
              <tr key={route.id}>
                <th scope="row">{route.origin.name}</th>
                <td>{route.destination.name}</td>
                <td>
                  <Link href={"/operacion/catalogo/rutas/" + route.id}>
                    {copy.ops.routeDetail}
                    <span className="sr-only">
                      {": " +
                        route.origin.name +
                        " → " +
                        route.destination.name}
                    </span>
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        ) : null}
        {view === "trips" && trips.value?.items.length ? (
          <Table
            caption={copy.ops.trips}
            headers={[copy.trip.route, copy.trip.departure, copy.ops.sale, ""]}
          >
            {trips.value.items.map((trip) => (
              <tr key={trip.id}>
                <th scope="row">{routeName(trip)}</th>
                <td>{tripOption(trip).split(" · ").slice(1).join(" · ")}</td>
                <td>
                  <Status value={trip.salesStatus} />
                </td>
                <td>
                  <Link href={"/operacion/catalogo/salidas/" + trip.id}>
                    {copy.ops.tripPreview}
                    <span className="sr-only">{": " + tripOption(trip)}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        ) : null}
      </section>
    </>
  );
}
function StateSelect({
  states,
  name,
  title,
}: {
  states: State[];
  name: string;
  title: string;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue="" required>
        <option value="" disabled>
          —
        </option>
        {states.map((state) => (
          <option key={state.id} value={state.id}>
            {state.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function RouteDetail({ id }: { id: string }) {
  const route = useResource(
    useCallback(() => read<Route>(`/routes/${id}`), [id]),
  );
  const trips = useResource(
    useCallback(
      () => allPages<StaffTrip>("/admin/trips", { routeId: id }),
      [id],
    ),
  );
  return (
    <>
      <Heading
        title={
          route.value
            ? route.value.data.origin.name +
              " → " +
              route.value.data.destination.name
            : copy.trip.route
        }
      />
      <CatalogueNavigation active="routes" detail />
      <Feedback
        error={route.error ?? trips.error}
        retry={() => {
          void route.refresh();
          void trips.refresh();
        }}
      />
      {trips.loading && <Loading />}
      {trips.value && !trips.value.items.length && (
        <Empty>{copy.trip.empty}</Empty>
      )}
      <Masonry>
        {trips.value?.items.map((trip) => (
          <article key={trip.id} className="panel trip-card">
            <Schedule trip={trip} />
            <div className="card-actions">
              <Status value={trip.salesStatus} />
              <Link href={"/operacion/catalogo/salidas/" + trip.id}>
                {copy.ops.tripPreview}
                <span className="sr-only">{": " + tripOption(trip)}</span>
              </Link>
            </div>
          </article>
        ))}
      </Masonry>
    </>
  );
}
type TimeFields = { when: string; zone: string; offset: string };
function TimeFieldsGroup({
  type,
  initial,
  zones,
  onUpdate,
}: {
  type: "departure" | "arrival";
  initial: TimeFields;
  zones: string[];
  onUpdate: (value: TimeFields) => void;
}) {
  const [value, setValue] = useState(initial);
  const [options, setOptions] = useState<{ instant: string; offset: string }[]>(
    [],
  );
  const listId = type + "-zones";
  useEffect(() => {
    let active = true;
    void localOptions(value.when, value.zone)
      .then((res) => {
        if (active) setOptions(res);
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [value.when, value.zone]);
  const set = (key: keyof TimeFields, newValue: string) => {
    const next = {
      ...value,
      [key]: newValue,
      ...(key !== "offset" ? { offset: "" } : {}),
    };
    setValue(next);
    onUpdate(next);
  };
  return (
    <fieldset>
      <legend>{copy.trip[type]}</legend>
      <Field
        name={type + "At"}
        title={copy.ops.time}
        type="datetime-local"
        value={value.when}
        onChange={(text) => set("when", text)}
      />
      <label>
        {copy.ops.zone}
        <input
          name={type + "Zone"}
          required
          list={listId}
          value={value.zone}
          onChange={(event) => set("zone", event.currentTarget.value)}
        />
      </label>
      <datalist id={listId}>
        {zones.map((zone) => (
          <option value={zone} key={zone} />
        ))}
      </datalist>
      {options.length > 1 && (
        <label>
          {copy.ops.selectOffset}
          <select
            value={value.offset}
            required
            onChange={(event) => set("offset", event.currentTarget.value)}
          >
            <option value="" disabled>
              —
            </option>
            {options.map((option) => (
              <option value={option.offset} key={option.instant}>
                UTC{option.offset}
              </option>
            ))}
          </select>
        </label>
      )}
      {value.when && value.zone && options.length === 1 && (
        <p className="muted">
          {copy.ops.offset} {options[0].offset}
        </p>
      )}
    </fieldset>
  );
}
function TripForm({
  trip,
  routes,
  onSaved,
  onConflict,
}: {
  trip?: StaffTrip;
  routes: Route[];
  onSaved: (trip: StaffTrip) => void;
  onConflict: () => Promise<unknown>;
}) {
  const work = useWork();
  const initial = (type: "departure" | "arrival"): TimeFields => {
    if (!trip) return { when: "", zone: "", offset: "" };
    const instant = type === "departure" ? trip.departureAt : trip.arrivalAt,
      zone =
        type === "departure" ? trip.departureTimeZone : trip.arrivalTimeZone;
    return {
      when: zonedInput(instant, zone),
      zone,
      offset: offsetFor(instant, zone),
    };
  };
  const departure = useRef(initial("departure")),
    arrival = useRef(initial("arrival"));
  const zones =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [];
  async function toInstant(fields: TimeFields) {
    const options = await localOptions(fields.when, fields.zone);
    if (!options.length) throw new Error(copy.ops.invalidTime);
    if (options.length === 1) return options[0].instant;
    const chosen = options.find((option) => option.offset === fields.offset);
    if (!chosen) throw new Error(copy.ops.selectOffset);
    return chosen.instant;
  }
  async function save(form: FormData) {
    const unchanged = (type: "departure" | "arrival", fields: TimeFields) => {
      const old = initial(type);
      return (
        old.when === fields.when &&
        old.zone === fields.zone &&
        old.offset === fields.offset
      );
    };
    const [departureAt, arrivalAt] = await Promise.all([
      trip && unchanged("departure", departure.current)
        ? trip.departureAt
        : toInstant(departure.current),
      trip && unchanged("arrival", arrival.current)
        ? trip.arrivalAt
        : toInstant(arrival.current),
    ]);
    if (toMillis(arrivalAt) <= toMillis(departureAt))
      throw new Error(copy.ops.arrivalAfter);
    const capacity = Number(formValue(form, "capacity")),
      inputFare = formValue(form, "basePrice").trim().replace(",", ".");
    if (
      !Number.isSafeInteger(capacity) ||
      capacity < 1 ||
      capacity > 1000 ||
      !/^\d{1,10}(?:\.\d{1,2})?$/.test(inputFare)
    )
      throw new ApiError(400, "VALIDATION_ERROR");
    const [whole, decimal = ""] = inputFare.split(".");
    const fare = String(Number(whole)) + "." + decimal.padEnd(2, "0");
    const data = {
      routeId: formValue(form, "routeId"),
      departureAt,
      arrivalAt,
      departureTimeZone: departure.current.zone,
      arrivalTimeZone: arrival.current.zone,
      capacity,
      basePrice: fare,
    };
    try {
      onSaved(
        (
          await write<StaffTrip>(
            trip ? `/trips/${trip.id}` : "/trips",
            trip ? "PATCH" : "POST",
            { ...data, ...(trip ? { revision: trip.revision } : {}) },
          )
        ).data,
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        ["TRIP_LOCKED", "STALE_REVISION"].includes(error.code)
      )
        await onConflict();
      throw error;
    }
  }
  return (
    <>
      <Feedback error={work.error} />
      <Form onSubmit={(data) => void work.run(() => save(data))}>
        <label>
          {copy.trip.route}
          <select name="routeId" defaultValue={trip?.route.id ?? ""} required>
            <option disabled value="">
              —
            </option>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.origin.name} → {route.destination.name}
              </option>
            ))}
          </select>
        </label>
        <div className="profile-grid">
          <TimeFieldsGroup
            type="departure"
            initial={departure.current}
            zones={zones}
            onUpdate={(value) => {
              departure.current = value;
            }}
          />
          <TimeFieldsGroup
            type="arrival"
            initial={arrival.current}
            zones={zones}
            onUpdate={(value) => {
              arrival.current = value;
            }}
          />
        </div>
        <Field
          name="capacity"
          title={copy.trip.capacity}
          type="number"
          value={trip?.capacity}
        />
        <Field
          name="basePrice"
          title={copy.trip.fare + " (MXN)"}
          value={trip?.basePrice}
        />
        <button
          className="primary"
          type="submit"
          disabled={work.busy || !routes.length}
        >
          {trip ? copy.save : copy.ops.newTrip}
        </button>
      </Form>
    </>
  );
}
export function StaffTripPage({ id }: { id?: string }) {
  const router = useRouter(),
    work = useWork();
  const trip = useResource(
    useCallback(
      () =>
        id ? read<StaffTrip>(`/admin/trips/${id}`) : Promise.resolve(null),
      [id],
    ),
    !!id,
  );
  const routes = useResource(useCallback(() => allPages<Route>("/routes"), []));
  const [editing, setEditing] = useState(false),
    [saleAction, setSaleAction] = useState<"publish" | "close">();
  const current = trip.value?.data;
  const now = useClock(trip.value?.serverNow);
  const draftDeparted =
    current?.salesStatus === "draft" && toMillis(current.departureAt) <= now;
  async function changeSale(action: "publish" | "close") {
    if (!current) return;
    try {
      const result = await write<StaffTrip>(
        `/trips/${current.id}/${action}`,
        "POST",
        { revision: current.revision },
      );
      await trip.refresh();
      work.setNotice(label(result.data.salesStatus));
    } catch (error) {
      const latest = await trip.refresh();
      if (
        action === "publish" &&
        error instanceof ApiError &&
        error.code === "TRIP_UNAVAILABLE" &&
        latest?.data.salesStatus === "draft" &&
        toMillis(latest.data.departureAt) <= toMillis(latest.serverNow)
      )
        throw new Error(copy.ops.publishPast);
      throw error;
    }
  }
  return (
    <>
      <Heading
        title={
          current
            ? routeName(current)
            : id
              ? copy.ops.tripPreview
              : copy.ops.newTrip
        }
      />
      <CatalogueNavigation active="trips" detail />
      <Feedback
        error={work.error ?? trip.error ?? routes.error}
        notice={work.notice}
        retry={() => {
          void trip.refresh();
          void routes.refresh();
        }}
      />
      {(trip.loading || routes.loading) && <Loading />}
      {!id && routes.value && (
        <section className="panel">
          <TripForm
            routes={routes.value.items}
            onSaved={(saved) =>
              router.push("/operacion/catalogo/salidas/" + saved.id)
            }
            onConflict={trip.refresh}
          />
        </section>
      )}
      {current && (
        <>
          <article className="panel">
            <Schedule trip={current} />
            <div className="inline-heading">
              <Status value={current.salesStatus} />
              <span>
                {copy.trip.capacity} · {current.capacity}
              </span>
            </div>
            {current.firstReservedAt && (
              <p className="muted">{copy.ops.locked}</p>
            )}
            <div className="actions">
              {!current.firstReservedAt && (
                <button type="button" onClick={() => setEditing(!editing)}>
                  {editing ? copy.cancel : copy.ops.editTrip}
                </button>
              )}
              {current.salesStatus === "draft" && (
                <button
                  type="button"
                  className="primary"
                  disabled={work.busy || draftDeparted}
                  aria-describedby={draftDeparted ? "publish-past" : undefined}
                  onClick={() => setSaleAction("publish")}
                >
                  {copy.ops.publish}
                </button>
              )}
              {current.salesStatus === "open" && (
                <button
                  type="button"
                  className="danger"
                  disabled={work.busy}
                  onClick={() => setSaleAction("close")}
                >
                  {copy.ops.close}
                </button>
              )}
            </div>
            {draftDeparted && (
              <p id="publish-past" className="muted">
                {copy.ops.publishPast}
              </p>
            )}
          </article>
          {editing && !current.firstReservedAt && routes.value && (
            <section className="panel content-section">
              <h2>{copy.ops.editTrip}</h2>
              <TripForm
                key={current.revision}
                trip={current}
                routes={routes.value.items}
                onSaved={() => {
                  setEditing(false);
                  void trip.refresh();
                  work.setNotice(copy.done);
                }}
                onConflict={async () => {
                  await trip.refresh();
                  work.setNotice(copy.errors.STALE_REVISION);
                }}
              />
            </section>
          )}
          <section className="content-section">
            <h2>{copy.trip.seats}</h2>
            {current.seats && <BusSeatMap seats={current.seats} />}
          </section>
        </>
      )}
      {saleAction && current && (
        <Confirm
          title={copy.ops[saleAction]}
          body={
            <>
              <p>{tripOption(current)}</p>
              {saleAction === "close" && <p>{copy.ops.closeBody}</p>}
            </>
          }
          action={copy.ops[saleAction]}
          onClose={() => setSaleAction(undefined)}
          onConfirm={() => void work.run(() => changeSale(saleAction))}
        />
      )}
    </>
  );
}

export function Reviews() {
  const work = useWork(),
    [filter, setFilter] = useState<IdentityStatus | "">(""),
    [claim, setClaim] = useState<Review>();
  const queue = useResource(
    useCallback(
      () =>
        allPages<Review>("/admin/identity-submissions", {
          status: filter || undefined,
        }),
      [filter],
    ),
    true,
  );
  const [file, setFile] = useState<{ url: string; type: string }>();
  const [decision, setDecision] = useState<"approved" | "rejected" | "">("");
  const fileRef = useRef<string>();
  const discard = useCallback(() => {
    if (fileRef.current) URL.revokeObjectURL(fileRef.current);
    fileRef.current = undefined;
    setFile(undefined);
  }, []);
  useEffect(
    () => () => {
      if (fileRef.current) URL.revokeObjectURL(fileRef.current);
    },
    [],
  );
  async function acquire(row: Review) {
    discard();
    setClaim(undefined);
    setDecision("");
    try {
      const result = await write<Review>(
        `/admin/identity-submissions/${row.submissionId}/claim`,
        "POST",
      );
      setClaim(result.data);
    } finally {
      void queue.refresh();
    }
  }
  async function evidence(entry: NonNullable<Review["files"]>[number]) {
    if (!claim?.claimId) return;
    discard();
    try {
      const blob = await download(
        `/admin/identity-submissions/${claim.submissionId}/claims/${claim.claimId}/files/${entry.id}`,
      );
      if (!["image/png", "image/jpeg", "application/pdf"].includes(blob.type))
        throw new ApiError(415, "UNSUPPORTED_FILE_CONTENT");
      const url = URL.createObjectURL(blob);
      fileRef.current = url;
      setFile({ url, type: blob.type });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === "CLAIM_LOST" ||
          error.status === 401 ||
          error.status === 403)
      ) {
        setClaim(undefined);
        await queue.refresh();
      }
      throw error;
    }
  }
  async function submitDecision(data: FormData) {
    if (!claim?.claimId || !decision || !file)
      throw new ApiError(400, "VALIDATION_ERROR");
    const reason = formValue(data, "reason").trim();
    if (decision === "rejected" && !reason)
      throw new ApiError(400, "VALIDATION_ERROR");
    try {
      await write(
        `/admin/identity-submissions/${claim.submissionId}/review`,
        "POST",
        { claimId: claim.claimId, decision, ...(reason ? { reason } : {}) },
      );
      discard();
      setClaim(undefined);
      work.setNotice(label(decision));
    } catch (error) {
      if (
        error instanceof ApiError &&
        ["CLAIM_LOST", "REVIEW_ALREADY_FINAL", "FORBIDDEN"].includes(error.code)
      ) {
        discard();
        setClaim(undefined);
      }
      throw error;
    } finally {
      void queue.refresh();
    }
  }
  return (
    <>
      <Heading title={copy.reviews} description={copy.ops.reviewsIntro} />
      <div className="inline-form panel">
        <label>
          {copy.ops.status}
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.currentTarget.value as IdentityStatus | "")
            }
          >
            <option value="">{copy.ops.pendingReviews}</option>
            {(["pending", "in_revision", "approved", "rejected"] as const).map(
              (status) => (
                <option key={status} value={status}>
                  {label(status)}
                </option>
              ),
            )}
          </select>
        </label>
        <button type="button" onClick={() => void queue.refresh()}>
          {copy.refresh}
        </button>
      </div>
      <Feedback
        error={work.error ?? queue.error}
        notice={work.notice}
        retry={queue.refresh}
      />
      {queue.loading && <Loading />}
      {queue.value && !queue.value.items.length && <Empty />}
      {queue.value?.items.length ? (
        <div className="content-section">
          <Table
            caption={copy.reviews}
            headers={[copy.auth.name, copy.ops.status, ""]}
          >
            {queue.value.items.map((row) => (
              <tr key={row.submissionId}>
                <th scope="row">{row.applicant.fullName}</th>
                <td>
                  <Status value={row.status} />
                </td>
                <td>
                  {["pending", "in_revision"].includes(row.status) && (
                    <button
                      type="button"
                      disabled={work.busy}
                      onClick={() => void work.run(() => acquire(row))}
                    >
                      {row.status === "in_revision"
                        ? copy.ops.viewClaim
                        : copy.ops.openReview}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </div>
      ) : null}
      {claim && (
        <section className="panel content-section">
          <div className="inline-heading">
            <h2>{claim.applicant.fullName}</h2>
            <Status value={claim.status} />
          </div>
          <h3>{copy.ops.evidence}</h3>
          {claim.files?.map((entry) => (
            <button
              key={entry.id}
              type="button"
              disabled={work.busy}
              onClick={() => void work.run(() => evidence(entry))}
            >
              {copy.ops.download} · {entry.contentType}
            </button>
          ))}
          {file && (
            <div className="evidence-preview">
              {file.type === "application/pdf" ? (
                <iframe sandbox="" src={file.url} title={copy.ops.evidence} />
              ) : (
                <Image
                  src={file.url}
                  alt={copy.ops.evidence}
                  width={600}
                  height={800}
                  unoptimized
                />
              )}
              <a
                href={file.url}
                download={
                  file.type === "application/pdf"
                    ? "identificacion.pdf"
                    : file.type === "image/png"
                      ? "identificacion.png"
                      : "identificacion.jpg"
                }
              >
                {copy.ops.download}
              </a>
            </div>
          )}
          {!file && <p className="muted">{copy.ops.readEvidence}</p>}
          <Form onSubmit={(data) => void work.run(() => submitDecision(data))}>
            <div className="field">
              <label htmlFor="review-decision">{copy.ops.decision}</label>
              <select
                id="review-decision"
                value={decision}
                required
                onChange={(event) =>
                  setDecision(event.currentTarget.value as typeof decision)
                }
              >
                <option value="" disabled>
                  {copy.ops.chooseDecision}
                </option>
                <option value="approved">{copy.ops.approve}</option>
                <option value="rejected">{copy.ops.reject}</option>
              </select>
            </div>
            <label>
              {copy.ops.rejectReason}
              <textarea
                name="reason"
                maxLength={1000}
                required={decision === "rejected"}
              />
            </label>
            <button
              type="submit"
              className="primary"
              disabled={work.busy || !file}
            >
              {copy.ops.decision}
            </button>
          </Form>
        </section>
      )}
    </>
  );
}
