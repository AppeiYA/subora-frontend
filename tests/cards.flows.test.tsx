import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { saveTokens } from "../src/services/http/session";
import { fail, ok, renderApp, stubFetch } from "./helpers";

const openOrderKey = (userId: string) => `subora.open_order_id:${userId}`;
const OPEN_ORDER_KEY = openOrderKey("usr_live");

function enableMockCards() {
  vi.stubEnv("VITE_MOCK_CARDS", "true");
  vi.stubEnv("VITE_STAGING", "true");
  stubFetch((url) => {
    if (url.endsWith("/auth/me")) {
      return ok({ id: "usr_live", name: "Live User", email: "live@example.com" });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });
  saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
}

function cardPanel(label: string): HTMLElement {
  const heading = screen.getByRole("heading", { level: 3, name: `Guard card ${label}` });
  const panel = heading.closest("section");
  if (!panel) throw new Error(`No card panel found for ${label}`);
  return panel;
}

function stubLiveCards(opts: { paid: () => boolean; orderId: string; onPay?: () => void }) {
  return stubFetch((url, init) => {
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
    if (url.endsWith("/cards/orders") && init?.method === "POST") {
      return ok({
        id: opts.orderId,
        status: "waiting",
        pay_address: "TEST_DEPOSIT_ADDRESS",
        pay_amount: "15.00",
        pay_currency: "USDC",
        pay_network: "Solana",
      });
    }
    if (url.endsWith(`/dev/cards/orders/${opts.orderId}/pay`)) {
      opts.onPay?.();
      return ok({ id: opts.orderId, status: "completed", card_id: "vcard_live_1" });
    }
    if (url.endsWith(`/cards/orders/${opts.orderId}`)) {
      return ok({
        id: opts.orderId,
        status: opts.paid() ? "completed" : "waiting",
        card_id: opts.paid() ? "vcard_live_1" : null,
      });
    }
    if (url.endsWith("/cards")) return ok([]);
    throw new Error(`unexpected fetch: ${url}`);
  });
}

async function startOrder() {
  renderApp("/cards");
  fireEvent.change(await screen.findByLabelText("Amount to load onto the card (USD)"), {
    target: { value: "15.00" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create card order" }));
  expect(await screen.findByText(/Deposit address/)).toBeTruthy();
}

function signInLiveStaging() {
  vi.stubEnv("VITE_MOCK_CARDS", "false");
  vi.stubEnv("VITE_STAGING", "true");
  saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
}

describe("guard card flows", () => {
  it("orders a new card and issues it frozen after a simulated payment", async () => {
    enableMockCards();
    renderApp("/cards");

    expect(await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Amount to load onto the card (USD)"), {
      target: { value: "15.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create card order" }));

    expect(await screen.findByText(/Order cord_demo_/)).toBeTruthy();
    expect(localStorage.getItem(OPEN_ORDER_KEY)).toMatch(/^cord_demo_/);
    fireEvent.click(screen.getByRole("button", { name: "Simulate payment" }));

    expect(await screen.findByText("Payment received")).toBeTruthy();
    expect(
      await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1001" }),
    ).toBeTruthy();
    expect(within(cardPanel("•••• 1001")).getByText("$15.00")).toBeTruthy();
    await waitFor(() => expect(localStorage.getItem(OPEN_ORDER_KEY)).toBeNull());
  });

  it("warns before unfreezing and blocks a purchase while the card is frozen", async () => {
    enableMockCards();
    renderApp("/cards");
    await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" });

    // First try: back out of the warning.
    fireEvent.click(within(cardPanel("•••• 1480")).getByRole("button", { name: "Unfreeze…" }));
    expect(await screen.findByText("Unfreeze this card?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep frozen" }));
    await waitFor(() =>
      expect(within(cardPanel("•••• 1480")).queryByText("Unfreeze this card?")).toBeNull(),
    );
    expect(within(cardPanel("•••• 1480")).queryByText("Card is unfrozen")).toBeNull();

    // Second try: confirm the unfreeze.
    fireEvent.click(within(cardPanel("•••• 1480")).getByRole("button", { name: "Unfreeze…" }));
    await screen.findByText("Unfreeze this card?");
    fireEvent.click(screen.getByRole("button", { name: "Yes, unfreeze" }));
    expect(await within(cardPanel("•••• 1480")).findByText("Card is unfrozen")).toBeTruthy();

    // While unfrozen, an approved purchase goes through.
    const panel = cardPanel("•••• 1480");
    fireEvent.change(within(panel).getByLabelText("Amount (USD)"), { target: { value: "5.00" } });
    fireEvent.change(within(panel).getByLabelText("Merchant"), {
      target: { value: "Trial Co" },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Simulate purchase" }));
    await waitFor(() =>
      expect(cardPanel("•••• 1480").textContent).toContain("Result: approved"),
    );

    // Freeze again: the next approved purchase is declined by the mock.
    fireEvent.click(within(cardPanel("•••• 1480")).getByRole("button", { name: "Freeze" }));
    await waitFor(() =>
      expect(within(cardPanel("•••• 1480")).queryByText("Card is unfrozen")).toBeNull(),
    );
    fireEvent.click(
      within(cardPanel("•••• 1480")).getByRole("button", { name: "Simulate purchase" }),
    );
    await waitFor(() =>
      expect(cardPanel("•••• 1480").textContent).toContain("Result: declined"),
    );
    expect(cardPanel("•••• 1480").textContent).toContain("Mock: card frozen");
  });

  it("reveals card details on request and hides them again", async () => {
    enableMockCards();
    renderApp("/cards");
    await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" });

    fireEvent.click(
      within(cardPanel("•••• 1480")).getByRole("button", { name: "Reveal card details" }),
    );
    expect(await screen.findByText("Card details")).toBeTruthy();
    expect(screen.getByText("4242 4242 4242 1480")).toBeTruthy();
    expect(screen.getByText(/Hides in \d+s/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide now" }));
    await waitFor(() => expect(screen.queryByText("Card details")).toBeNull());
  });

  it("lets a live staging order finish with a simulated test payment", async () => {
    signInLiveStaging();
    let paid = false;
    const fetchMock = stubLiveCards({
      orderId: "ord_stage_1",
      paid: () => paid,
      onPay: () => {
        paid = true;
      },
    });

    await startOrder();
    expect(screen.getByText("This is a test address. Do not send real funds. Use Simulate payment below.")).toBeTruthy();
    expect(screen.queryByText("Payment received")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Simulate payment" }));

    expect(await screen.findByText("Payment received")).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/dev/cards/orders/ord_stage_1/pay")),
    ).toBe(true);
  });

  it("shows the simulate purchase form in staging and posts a declined purchase", async () => {
    signInLiveStaging();
    const fetchMock = stubFetch((url, init) => {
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
      if (url.endsWith("/cards")) {
        return ok([{ id: "vcard_stage_2", status: "frozen", last4: "3003", balance_minor: 1500 }]);
      }
      if (url.endsWith("/dev/cards/vcard_stage_2/transactions") && init?.method === "POST") {
        return ok({ id: "tx_declined_1", status: "declined", decline_reason: "sandbox_declined" });
      }
      if (url.endsWith("/cards/vcard_stage_2/transactions")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/cards");
    const heading = await screen.findByRole("heading", { level: 3, name: "Guard card •••• 3003" });
    const panel = heading.closest("section");
    if (!panel) throw new Error("No card panel found");
    expect(screen.getByText("Simulate purchase (test cards only)")).toBeTruthy();

    fireEvent.change(within(panel).getByLabelText("Outcome"), { target: { value: "declined" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Simulate purchase" }));

    await waitFor(() => expect(panel.textContent).toContain("Result: declined"));
    const call = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith("/dev/cards/vcard_stage_2/transactions"),
    );
    expect(call).toBeTruthy();
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
      outcome: "declined",
      amount_minor: 500,
      merchant: "Demo merchant",
    });
  });

  it("hides the simulate purchase form on a live production backend", async () => {
    vi.stubEnv("VITE_MOCK_CARDS", "false");
    vi.stubEnv("VITE_STAGING", "false");
    vi.stubEnv("VITE_API_URL", "https://api.subora.example");
    saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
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
      if (url.endsWith("/cards")) {
        return ok([{ id: "vcard_prod_1", status: "frozen", last4: "4004", balance_minor: 2500 }]);
      }
      if (url.endsWith("/cards/vcard_prod_1/transactions")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/cards");
    await screen.findByRole("heading", { level: 3, name: "Guard card •••• 4004" });
    expect(screen.queryByText(/Simulate purchase/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Simulate purchase" })).toBeNull();
  });

  it("hides test tools and test-address notes on a live production backend", async () => {
    vi.stubEnv("VITE_MOCK_CARDS", "false");
    vi.stubEnv("VITE_STAGING", "false");
    vi.stubEnv("VITE_API_URL", "https://api.subora.example");
    saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
    const fetchMock = stubLiveCards({ orderId: "ord_live_1", paid: () => false });

    await startOrder();
    expect(screen.getByText("TEST_DEPOSIT_ADDRESS")).toBeTruthy();
    expect(screen.getByText(/costs real money and may not be refundable/)).toBeTruthy();
    expect(screen.queryByText(/staging/i)).toBeNull();
    expect(screen.queryByText(/test address/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Simulate payment" })).toBeNull();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes("/dev/"))).toBe(false);
  });

  it("resumes polling for a saved open order after reload and clears it on finish", async () => {
    signInLiveStaging();
    let completed = false;
    const fetchMock = stubFetch((url, init) => {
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
      if (url.endsWith("/cards/orders") && init?.method === "POST") {
        return ok({
          id: "ord_resume",
          status: "waiting",
          pay_address: "TEST_DEPOSIT_ADDRESS",
          pay_amount: "15.00",
          pay_currency: "USDC",
          pay_network: "Solana",
        });
      }
      if (url.endsWith("/cards/orders/ord_resume")) {
        return ok({
          id: "ord_resume",
          status: completed ? "completed" : "waiting",
          card_id: completed ? "vcard_resume" : null,
        });
      }
      if (url.endsWith("/cards")) {
        return ok(
          completed
            ? [{ id: "vcard_resume", status: "frozen", last4: "2002", balance_minor: 1500 }]
            : [],
        );
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const first = renderApp("/cards");
    fireEvent.change(await screen.findByLabelText("Amount to load onto the card (USD)"), {
      target: { value: "15.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create card order" }));
    expect(await screen.findByRole("heading", { name: "Order ord_resume" })).toBeTruthy();
    expect(localStorage.getItem(OPEN_ORDER_KEY)).toBe("ord_resume");
    first.unmount();

    // Reload the cards screen with the saved order still in storage.
    completed = true;
    renderApp("/cards");
    expect(await screen.findByRole("heading", { name: "Order ord_resume" })).toBeTruthy();
    expect(await screen.findByText("Payment received")).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/cards/orders/ord_resume")),
    ).toBe(true);
    await waitFor(() => expect(localStorage.getItem(OPEN_ORDER_KEY)).toBeNull());
  });

  it("shows amount, expiry and checkout details after reload while the order is open", async () => {
    signInLiveStaging();
    localStorage.setItem(OPEN_ORDER_KEY, "ord_reload");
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
      if (url.endsWith("/cards/orders/ord_reload")) {
        return ok({
          id: "ord_reload",
          status: "waiting",
          card_id: null,
          checkout_url: "https://pay.example/checkout/ord_reload",
          pay_address: "RELOAD_DEPOSIT_ADDRESS",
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
    expect(await screen.findByRole("heading", { name: "Order ord_reload" })).toBeTruthy();
    expect(await screen.findByText(/Amount to pay/)).toBeTruthy();
    expect(screen.getByText(/15\.00/)).toBeTruthy();
    expect(screen.getByText(/USDC/)).toBeTruthy();
    expect(screen.getByText(/Solana/)).toBeTruthy();
    expect(screen.getByText(/Expires:/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open checkout/ }).getAttribute("href")).toBe(
      "https://pay.example/checkout/ord_reload",
    );
    expect(screen.getByText("RELOAD_DEPOSIT_ADDRESS")).toBeTruthy();
  });

  it("keeps the saved open order separate for each user", async () => {
    signInLiveStaging();
    localStorage.setItem(openOrderKey("usr_a"), "ord_user_a");
    const fetchMock = stubFetch((url, init) => {
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_b", name: "User B", email: "b@example.com" });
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
          id: "ord_user_b",
          status: "waiting",
          pay_address: "USER_B_DEPOSIT_ADDRESS",
          pay_amount: "15.00",
          pay_currency: "USDC",
        });
      }
      if (url.endsWith("/cards/orders/ord_user_b")) {
        return ok({
          id: "ord_user_b",
          status: "waiting",
          card_id: null,
          pay_address: "USER_B_DEPOSIT_ADDRESS",
          pay_amount: "15.00",
          pay_currency: "USDC",
        });
      }
      if (url.endsWith("/cards")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/cards");
    expect(await screen.findByLabelText("Amount to load onto the card (USD)")).toBeTruthy();
    // User A's saved order is not loaded or polled for user B.
    expect(screen.queryByRole("heading", { name: "Order ord_user_a" })).toBeNull();
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([input]) => String(input).includes("ord_user_a")),
      ).toBe(false),
    );

    fireEvent.change(screen.getByLabelText("Amount to load onto the card (USD)"), {
      target: { value: "15.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create card order" }));
    expect(await screen.findByRole("heading", { name: "Order ord_user_b" })).toBeTruthy();
    expect(localStorage.getItem(openOrderKey("usr_b"))).toBe("ord_user_b");
    expect(localStorage.getItem(openOrderKey("usr_a"))).toBe("ord_user_a");
  });

  it("clears a saved open order when the backend returns 404", async () => {
    signInLiveStaging();
    localStorage.setItem(OPEN_ORDER_KEY, "ord_gone");
    const fetchMock = stubFetch((url) => {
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
      if (url.endsWith("/cards/orders/ord_gone")) return fail(404, "order not found");
      if (url.endsWith("/cards")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/cards");
    expect(await screen.findByLabelText("Amount to load onto the card (USD)")).toBeTruthy();
    await waitFor(() => expect(localStorage.getItem(OPEN_ORDER_KEY)).toBeNull());
    expect(screen.queryByRole("heading", { name: "Order ord_gone" })).toBeNull();
    expect(
      fetchMock.mock.calls.filter(([input]) => String(input).endsWith("/cards/orders/ord_gone")),
    ).toHaveLength(1);
  });

  it("shows verification codes on request", async () => {
    enableMockCards();
    renderApp("/cards");
    await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" });

    fireEvent.click(
      within(cardPanel("•••• 1480")).getByRole("button", { name: "Get verification codes" }),
    );
    expect(await screen.findByText("Verification codes")).toBeTruthy();
    expect(screen.getByText("123456")).toBeTruthy();
  });
});
