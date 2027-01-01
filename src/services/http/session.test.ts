import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./errors";
import {
  onSessionExpired,
  readTokens,
  refreshSession,
  saveTokens,
} from "./session";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Minimal serial Web Locks implementation shared by simulated tabs. */
function installFakeLocks() {
  let held = false;
  const queue: Array<() => void> = [];
  const fakeLocks = {
    request: (_name: string, callback: () => Promise<unknown>) =>
      new Promise((resolve, reject) => {
        const acquire = () => {
          held = true;
          Promise.resolve()
            .then(callback)
            .then(resolve, reject)
            .finally(() => {
              held = false;
              queue.shift()?.();
            });
        };
        if (held) queue.push(acquire);
        else acquire();
      }),
  };
  Object.defineProperty(navigator, "locks", { value: fakeLocks, configurable: true });
}

beforeEach(() => {
  localStorage.clear();
  installFakeLocks();
  saveTokens({ accessToken: "access-0", refreshToken: "refresh-0" });
});

describe("single refresh", () => {
  it("runs only one refresh for concurrent callers and waits for it", async () => {
    expect(navigator.locks?.request).toBeTypeOf("function");
    expect(readTokens()?.refreshToken).toBe("refresh-0");
    const gate = deferred<{ accessToken: string; refreshToken: string }>();
    const executor = vi.fn(() => gate.promise);

    const first = refreshSession(executor, "refresh-0");
    const second = refreshSession(executor, "refresh-0");
    const third = refreshSession(executor, "refresh-0");

    await vi.waitFor(() => expect(executor).toHaveBeenCalledTimes(1));
    expect(executor).toHaveBeenCalledWith("refresh-0");

    gate.resolve({ accessToken: "access-1", refreshToken: "refresh-1" });
    const results = await Promise.all([first, second, third]);

    expect(results).toEqual([
      { accessToken: "access-1", refreshToken: "refresh-1" },
      { accessToken: "access-1", refreshToken: "refresh-1" },
      { accessToken: "access-1", refreshToken: "refresh-1" },
    ]);
    expect(readTokens()).toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
  });

  it("does not reuse a single-use token rotated by another tab", async () => {
    // Another tab holds the Web Lock while rotating refresh-0 -> refresh-1.
    const lockGate = deferred<void>();
    const otherTab = navigator.locks.request("subora:refresh", () => lockGate.promise);
    const executor = vi.fn(async () => ({ accessToken: "access-2", refreshToken: "refresh-2" }));

    // This tab got a 401 with refresh-0 and must wait for the lock.
    const waiting = refreshSession(executor, "refresh-0");
    saveTokens({ accessToken: "access-1", refreshToken: "refresh-1" });
    lockGate.resolve();
    await otherTab;

    // Inside the lock, storage already has refresh-1: no endpoint call.
    await expect(waiting).resolves.toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
    expect(executor).not.toHaveBeenCalled();
    expect(readTokens()).toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
  });

  it("clears the session when a refresh token is rejected, but keeps it on 429", async () => {
    const expired = vi.fn();
    const unsubscribe = onSessionExpired(expired);

    await expect(
      refreshSession(async () => {
        throw new ApiError(429, "Too many attempts, try again later");
      }, "refresh-0"),
    ).rejects.toMatchObject({ status: 429 });
    expect(readTokens()?.refreshToken).toBe("refresh-0");
    expect(expired).not.toHaveBeenCalled();

    await expect(
      refreshSession(async () => {
        throw new ApiError(401, "invalid refresh token");
      }, "refresh-0"),
    ).rejects.toMatchObject({ status: 401 });
    expect(readTokens()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
