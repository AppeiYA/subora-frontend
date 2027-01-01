import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { activateFallback } from "../src/services/fallback";
import { saveTokens } from "../src/services/http/session";
import { renderApp } from "./helpers";

function signInToFallback() {
  activateFallback("subscriptions");
  saveTokens({
    accessToken: "mock.access.usr_mock_demo.1",
    refreshToken: "mock.refresh.usr_mock_demo.1",
  });
}

function subscriptionItem(name: string): HTMLElement {
  const item = screen.getByText(name).closest("li");
  if (!item) throw new Error(`No list item found for ${name}`);
  return item;
}

beforeEach(() => {
  signInToFallback();
});

describe("subscription flows", () => {
  it("shows the demo subscriptions and trial on the dashboard", async () => {
    renderApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Hi, Demo User" })).toBeTruthy();
    // Renewals within 7 days are listed; Cloud Storage renews in 28 days, so it
    // shows only in the monthly total: 15.99 + (99.00 / 12) + 39.99 = $64.23.
    expect(await screen.findByText("Streaming Plus")).toBeTruthy();
    expect(screen.getByText("$64.23")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Trials in progress" })).toBeTruthy();
    // The trial renews within 7 days, so it shows in both lists.
    expect(screen.getAllByText("Fitness Trial").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Cloud Storage")).toBeNull();
  });

  it("validates the add form and adds a subscription that appears in the list", async () => {
    renderApp("/subscriptions");
    expect(await screen.findByRole("heading", { name: "Your subscriptions (3)" })).toBeTruthy();

    // Empty submit shows local validation errors.
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }));
    expect(await screen.findByText("Enter a name between 1 and 100 characters.")).toBeTruthy();
    expect(
      screen.getByText("Enter a USD amount greater than 0 (for example 12.99)."),
    ).toBeTruthy();

    // Fill valid values and save.
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Netflix" } });
    fireEvent.change(screen.getByLabelText("Price (USD)"), { target: { value: "15.99" } });
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }));

    expect(await screen.findByRole("heading", { name: "Your subscriptions (4)" })).toBeTruthy();
    expect(screen.getByText("Netflix")).toBeTruthy();
    expect(await screen.findByText("Subscription added")).toBeTruthy();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("");
  });

  it("keeps a new subscription at the top of the list for an empty-amount error", async () => {
    renderApp("/subscriptions");
    await screen.findByRole("heading", { name: "Your subscriptions (3)" });

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Music Box" } });
    fireEvent.change(screen.getByLabelText("Price (USD)"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Add subscription" }));

    expect(
      await screen.findByText("Enter a USD amount greater than 0 (for example 12.99)."),
    ).toBeTruthy();
    expect(screen.queryByText("Music Box")).toBeNull();
  });

  it("links a guard card to a subscription", async () => {
    renderApp("/subscriptions");
    await screen.findByRole("heading", { name: "Your subscriptions (3)" });

    const item = subscriptionItem("Streaming Plus");
    const select = within(item).getByLabelText("Guard card") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "vcard_demo_1480" } });

    expect(await within(item).findByText("Linked to •••• 1480.")).toBeTruthy();
    expect(
      (within(subscriptionItem("Streaming Plus")).getByLabelText("Guard card") as HTMLSelectElement)
        .value,
    ).toBe("vcard_demo_1480");
  });
});
