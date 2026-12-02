/**
 * Centralized cookie-aware FastAPI client.
 *
 * Local Vite requests use the same-origin `/backend-api` proxy. A deployed
 * client may set VITE_API_BASE_URL to the API origin. Tokens never enter JS
 * storage; the browser sends the backend's HttpOnly cookies.
 */

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (configuredBaseUrl ?? "/backend-api").replace(/\/$/, "");

const REQUEST_TIMEOUT_MS = 10_000;
const AUTH_BASE = "/api/v1/auth";
const CSRF_PATH = `${AUTH_BASE}/csrf`;
const AUTH_MUTATION_PATHS = new Set([
  `${AUTH_BASE}/register`,
  `${AUTH_BASE}/login`,
  `${AUTH_BASE}/refresh`,
  `${AUTH_BASE}/logout`,
]);
export const AUTH_SESSION_EXPIRED_EVENT = "harvestflow:auth-session-expired";

// Other completed frontend modules still use their local mock sources.
// Decision generation always uses the live backend service.
export const USE_MOCK_DATA = (import.meta.env.VITE_USE_MOCK_DATA as string | undefined) !== "false";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions<TBody = unknown> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: TBody;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface CsrfResponse {
  csrf_token: string;
}

let csrfCache: { token: string; expiresAt: number } | null = null;
let csrfInFlight: Promise<string> | null = null;
let refreshInFlight: Promise<void> | null = null;

function errorMessage(response: Response, body: string): string {
  if (body) {
    try {
      const payload = JSON.parse(body) as {
        detail?: unknown;
        errors?: Array<{ msg?: unknown }>;
      };
      if (typeof payload.detail === "string") return payload.detail;
      const firstValidationMessage = payload.errors?.find(
        (error) => typeof error.msg === "string",
      )?.msg;
      if (typeof firstValidationMessage === "string") return firstValidationMessage;
    } catch {
      return body;
    }
    return body;
  }
  return response.statusText || `Request failed: ${response.status}`;
}

function isAuthMutation(path: string, method: string): boolean {
  return method === "POST" && AUTH_MUTATION_PATHS.has(path.split("?", 1)[0]);
}

function invalidateCsrfToken(): void {
  csrfCache = null;
}

export function getCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && csrfCache && Date.now() < csrfCache.expiresAt) {
    return Promise.resolve(csrfCache.token);
  }
  if (csrfInFlight) return csrfInFlight;

  csrfCache = null;
  csrfInFlight = request<CsrfResponse>(CSRF_PATH, {}, { skipRefresh: true })
    .then((response) => {
      csrfCache = { token: response.csrf_token, expiresAt: Date.now() + 50 * 60_000 };
      return response.csrf_token;
    })
    .finally(() => {
      csrfInFlight = null;
    });
  return csrfInFlight;
}

function emitSessionExpired(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
  }
}

function refreshAccessSession(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = request<unknown>(
      `${AUTH_BASE}/refresh`,
      { method: "POST" },
      {
        skipRefresh: true,
      },
    )
      .then(() => undefined)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

interface RetryState {
  authRetried?: boolean;
  csrfRetried?: boolean;
  skipRefresh?: boolean;
}

async function request<TResponse, TBody = unknown>(
  path: string,
  options: RequestOptions<TBody> = {},
  retries: RetryState = {},
): Promise<TResponse> {
  const { method = "GET", body, headers, signal } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
  const requestSignal = signal
    ? AbortSignal.any([signal, timeoutController.signal])
    : timeoutController.signal;

  try {
    const requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...headers,
    };
    if (isAuthMutation(normalizedPath, method)) {
      requestHeaders["X-CSRF-Token"] = await getCsrfToken();
    }

    const response = await fetch(url, {
      method,
      credentials: "include",
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: requestSignal,
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      const apiError = new ApiError(response.status, errorMessage(response, bodyText));

      if (
        response.status === 403 &&
        isAuthMutation(normalizedPath, method) &&
        !retries.csrfRetried
      ) {
        invalidateCsrfToken();
        await getCsrfToken(true);
        return request<TResponse, TBody>(path, options, { ...retries, csrfRetried: true });
      }

      if (
        response.status === 401 &&
        !retries.skipRefresh &&
        !AUTH_MUTATION_PATHS.has(normalizedPath)
      ) {
        if (retries.authRetried) {
          emitSessionExpired();
          throw new ApiError(401, "Your session has expired. Please log in again.");
        }
        try {
          await refreshAccessSession();
          return request<TResponse, TBody>(path, options, { ...retries, authRetried: true });
        } catch {
          emitSessionExpired();
          throw new ApiError(401, "Your session has expired. Please log in again.");
        }
      }
      if (response.status === 401 && normalizedPath === `${AUTH_BASE}/me`) {
        emitSessionExpired();
      }
      throw apiError;
    }

    if (response.status === 204) return undefined as TResponse;
    return (await response.json()) as TResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(408, "The request timed out.");
    }
    throw new ApiError(0, "Unable to connect to HarvestFlow backend.");
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T, B = unknown>(
    path: string,
    body?: B,
    options?: Omit<RequestOptions<B>, "method" | "body">,
  ) => request<T, B>(path, { ...options, method: "POST", body }),
  put: <T, B = unknown>(
    path: string,
    body?: B,
    options?: Omit<RequestOptions<B>, "method" | "body">,
  ) => request<T, B>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
