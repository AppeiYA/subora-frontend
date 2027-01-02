import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { saveTokens } from "../src/services/http/session";
import { ok, renderApp, stubFetch } from "./helpers";

// Demo mode hides payment address and checkout link on purpose.
vi.mock("../src/lib/env", () => ({
  env: {
    apiUrl: "",
    apiBasePath: "/api/v1",
    demoMode: true,
    staging: true,
    allowMocks: true,
    mockCards: false,
  },
}));

describe("order panel in demo mode", () => {
  it("shows amount and expiry after reload but hides address and checkout link", async () => {
    saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
    localStorage.setItem("subora.open_order_id:usr_live", "ord_demo_reload");
    const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    stubFetch((url) => {
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_live", name: "Live User", email: "live@example.com" });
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
      if (url.endsWith("/cards/orders/ord_demo_reload")) {
        return ok({
          id: "ord_demo_reload",
          status: "waiting",
          card_id: null,
          checkout_url: "https://pay.example/checkout/ord_demo_reload",
          pay_address: "DEMO_RELOAD_DEPOSIT_ADDRESS",
          pay_amount: "15.00",
          pay_amount_minor: 1500,
          pay_currency: "USDC",
          pay_network: "Solana",
          expires_at: expires,
        });
      }
      if (url.endsWith("/cards")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/cards");
    expect(await screen.findByRole("heading", { name: "Order ord_demo_reload" })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Amount to pay/)).toBeTruthy());
    expect(screen.getByText(/15\.00/)).toBeTruthy();
    expect(screen.getByText(/Expires:/)).toBeTruthy();
    expect(screen.queryByText("DEMO_RELOAD_DEPOSIT_ADDRESS")).toBeNull();
    expect(screen.queryByText(/Deposit address/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Open checkout/ })).toBeNull();
  });
});
