import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { saveTokens } from "../src/services/http/session";
import { ok, renderApp, stubFetch } from "./helpers";

const OPEN_ORDER_KEY = "subora.open_order_id";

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
