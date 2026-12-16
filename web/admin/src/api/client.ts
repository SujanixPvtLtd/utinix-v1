// HTTP client for the admin API (/admin/v1).
// Conventions from contracts/openapi/admin.yaml: identity from the session cookie only (I-2, I-3),
// Idempotency-Key on every mutating call, errors as application/problem+json with a stable `code`,
// ETag/If-Match on updates for optimistic concurrency.
// While VITE_API_MOCKS is on, Mock Service Worker answers these calls from src/mocks.

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** RFC 9457 problem details, as the backend returns them. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, problem: Partial<Problem>) {
    super(problem.detail ?? problem.title ?? `Request failed (${String(status)})`);
    this.status = status;
    this.code = problem.code ?? "unknown";
  }
}

/** Thrown when the server rejects an update due to a stale ETag (HTTP 412). */
export class PreconditionFailedError extends ApiError {
  constructor(status: number, problem: Partial<Problem>) {
    super(status, problem);
    this.name = "PreconditionFailedError";
  }
}

/** How requests reach the server. The mock server swaps this only when a service worker is unavailable. */
let transport: (request: Request) => Promise<Response> = (request) => fetch(request);

export function setTransport(next: (request: Request) => Promise<Response>) {
  transport = next;
}

export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Fill `{name}` placeholders in a path; values are URL-encoded. */
export function buildPath(path: string, params: Record<string, string> = {}): string {
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = params[name];
    if (v === undefined) throw new Error(`Missing path parameter "${name}" for ${path}`);
    return encodeURIComponent(v);
  });
}

/** Resource ETag cache, keyed by request path. Populated from GET response ETag headers. */
const etagCache = new Map<string, string>();

/** Store an ETag for a resource path. */
export function setEtag(path: string, etag: string) {
  etagCache.set(path, etag);
}

/** Retrieve the cached ETag for a resource path, if any. */
export function getEtag(path: string): string | undefined {
  return etagCache.get(path);
}

function isSafePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//");
}

export interface ApiFetchOptions {
  query?: QueryParams;
  body?: unknown;
  /** Capture the ETag from a successful GET response into the cache. */
  captureEtag?: boolean;
  /** Send If-Match from the cache on mutating requests. */
  useEtag?: boolean;
  /** Cache key override for ETag lookup/storage. Defaults to the request path. */
  etagKey?: string;
}

export async function apiFetch<T>(
  method: Method,
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  if (!isSafePath(path)) throw new Error("Refusing to call a non-local path");
  const url = new URL(path, window.location.origin);
  for (const [k, v] of Object.entries(options.query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));

  const headers: Record<string, string> = { Accept: "application/json, application/problem+json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["Idempotency-Key"] = crypto.randomUUID();

  const etagKey = options.etagKey ?? path;
  if (options.useEtag && method !== "GET") {
    const etag = etagCache.get(etagKey);
    if (etag) headers["If-Match"] = etag;
  }

  const res = await transport(
    new Request(url, {
      method,
      headers,
      credentials: "same-origin",
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    }),
  );

  // Capture ETag from successful GET responses for later conditional updates.
  if (res.ok && options.captureEtag && method === "GET") {
    const etag = res.headers.get("etag");
    if (etag) etagCache.set(etagKey, etag);
  }

  if (!res.ok) {
    const contentType = res.headers.get("content-type") ?? "";
    const problem = contentType.includes("json") ? ((await res.json().catch(() => ({}))) as Partial<Problem>) : {};
    if (res.status === 412) throw new PreconditionFailedError(res.status, problem);
    throw new ApiError(res.status, problem);
  }
  if (res.status === 204 || res.status === 205) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
