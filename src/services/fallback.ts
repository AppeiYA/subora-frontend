import { isApiError } from "./http/errors";

/**
 * Mock fallback system.
 *
 * Every service can be wrapped in `withFallback(live, mock, name)`. The wrapper
 * calls the live service first. When the backend cannot answer (network error,
 * timeout or 5xx), it switches the whole app to mock mode and serves the
 * request from the in-memory mock service. Later calls skip the live service
 * until `resetFallback()` is called.
 *
 * Real backend answers (400, 401, 409, 429, ...) never start fallback mode:
 * they are shown to the user as normal errors.
 */

export type ServiceName = "auth" | "subscriptions" | "cards";

type Listener = () => void;

let activeService: ServiceName | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function isFallbackActive(): boolean {
  return activeService !== null;
}

export function activeFallbackService(): ServiceName | null {
  return activeService;
}

export function subscribeFallback(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Leave mock mode and try the live backend again. */
export function resetFallback(): void {
  if (activeService === null) return;
  activeService = null;
  emit();
}

/** Enter mock mode directly (used by tests; normal code goes through withFallback). */
export function activateFallback(service: ServiceName): void {
  if (activeService !== null) return;
  activeService = service;
  emit();
}

/** Failures that mean the backend could not answer. */
export function isBackendUnavailable(error: unknown): boolean {
  if (!isApiError(error)) return false;
  return error.status === 0 || error.status === 408 || error.status >= 500;
}

type AnyFunction = (...args: unknown[]) => unknown;

/**
 * Returns a service with the same interface as `live`. It uses `live` while the
 * backend is healthy and `mock` once the backend is unavailable.
 */
export function withFallback<T extends object>(
  live: T,
  mock: T,
  service: ServiceName,
  enabled: boolean | (() => boolean) = true,
): T {
  if (typeof enabled === "boolean" && !enabled) return live;
  const isEnabled = () => (typeof enabled === "function" ? enabled() : enabled);

  return new Proxy(live, {
    get(target, property, receiver) {
      const liveMember: unknown = Reflect.get(target, property, receiver);
      const mockMember: unknown = Reflect.get(mock, property, mock);
      if (typeof liveMember !== "function" || typeof mockMember !== "function") {
        return liveMember;
      }

      const liveFn = liveMember as AnyFunction;
      const mockFn = mockMember as AnyFunction;

      return (...args: unknown[]) => {
        if (!isEnabled()) return liveFn.apply(target, args);
        const runMock = () => mockFn.apply(mock, args);
        if (activeService !== null) return runMock();

        return Promise.resolve()
          .then(() => liveFn.apply(target, args))
          .catch((error: unknown) => {
            if (!isBackendUnavailable(error)) throw error;
            activateFallback(service);
            return runMock();
          });
      };
    },
  });
}
