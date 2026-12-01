import { notFound, redirect } from "next/navigation";
import { Application, type View } from "../components/application";
import { isId } from "./contracts";
import { safeReturn, staffRole } from "./policy";
import { session } from "./upstream";

function resolve(
  parts: string[],
):
  | { view: View; id?: string; guard?: "customer" | "staff" | "admin" }
  | undefined {
  const path = parts.join("/");
  const exact: Record<
    string,
    { view: View; guard?: "customer" | "staff" | "admin" }
  > = {
    "": { view: "catalogue" },
    ingresar: { view: "signin" },
    registro: { view: "register" },
    "cambiar-contrasena": { view: "password" },
    "cuenta/carrito": { view: "cart", guard: "customer" },
    "cuenta/boletos": { view: "tickets", guard: "customer" },
    "cuenta/viajes": { view: "history", guard: "customer" },
    "cuenta/informacion": { view: "profile", guard: "customer" },
    operacion: { view: "operations", guard: "staff" },
    "operacion/catalogo": { view: "trips", guard: "staff" },
    "operacion/catalogo/rutas": { view: "routes", guard: "staff" },
    "operacion/catalogo/estados": { view: "states", guard: "staff" },
    "operacion/catalogo/salidas/nueva": { view: "new-trip", guard: "staff" },
    "operacion/revisiones": { view: "reviews", guard: "staff" },
    "operacion/personal": { view: "people", guard: "admin" },
  };
  if (Object.hasOwn(exact, path)) return exact[path];
  const id = parts.at(-1);
  if (!id || !isId(id)) return undefined;
  switch (parts.slice(0, -1).join("/")) {
    case "viajes":
      return { view: "trip", id };
    case "cuenta/boletos":
      return { view: "purchase", id, guard: "customer" };
    case "cuenta/boletos/boleto":
      return { view: "ticket", id, guard: "customer" };
    case "operacion/catalogo/rutas":
      return { view: "route", id, guard: "staff" };
    case "operacion/catalogo/salidas":
      return { view: "staff-trip", id, guard: "staff" };
    case "operacion/personal":
      return { view: "member", id, guard: "admin" };
  }
}
export async function render(
  parts: string[],
  query: Record<string, string | string[] | undefined>,
) {
  const path = "/" + parts.join("/");
  if (path === "/cuenta") redirect("/cuenta/carrito");
  const target = resolve(parts);
  if (!target) notFound();
  const params = Object.fromEntries(
    Object.entries(query).map(([key, value]) => [
      key,
      typeof value === "string" ? value : undefined,
    ]),
  );
  const user = await session();
  const account = user.state === "active" ? user.account : null;
  const returnUrl = new URLSearchParams();
  if (target.guard) {
    for (const [key, value] of Object.entries(params))
      if (value !== undefined) returnUrl.set(key, value);
    const back =
      safeReturn(path + (returnUrl.size ? "?" + returnUrl : "")) ?? "/";
    if (user.state === "anonymous")
      redirect("/ingresar?volver=" + encodeURIComponent(back));
    if (user.state === "restricted")
      redirect("/cambiar-contrasena?volver=" + encodeURIComponent(back));
    if (user.state === "unavailable")
      return (
        <Application
          view="unavailable"
          account={null}
          path={path}
          query={params}
        />
      );
    const authorized =
      account &&
      (target.guard === "customer"
        ? account.roles.includes("Client")
        : target.guard === "admin"
          ? account.roles.includes("Admin")
          : staffRole(account.roles));
    if (!authorized)
      return (
        <Application
          view="forbidden"
          account={account}
          path={path}
          query={params}
        />
      );
  }
  if (target.view === "password" && user.state === "active")
    redirect("/operacion");
  return (
    <Application
      view={target.view}
      id={target.id}
      account={account}
      path={path}
      query={params}
    />
  );
}
