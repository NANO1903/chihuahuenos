import {
  type ApiErrorBody,
  type ApiPath,
  type Data,
  type Page,
} from "./contracts";
import { copy } from "./es-MX";
let csrf: string | null = null;
export function resetSessionToken() {
  csrf = null;
}
export function hasSessionToken() {
  return csrf !== null;
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(copy.errors[code] ?? copy.errors.UNKNOWN);
  }
}
type Options = {
  method?: string;
  body?: unknown;
  key?: string;
  signal?: AbortSignal;
};
async function transport(
  path: ApiPath,
  options: Options = {},
  recover = true,
): Promise<Response> {
  const { method = "GET", body, key, signal } = options;
  const headers = new Headers();
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart)
    headers.set("Content-Type", "application/json");
  if (key) headers.set("Idempotency-Key", key);
  const privateWrite =
    method !== "GET" &&
    !(method === "POST" && (path === "/session" || path === "/registrations"));
  if (privateWrite && !csrf && path !== "/session/password")
    await transport("/me", { signal }, false);
  if (csrf && method !== "GET") headers.set("X-CSRF-Token", csrf);
  let result: Response;
  try {
    result = await fetch("/v1" + path, {
      method,
      headers,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      body:
        body === undefined
          ? undefined
          : multipart
            ? body
            : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(503, "API_UNAVAILABLE");
  }
  const token = result.headers.get("X-CSRF-Token");
  if (token) csrf = token;
  if (result.ok) {
    if (method === "DELETE" && (path === "/session" || path === "/me"))
      resetSessionToken();
    return result;
  }
  const failure = (await result
    .json()
    .catch(() => null)) as ApiErrorBody | null;
  const code =
    failure?.error?.code ??
    (result.status === 503 ? "API_UNAVAILABLE" : "UNKNOWN");
  if (
    recover &&
    privateWrite &&
    code === "CSRF_REJECTED" &&
    path !== "/session/password"
  ) {
    await transport("/me", { signal }, false);
    return transport(path, options, false);
  }
  if (result.status === 401 && path !== "/session") {
    resetSessionToken();
    window.dispatchEvent(new Event("chihuahua:session-expired"));
  }
  if (result.status === 403 && code === "FORBIDDEN")
    window.dispatchEvent(new Event("chihuahua:permissions-changed"));
  throw new ApiError(result.status, code, failure?.error.details);
}
export async function request<T>(path: ApiPath, options?: Options): Promise<T> {
  const result = await transport(path, options);
  return result.status === 204 ? (undefined as T) : result.json();
}
export const read = <T>(path: ApiPath, signal?: AbortSignal) =>
  request<Data<T>>(path, { signal });
export const page = <T>(path: ApiPath, signal?: AbortSignal) =>
  request<Page<T>>(path, { signal });
export const write = <T>(
  path: ApiPath,
  method: string,
  body?: unknown,
  key?: string,
) => request<Data<T>>(path, { method, body, key });
export const download = async (path: ApiPath) => (await transport(path)).blob();
export function operationKey(
  namespace: string,
  owner: string,
  identity: string,
) {
  const slot = ["chihuahua", "command", owner, namespace, identity].join(":");
  let key: string;
  try {
    key = sessionStorage.getItem(slot) ?? crypto.randomUUID();
    sessionStorage.setItem(slot, key);
  } catch {
    key = crypto.randomUUID();
  }
  return {
    key,
    done: () => {
      try {
        sessionStorage.removeItem(slot);
      } catch {}
    },
  };
}
export function clearRecovery() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith("chihuahua:command:")) sessionStorage.removeItem(key);
    }
  } catch {}
}
