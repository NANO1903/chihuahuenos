import type { NextRequest } from "next/server";
import { cookieName, isAllowed } from "../../../lib/policy";
import { upstream } from "../../../lib/upstream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const nocache = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const error = (status: number, code: string) =>
  Response.json({ error: { code } }, { status, headers: nocache });
type Context = { params: { segments: string[] } };
async function proxy(request: NextRequest, { params }: Context) {
  const method = request.method,
    path = "/" + params.segments.join("/");
  if (!isAllowed(method, path)) return error(404, "NOT_FOUND");
  const headers = new Headers();
  if (method !== "GET") {
    const origin = request.headers.get("origin");
    const accepted = (
      process.env.WEB_ORIGINS ?? "http://localhost:3000,http://127.0.0.1:3000"
    )
      .split(",")
      .map((value) => value.trim());
    if (!origin || !accepted.includes(origin))
      return error(403, "CSRF_REJECTED");
    const host = request.headers.get("host");
    const requestProtocol = request.nextUrl.protocol;
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const actualProtocol =
      forwardedProto === "https" && origin.startsWith("https:")
        ? "https:"
        : requestProtocol;
    if (origin !== actualProtocol + "//" + host)
      return error(403, "CSRF_REJECTED");
    headers.set("origin", origin);
  }
  const cookie = request.cookies.get(cookieName);
  if (cookie)
    headers.set("cookie", cookieName + "=" + encodeURIComponent(cookie.value));
  for (const key of ["content-type", "x-csrf-token", "idempotency-key"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const target = upstream(path);
    target.search = request.nextUrl.search;
    const options: RequestInit & { duplex?: "half" } = {
      method,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(25000),
    };
    if (method !== "GET" && request.body) {
      options.body = request.body;
      options.duplex = "half";
    }
    const upstreamResponse = await fetch(target, options);
    const responseHeaders = new Headers(nocache);
    for (const key of [
      "content-type",
      "content-disposition",
      "x-csrf-token",
      "idempotent-replayed",
    ]) {
      const value = upstreamResponse.headers.get(key);
      if (value) responseHeaders.set(key, value);
    }
    for (const value of upstreamResponse.headers.getSetCookie()) {
      if (value.startsWith(cookieName + "="))
        responseHeaders.append(
          "set-cookie",
          value.replace(/;\s*Path=\/v1(?=;|$)/i, "; Path=/"),
        );
    }
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch {
    return error(503, "API_UNAVAILABLE");
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
};
