import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "./client";
import { ApiError, RATE_LIMIT_MESSAGE } from "./errors";
import { readTokens, saveTokens } from "./session";

function envelope(body: unknown, status = 200, extra: Record<string, unknown> = {}): Response {
  return new Response(
    JSON.stringify({ success: status < 400, message: status < 400 ? "ok" : "error", data: body, ...extra }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

const mockFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  localStorage.clear();
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
  saveTokens({ accessToken: "access-0", refreshToken: "refresh-0" });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("http client", () => {
  it("adds the base URL and bearer token, then unwraps the envelope", async () => {
    mockFetch.mockResolvedValueOnce(envelope([{ id: "sub-1" }]));
    const result = await http.get<Array<{ id: string }>>("/subscriptions");

    expect(result).toEqual([{ id: "sub-1" }]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("/api/v1/subscriptions");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer access-0");
  });

  it("refreshes once and retries a failed request once on 401", async () => {
    mockFetch
      .mockResolvedValueOnce(envelope(null, 401))
      .mockResolvedValueOnce(
        envelope({ access_token: "access-1", refresh_token: "refresh-1" }),
      )
      .mockResolvedValueOnce(envelope({ id: "sub-1" }));

    const result = await http.get<{ id: string }>("/subscriptions");
    expect(result).toEqual({ id: "sub-1" });
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockFetch.mock.calls[1][0]).toBe("/api/v1/auth/refresh");
    expect(JSON.parse(String(mockFetch.mock.calls[1][1]?.body))).toEqual({
      refresh_token: "refresh-0",
    });
    expect((mockFetch.mock.calls[2][1]?.headers as Record<string, string>).Authorization).toBe(
      "Bearer access-1",
    );
    expect(readTokens()).toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
  });

  it("never auto-retries rate-limited auth calls", async () => {
    mockFetch.mockResolvedValue(envelope(null, 401));
    await expect(http.post("/auth/login", { email: "a@b.com", password: "x" })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("uses the exact rate-limit message on 429 and exposes field details", async () => {
    mockFetch.mockResolvedValueOnce(
      envelope(null, 429, { details: [{ field: "email", message: "too fast" }] }),
    );
    await expect(http.post("/auth/login", {})).rejects.toMatchObject({
      status: 429,
      message: RATE_LIMIT_MESSAGE,
      details: [{ field: "email", message: "too fast" }],
    });

    mockFetch.mockResolvedValueOnce(
      envelope(null, 400, {
        error: "VALIDATION_ERROR",
        details: [{ field: "password", message: "too weak" }],
      }),
    );
    await expect(http.post("/auth/register", {})).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "password", message: "too weak" }],
    });
  });
});
