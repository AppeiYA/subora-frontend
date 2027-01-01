import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { isFallbackActive } from "../src/services/fallback";
import { readTokens, saveTokens } from "../src/services/http/session";
import { fail, ok, renderApp, stubFetch } from "./helpers";

function fillRegister(name: string, email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

describe("live staging flow", () => {
  it("registers, adds a subscription, orders a card and finishes with simulate payment", async () => {
    vi.stubEnv("VITE_STAGING", "true");
    let paid = false;
    let subscriptions: Record<string, unknown>[] = [];

    const fetchMock = stubFetch((url, init) => {
      if (url.endsWith("/auth/register")) {
        // Staging returns only the user, without tokens.
        return ok({ id: "usr_stage", name: "Stage User", email: "stage@example.com" }, 201);
      }
      if (url.endsWith("/auth/login")) {
        return ok({ access_token: "stage-access", refresh_token: "stage-refresh" });
      }
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_stage", name: "Stage User", email: "stage@example.com" });
      }
      if (url.endsWith("/subscriptions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created = {
          id: "sub_stage_1",
          name: body.name,
          amount_minor: body.amount_minor,
          currency: "USD",
          billing_cycle: body.billing_cycle,
          next_billing_date: body.next_billing_date,
          is_trial: body.is_trial,
          status: "active",
          created_at: new Date().toISOString(),
        };
        subscriptions = [created];
        return ok(created, 201);
      }
      if (url.endsWith("/subscriptions")) {
        // Staging lists return a bare array.
        return ok(subscriptions);
      }
      if (url.endsWith("/cards/pricing")) {
        return ok({
          online_card: {
            card_issue_minor: 1005,
            topup_fee_percent: "3.8",
            topup_fixed_fee_minor: 10,
            topup_min_minor: 500,
          },
        });
      }
      if (url.endsWith("/cards/orders") && init?.method === "POST") {
        return ok({
          id: "ord_stage_1",
          status: "waiting",
          pay_address: "STAGE_TEST_DEPOSIT_ADDRESS",
          pay_amount: "15.00",
          pay_currency: "USDC",
          pay_network: "Solana",
        });
      }
      if (url.endsWith("/dev/cards/orders/ord_stage_1/pay")) {
        paid = true;
        return ok({ id: "ord_stage_1", status: "completed", card_id: "vcard_stage_1" });
      }
      if (url.endsWith("/cards/orders/ord_stage_1")) {
        return ok({
          id: "ord_stage_1",
          status: paid ? "completed" : "waiting",
          card_id: paid ? "vcard_stage_1" : null,
        });
      }
      if (url.endsWith("/cards")) {
        // Staging lists return a bare array.
        return ok(
          paid
            ? [{ id: "vcard_stage_1", status: "frozen", last4: "1001", balance_minor: 1500 }]
            : [],
        );
      }
      if (url.endsWith("/cards/vcard_stage_1/transactions")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/register");
    fillRegister("Stage User", "stage@example.com", "Password123!");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Hi, Stage User" })).toBeTruthy();
    expect(readTokens()).toEqual({
      accessToken: "stage-access",
      refreshToken: "stage-refresh",
    });
    expect(isFallbackActive()).toBe(false);

    fireEvent.click(screen.getAllByRole("link", { name: "Subscriptions" })[0]);
    expect(await screen.findByRole("heading", { name: "Your subscriptions (0)" })).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Netflix" } });
    fireEvent.change(screen.getByLabelText("Price (USD)"), { target: { value: "15.99" } });
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }));
    expect(await screen.findByText("Netflix")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("link", { name: "Guard card" })[0]);
    fireEvent.change(await screen.findByLabelText("Amount to load onto the card (USD)"), {
      target: { value: "15.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create card order" }));

    expect(await screen.findByText(/Deposit address/)).toBeTruthy();
    expect(screen.getByText("STAGE_TEST_DEPOSIT_ADDRESS")).toBeTruthy();
    expect(
      screen.getByText("This is a test address. Do not send real funds. Use Simulate payment below."),
    ).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Simulate payment" }));

    expect(await screen.findByText("Payment received")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Guard card •••• 1001" })).toBeTruthy();
    expect(isFallbackActive()).toBe(false);
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/dev/cards/orders/ord_stage_1/pay")),
    ).toBe(true);
    expect(
      fetchMock.mock.calls.filter(([input]) => String(input).endsWith("/cards")).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("does not use mocks or fallback on a live production backend", async () => {
    vi.stubEnv("VITE_STAGING", "false");
    vi.stubEnv("VITE_API_URL", "https://api.subora.example");
    vi.stubEnv("VITE_MOCK_FALLBACK", "true");
    vi.stubEnv("VITE_MOCK_CARDS", "true");
    saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
    const fetchMock = stubFetch((url) => {
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_live", name: "Live User", email: "live@example.com" });
      }
      if (url.endsWith("/subscriptions")) return fail(500, "internal server error");
      if (url.endsWith("/cards")) return fail(500, "internal server error");
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/subscriptions");
    expect((await screen.findAllByText("internal server error")).length).toBeGreaterThan(0);
    await waitFor(() => expect(isFallbackActive()).toBe(false));
    expect(screen.queryByText(/Backend unavailable/)).toBeNull();
    expect(screen.queryByText("Streaming Plus")).toBeNull();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/subscriptions")),
    ).toBe(true);
  });
});
