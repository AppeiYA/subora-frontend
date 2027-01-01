import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  activateFallback,
  isBackendUnavailable,
  isFallbackActive,
  resetFallback,
  subscribeFallback,
  withFallback,
} from "../src/services/fallback";
import { ApiError } from "../src/services/http/errors";

interface DemoService {
  get(): Promise<string>;
}

function makeService(live: () => Promise<string>, mock: () => Promise<string>) {
  const liveFn = vi.fn(live);
  const mockFn = vi.fn(mock);
  const service = withFallback<DemoService>({ get: liveFn }, { get: mockFn }, "cards");
  return { service, liveFn, mockFn };
}

beforeEach(() => {
  resetFallback();
});

describe("mock fallback system", () => {
  it("uses the live service while the backend is healthy", async () => {
    const { service, liveFn, mockFn } = makeService(
      async () => "live",
      async () => "mock",
    );

    await expect(service.get()).resolves.toBe("live");
    expect(liveFn).toHaveBeenCalledTimes(1);
    expect(mockFn).not.toHaveBeenCalled();
    expect(isFallbackActive()).toBe(false);
  });

  it("falls back to the mock on a network error and keeps using it", async () => {
    const { service, liveFn, mockFn } = makeService(
      async () => {
        throw new ApiError(0, "Network unavailable. Check your connection and try again.");
      },
      async () => "mock",
    );

    await expect(service.get()).resolves.toBe("mock");
    expect(isFallbackActive()).toBe(true);
    expect(mockFn).toHaveBeenCalledTimes(1);

    // Later calls skip the live service until fallback is reset.
    await expect(service.get()).resolves.toBe("mock");
    expect(liveFn).toHaveBeenCalledTimes(1);
    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  it("falls back on 5xx and notifies subscribers once", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeFallback(listener);
    const { service } = makeService(
      async () => {
        throw new ApiError(500, "internal server error");
      },
      async () => "mock",
    );

    await expect(service.get()).resolves.toBe("mock");
    await expect(service.get()).resolves.toBe("mock");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it.each([400, 401, 403, 404, 409, 429])(
    "rethrows a real backend answer (%i) without starting fallback",
    async (status) => {
      const { service, mockFn } = makeService(
        async () => {
          throw new ApiError(status, "backend said no");
        },
        async () => "mock",
      );

      await expect(service.get()).rejects.toMatchObject({ status });
      expect(mockFn).not.toHaveBeenCalled();
      expect(isFallbackActive()).toBe(false);
    },
  );

  it("does not hide programming errors", async () => {
    const { service, mockFn } = makeService(
      async () => {
        throw new TypeError("bug in the service");
      },
      async () => "mock",
    );

    await expect(service.get()).rejects.toBeInstanceOf(TypeError);
    expect(mockFn).not.toHaveBeenCalled();
    expect(isFallbackActive()).toBe(false);
  });

  it("returns to the live service after reset", async () => {
    const { service, liveFn } = makeService(
      async () => "live",
      async () => "mock",
    );
    activateFallback("cards");
    await expect(service.get()).resolves.toBe("mock");
    expect(liveFn).not.toHaveBeenCalled();

    resetFallback();
    await expect(service.get()).resolves.toBe("live");
    expect(isFallbackActive()).toBe(false);
  });

  it("can be disabled so the live service is returned untouched", async () => {
    const live = { get: vi.fn(async () => "live") };
    const mock = { get: vi.fn(async () => "mock") };
    const service = withFallback(live, mock, "auth", false);

    expect(service).toBe(live);
    activateFallback("auth");
    await expect(service.get()).resolves.toBe("live");
    expect(mock.get).not.toHaveBeenCalled();
  });

  it("classifies only network, timeout and 5xx errors as backend unavailable", () => {
    expect(isBackendUnavailable(new ApiError(0, "network"))).toBe(true);
    expect(isBackendUnavailable(new ApiError(408, "timeout"))).toBe(true);
    expect(isBackendUnavailable(new ApiError(500, "boom"))).toBe(true);
    expect(isBackendUnavailable(new ApiError(503, "down"))).toBe(true);
    expect(isBackendUnavailable(new ApiError(429, "slow down"))).toBe(false);
    expect(isBackendUnavailable(new ApiError(401, "no"))).toBe(false);
    expect(isBackendUnavailable(new Error("plain"))).toBe(false);
  });
});
