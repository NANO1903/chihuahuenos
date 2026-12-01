import { cookies } from "next/headers";
import { cookieName } from "./policy";
import type { Account, Data } from "./contracts";

export function upstream(path: string) {
  const base = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";
  const url = new URL(base);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error("Invalid API origin");
  return new URL("/v1" + path, url);
}
export async function session() {
  const token = cookies().get(cookieName)?.value;
  if (!token) return { state: "anonymous" } as const;
  try {
    const response = await fetch(upstream("/me"), {
      cache: "no-store",
      headers: { cookie: cookieName + "=" + encodeURIComponent(token) },
      signal: AbortSignal.timeout(12000),
    });
    if (response.ok)
      return {
        state: "active",
        account: ((await response.json()) as Data<Account>).data,
      } as const;
    if (response.status === 401) return { state: "anonymous" } as const;
    if (
      response.status === 403 &&
      (await response.json()).error?.code === "PASSWORD_CHANGE_REQUIRED"
    )
      return { state: "restricted" } as const;
  } catch {}
  return { state: "unavailable" } as const;
}
