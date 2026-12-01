import type { Trip } from "./contracts";
type Zoned = {
  offset: string;
  epochMilliseconds: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};
type TemporalApi = {
  ZonedDateTime: {
    from(
      value: string,
      options: { disambiguation: "reject" | "earlier" | "later" },
    ): Zoned;
  };
};
let load: Promise<TemporalApi> | undefined;
async function temporal() {
  const runtime = globalThis as typeof globalThis & { Temporal?: TemporalApi };
  if (runtime.Temporal) return runtime.Temporal;
  load ??= import("./vendor/temporal-global.js").then(() => {
    if (!runtime.Temporal) throw new Error("Temporal unavailable");
    return runtime.Temporal;
  });
  return load;
}
export async function localOptions(
  local: string,
  zone: string,
): Promise<{ instant: string; offset: string }[]> {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || !zone) return [];
  const { ZonedDateTime } = await temporal();
  const value = local + "[" + zone + "]";
  const result = (date: Zoned) => ({
    instant: new Date(date.epochMilliseconds).toISOString(),
    offset: date.offset,
  });
  try {
    return [result(ZonedDateTime.from(value, { disambiguation: "reject" }))];
  } catch {}
  try {
    const [year, month, day, hour, minute] = local.split(/[-T:]/).map(Number);
    return (["earlier", "later"] as const)
      .map((disambiguation) => ZonedDateTime.from(value, { disambiguation }))
      .filter(
        (date) =>
          date.year === year &&
          date.month === month &&
          date.day === day &&
          date.hour === hour &&
          date.minute === minute,
      )
      .map(result)
      .filter(
        (date, index, all) =>
          all.findIndex((item) => item.instant === date.instant) === index,
      );
  } catch {
    return [];
  }
}
export function zonedInput(value: string, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function offsetFor(value: string, zone: string) {
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date(value))
    .find((p) => p.type === "timeZoneName")?.value;
  return offset === "GMT" ? "+00:00" : (offset?.replace("GMT", "") ?? "");
}
export async function dateRange(date: string) {
  const zone = "America/Mexico_City";
  const current = new Date(date + "T00:00:00Z");
  if (
    !Number.isFinite(current.getTime()) ||
    current.toISOString().slice(0, 10) !== date
  )
    return {};
  const next = new Date(current.getTime() + 86400000)
    .toISOString()
    .slice(0, 10);
  const [start, end] = await Promise.all([
    localOptions(date + "T00:00", zone),
    localOptions(next + "T00:00", zone),
  ]);
  return { departureFrom: start[0]?.instant, departureTo: end[0]?.instant };
}
export const money = (amount: string, currency: string) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(
    Number(amount),
  );
export const dateTime = (value: string, zone = "America/Mexico_City") =>
  new Intl.DateTimeFormat("es-MX", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
export const clockTime = (value: string, zone: string) =>
  new Intl.DateTimeFormat("es-MX", {
    timeZone: zone,
    timeStyle: "short",
  }).format(new Date(value));
export const routeName = (trip: Trip) =>
  trip.route.origin.name + " → " + trip.route.destination.name;
export const toMillis = (value: string) => new Date(value).getTime();
