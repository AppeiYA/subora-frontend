import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { activateFallback } from "../src/services/fallback";
import { saveTokens } from "../src/services/http/session";
import { renderApp } from "./helpers";

function signInToFallback() {
  activateFallback("cards");
  saveTokens({
    accessToken: "mock.access.usr_mock_demo.1",
    refreshToken: "mock.refresh.usr_mock_demo.1",
  });
}

function cardPanel(label: string): HTMLElement {
  const heading = screen.getByRole("heading", { level: 3, name: `Guard card ${label}` });
  const panel = heading.closest("section");
  if (!panel) throw new Error(`No card panel found for ${label}`);
  return panel;
}

beforeEach(() => {
  signInToFallback();
});

describe("guard card flows", () => {
  it("orders a new card and issues it frozen after a simulated payment", async () => {
    renderApp("/cards");

    expect(await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Amount to load onto the card (USD)"), {
      target: { value: "15.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create card order" }));

    expect(await screen.findByText(/Order cord_demo_/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simulate payment" }));

    expect(await screen.findByText("Payment received")).toBeTruthy();
    expect(
      await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1001" }),
    ).toBeTruthy();
    expect(within(cardPanel("•••• 1001")).getByText("$15.00")).toBeTruthy();
  });

  it("warns before unfreezing and blocks a purchase while the card is frozen", async () => {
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

  it("shows verification codes on request", async () => {
    renderApp("/cards");
    await screen.findByRole("heading", { level: 3, name: "Guard card •••• 1480" });

    fireEvent.click(
      within(cardPanel("•••• 1480")).getByRole("button", { name: "Get verification codes" }),
    );
    expect(await screen.findByText("Verification codes")).toBeTruthy();
    expect(screen.getByText("123456")).toBeTruthy();
  });
});
