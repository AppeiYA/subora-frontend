import { env } from "../../lib/env";
import type { Envelope, ListDto, TokenPairDto } from "../../types/api";
import { ApiError, RATE_LIMIT_MESSAGE } from "./errors";
import {
  getRefreshInFlight,
  invalidateSession,
  readTokens,
  refreshSession,
} from "./session";

/**
 * The ONLY file in the frontend that calls fetch.
 * Adds the base URL and bearer token, unwraps {success, message, data}, throws
 * ApiError, waits for an in-flight refresh, and retries a 401 once.
 */

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface Http {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
}

const trimmedOrigin = env.apiUrl.replace(/\/+$/, "");
const BASE_URL = /\/api\/v\d+$/.test(trimmedOrigin)
  ? trimmedOrigin
  : `${trimmedOrigin}${env.apiBasePath}`;

/** Rate-limited auth routes must never be auto-retried on 401. */
function isRateLimitedAuthCall(path: string): boolean {
  return (
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/refresh" ||
    path === "/auth/logout"
  );
}

async function send<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  const tokens = readTokens();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      signal: options?.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(0, "Network unavailable. Check your connection and try again.");
  }

  let envelope: Envelope<T>;
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    throw new ApiError(response.status, response.ok ? "Invalid response from server." : RATE_LIMIT_MESSAGE_FALLBACK(response.status));
  }

  if (!response.ok || envelope.success === false) {
    const message = response.status === 429
      ? RATE_LIMIT_MESSAGE
      : (envelope.message || RATE_LIMIT_MESSAGE_FALLBACK(response.status));
    throw new ApiError(response.status, message, envelope.error ?? null, envelope.details ?? []);
  }

  return envelope.data as T;
}

function RATE_LIMIT_MESSAGE_FALLBACK(status: number): string {
  if (status === 429) return RATE_LIMIT_MESSAGE;
  if (status >= 500) return "The server is temporarily unavailable.";
  return "Something went wrong. Please try again.";
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  const noRetry = isRateLimitedAuthCall(path);

  // If another request (or another tab) is rotating the single-use refresh
  // token, wait for it before attaching the access token.
  if (!noRetry) {
    const inflight = getRefreshInFlight();
    if (inflight) await inflight.catch(() => undefined);
  }

  try {
    return await send<T>(method, path, body, options);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || noRetry || options?.signal?.aborted) {
      throw error;
    }

    const seenRefreshToken = readTokens()?.refreshToken;
    if (!seenRefreshToken) {
      invalidateSession();
      throw error;
    }

    try {
      const refreshed = await refreshSession(
        (refreshToken) =>
          send<TokenPairDto>("POST", "/auth/refresh", { refresh_token: refreshToken }).then(
            (dto) => ({
              accessToken: dto.access_token,
              refreshToken: dto.refresh_token,
            }),
          ),
        seenRefreshToken,
      );
      if (!refreshed) throw error;
    } catch (refreshError) {
      // Surface 429 verbatim; otherwise keep the original 401.
      if (refreshError instanceof ApiError && refreshError.status === 429) throw refreshError;
      throw error;
    }

    // Retry the original request exactly once.
    return await send<T>(method, path, body, options);
  }
}

/**
 * List endpoints answer either as `{ items: [...] }` (OpenAPI spec) or as a
 * bare array (current staging backend). Both shapes give the same list.
 */
export function toItems<T>(data: ListDto<T> | T[] | null | undefined): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}

export const http: Http = {
  get: <T>(path: string, options?: RequestOptions) => request<T>("GET", path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, body, options),
};
