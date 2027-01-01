import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { saveTokens } from "../src/services/http/session";
import { ok, renderApp, stubFetch } from "./helpers";

function dateIn(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function subscriptionItem(name: string): HTMLElement {
  const item = screen.getByText(name).closest("li");
  if (!item) throw new Error(`No list item found for ${name}`);
  return item;
}

function stubBackend() {
  const createdAt = new Date().toISOString();
  let subscriptions: Record<string, unknown>[] = [
    {
      id: "sub_demo_streaming",
      name: "Streaming Plus",
      amount_minor: 1599,
      currency: "USD",
      billing_cycle: "monthly",
      next_billing_date: dateIn(3),
      is_trial: false,
      status: "active",
      card_id: null,
      created_at: createdAt,
    },
    {
      id: "sub_demo_cloud",
      name: "Cloud Storage",
      amount_minor: 9900,
      currency: "USD",
      billing_cycle: "yearly",
      next_billing_date: dateIn(28),
      is_trial: false,
      status: "active",
      card_id: null,
      created_at: createdAt,
    },
    {
      id: "sub_demo_fitness",
      name: "Fitness Trial",
      amount_minor: 3999,
      currency: "USD",
      billing_cycle: "monthly",
      next_billing_date: dateIn(5),
      is_trial: true,
      status: "active",
      card_id: null,
      created_at: createdAt,
    },
  ];

  return stubFetch((url, init) => {
    if (url.endsWith("/auth/me")) {
      return ok({ id: "usr_live", name: "Live User", email: "live@example.com" });
    }
    if (url.endsWith("/subscriptions") && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      const created = {
        id: `sub_new_${subscriptions.length + 1}`,
        name: body.name,
        amount_minor: body.amount_minor,
        currency: "USD",
        billing_cycle: body.billing_cycle,
        next_billing_date: body.next_billing_date,
        is_trial: body.is_trial,
        status: "active",
        card_id: null,
        created_at: new Date().toISOString(),
      };
      subscriptions = [created, ...subscriptions];
      return ok(created, 201);
    }
    if (url.endsWith("/subscriptions") && init?.method === "GET") {
      return ok(subscriptions);
    }
    if (url.endsWith("/subscriptions") && init === undefined) {
      return ok(subscriptions);
    }
    if (url.includes("/subscriptions/") && url.endsWith("/card") && init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as { card_id: string };
      const id = decodeURIComponent(url.split("/subscriptions/")[1].split("/card")[0]);
      const target = subscriptions.find((sub) => sub.id === id);
      if (!target) throw new Error(`unknown subscription: ${id}`);
      target.card_id = body.card_id;
      return ok(target);
    }
    if (url.endsWith("/cards")) {
      return ok([
        { id: "vcard_demo_1480", status: "frozen", last4: "1480", balance_minor: 1500 },
      ]);
    }
    throw new Error(`unexpected fetch: ${url}`);
  });
}

beforeEach(() => {
  saveTokens({ accessToken: "live-access", refreshToken: "live-refresh" });
});

describe("subscription flows", () => {
  it("shows the subscriptions and trial on the dashboard", async () => {
    stubBackend();
    renderApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Hi, Live User" })).toBeTruthy();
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
    stubBackend();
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

  it("keeps a new subscription out of the list for an empty-amount error", async () => {
    stubBackend();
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
    stubBackend();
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
