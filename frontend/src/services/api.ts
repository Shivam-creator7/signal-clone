import type { Session } from "@/types/auth";
// Keep the refresh cookie first-party when Vercel proxies /api to Railway.
export const base =
  process.env.NEXT_PUBLIC_API_URL === "same-origin"
    ? ""
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:8011";
let token = "",
  expires = 0,
  identity = "";
let renewing: Promise<Session> | null = null;
let generation = 0;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function clearSession() {
  generation++;
  token = identity = "";
  expires = 0;
  renewing = null;
  window.dispatchEvent(new Event("signed-out"));
}
export function remember(session: Session) {
  token = session.access_token;
  expires = Date.now() + session.expires_in * 1000;
  identity = session.user.id;
}
export function refreshSession() {
  if (!renewing) {
    const current = generation;
    renewing = apiRequest<Session>("/auth/refresh", { method: "POST" }, false)
      .then((s) => {
        if (generation !== current || (identity && s.user.id !== identity))
          throw new ApiError(401, "Session changed.");
        remember(s);
        return s;
      })
      .catch((e) => {
        if (generation === current && e.status === 401) clearSession();
        throw e;
      })
      .finally(() => {
        if (generation === current) renewing = null;
      });
  }
  return renewing;
}
export async function accessToken() {
  if (!token || expires < Date.now() + 5000) await refreshSession();
  return token;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  protectedRoute = true,
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  const used = protectedRoute ? await accessToken() : "";
  if (used) headers.set("Authorization", "Bearer " + used);
  let response: Response;
  try {
    response = await fetch(base + "/api" + path, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(
      0,
      "Can’t reach Signal Clone. Check your connection and try again.",
    );
  }
  if (response.status === 401 && protectedRoute && retry && token) {
    if (used === token) await refreshSession();
    return apiRequest<T>(path, options, true, false);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (protectedRoute && response.status === 401) clearSession();
    throw new ApiError(
      response.status,
      typeof body?.detail === "string"
        ? body.detail
        : body?.detail?.[0]?.msg || "Request failed. Please try again.",
    );
  }
  return body;
}
export const post = (value?: unknown) => ({
  method: "POST",
  body: JSON.stringify(value),
});
export const patch = (value: unknown) => ({ ...post(value), method: "PATCH" });
export const search = (q: string) => "?q=" + encodeURIComponent(q.trim());
export const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Try again.";
