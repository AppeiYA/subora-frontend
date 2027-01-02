import { clearAllOpenOrderIds } from "../../lib/openOrder";
import { ApiError } from "./errors";

/**
 * Token storage and single-use refresh coordination across requests and tabs.
 * Refresh tokens are single-use on the backend: reusing one revokes the whole
 * session family. We therefore run at most one refresh at a time (Web Locks
 * across tabs, single-flight promise within a tab) and always re-read storage
 * inside the lock before calling the refresh endpoint.
 */

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export type RefreshExecutor = (refreshToken: string) => Promise<TokenPair>;

const ACCESS_KEY = "subora.access_token";
const REFRESH_KEY = "subora.refresh_token";
const EXPIRED_KEY = "subora.session_expired_at";
const REFRESH_LOCK = "subora:refresh";
const CHANNEL_NAME = "subora:auth";

type Listener = () => void;

let inFlight: Promise<TokenPair | null> | null = null;
const expiredListeners = new Set<Listener>();
const tokenListeners = new Set<Listener>();

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function channel(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

const broadcast = channel();

export function readTokens(): TokenPair | null {
  const store = storage();
  if (!store) return null;
  const accessToken = store.getItem(ACCESS_KEY);
  const refreshToken = store.getItem(REFRESH_KEY);
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
}

export function saveTokens(tokens: TokenPair): void {
  const store = storage();
  if (!store) return;
  store.setItem(ACCESS_KEY, tokens.accessToken);
  store.setItem(REFRESH_KEY, tokens.refreshToken);
  tokenListeners.forEach((listener) => listener());
}

export function clearSession(): void {
  const store = storage();
  if (!store) return;
  store.removeItem(ACCESS_KEY);
  store.removeItem(REFRESH_KEY);
  clearAllOpenOrderIds();
  tokenListeners.forEach((listener) => listener());
}

export function invalidateSession(): void {
  clearSession();
  notifyExpired();
}

export function hasSession(): boolean {
  return readTokens() !== null;
}

export function onTokensChanged(listener: Listener): () => void {
  tokenListeners.add(listener);
  return () => tokenListeners.delete(listener);
}

/** Fired when this tab or another tab loses its session (expired / reused token). */
export function onSessionExpired(listener: Listener): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

function notifyExpired(): void {
  const store = storage();
  try {
    store?.setItem(EXPIRED_KEY, String(Date.now()));
  } catch {
    // Storage may be unavailable; local listeners still fire.
  }
  try {
    broadcast?.postMessage({ type: "expired" });
  } catch {
    // Ignore closed channel.
  }
  expiredListeners.forEach((listener) => listener());
}

broadcast?.addEventListener("message", (event: MessageEvent) => {
  if (event.data?.type === "expired") {
    expiredListeners.forEach((listener) => listener());
  } else if (event.data?.type === "tokens") {
    tokenListeners.forEach((listener) => listener());
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event: StorageEvent) => {
    if (event.key === ACCESS_KEY || event.key === REFRESH_KEY || event.key === null) {
      tokenListeners.forEach((listener) => listener());
    }
    if (event.key === EXPIRED_KEY && event.newValue) {
      expiredListeners.forEach((listener) => listener());
    }
  });
}

export function getRefreshInFlight(): Promise<TokenPair | null> | null {
  return inFlight;
}

/**
 * Rotate the refresh token once. `seenRefreshToken` is the token that triggered
 * the 401. If another tab already rotated it while we waited on the lock, its
 * new pair is returned instead of spending the already-used token.
 */
export function refreshSession(
  executor: RefreshExecutor,
  seenRefreshToken?: string,
): Promise<TokenPair | null> {
  if (inFlight) return inFlight;

  inFlight = runRefresh(executor, seenRefreshToken).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runRefresh(
  executor: RefreshExecutor,
  seenRefreshToken?: string,
): Promise<TokenPair | null> {
  const criticalSection = async (): Promise<TokenPair | null> => {
    const current = readTokens();
    if (!current?.refreshToken) {
      clearSession();
      notifyExpired();
      return null;
    }

    if (seenRefreshToken && current.refreshToken !== seenRefreshToken) {
      // Another tab already rotated this single-use token.
      return current;
    }

    try {
      const next = await executor(current.refreshToken);
      saveTokens(next);
      try {
        broadcast?.postMessage({ type: "tokens" });
      } catch {
        // Ignore closed channel.
      }
      return next;
    } catch (error) {
      // A rate limit or server outage does not consume the refresh token.
      const status = error instanceof ApiError ? error.status : 0;
      const tokenStillCurrent = readTokens()?.refreshToken === current.refreshToken;
      if (tokenStillCurrent && status > 0 && status < 500 && status !== 429) {
        clearSession();
        notifyExpired();
      }
      throw error;
    }
  };

  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (locks?.request) {
    return locks.request(REFRESH_LOCK, criticalSection);
  }
  return criticalSection();
}
