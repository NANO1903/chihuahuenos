import { uuidPattern } from "./contracts";
export const cookieName = "chihuahuenos_session";
const id = uuidPattern;
const endpoints: Record<string, string[]> = {
  GET: [
    "/me",
    "/states",
    "/routes",
    `/routes/${id}`,
    "/trips",
    `/trips/${id}(?:/seats)?`,
    "/admin/trips",
    `/admin/trips/${id}`,
    "/me/cart",
    "/me/purchases",
    `/me/purchases/${id}`,
    "/me/trips",
    `/me/tickets/${id}`,
    "/me/profile/picture",
    "/me/identity-submissions",
    "/admin/identity-submissions",
    `/admin/identity-submissions/${id}/claims/${id}/files/${id}`,
    "/admin/staff",
    `/admin/staff/${id}`,
  ],
  POST: [
    "/session",
    "/registrations",
    "/states",
    "/routes",
    "/trips",
    `/trips/${id}/(?:publish|close)`,
    `/me/cart/${id}/(?:holds|checkout)`,
    `/me/cart/${id}/holds/${id}/release`,
    `/me/purchases/${id}/issue-tickets`,
    `/me/purchases/${id}/seats/${id}/cancel`,
    "/me/identity-submissions",
    `/admin/identity-submissions/${id}/(?:claim|review)`,
    "/admin/staff",
    `/admin/staff/${id}/(?:activate|edit-claim|role|remove)`,
  ],
  PUT: ["/session/password", "/me/profile/picture", `/me/cart/trips/${id}`],
  PATCH: ["/me/profile", `/states/${id}`, `/trips/${id}`, `/admin/staff/${id}`],
  DELETE: ["/session", "/me", `/admin/staff/${id}/edit-claim/${id}`],
};
export function isAllowed(method: string, path: string) {
  return (endpoints[method] ?? []).some((pattern) =>
    new RegExp("^" + pattern + "$").test(path),
  );
}
export function safeReturn(path: string | undefined) {
  if (
    !path ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[\\\x00-\x1f]/.test(path)
  )
    return undefined;
  try {
    const target = new URL(path, "http://local.invalid");
    if (
      target.origin !== "http://local.invalid" ||
      !(
        /^\/(?:viajes|cuenta|operacion)(?:\/|$)/.test(target.pathname) ||
        target.pathname === "/"
      )
    )
      return undefined;
    return target.pathname + target.search;
  } catch {
    return undefined;
  }
}
export const staffRole = (roles: readonly string[]) =>
  roles.includes("Admin") || roles.includes("Employee");
