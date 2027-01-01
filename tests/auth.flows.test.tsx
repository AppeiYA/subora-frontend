import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { activateFallback, isFallbackActive } from "../src/services/fallback";
import { readTokens, saveTokens } from "../src/services/http/session";
import { fail, ok, renderApp, stubFetch } from "./helpers";

function fillRegister(name: string, email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

function fillLogin(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

describe("auth flows", () => {
  it("shows the landing page to a visitor without a session", async () => {
    renderApp("/");
    expect(
      await screen.findByRole("heading", {
        name: "Guard your free trials with a card you control.",
      }),
    ).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Create a free account" }).length).toBeGreaterThan(0);
  });

  it("sends a visitor without a session from a private page to the login page", async () => {
    renderApp("/dashboard");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Create an account" })).toBeTruthy();
  });

  it("shows field errors and sends no request when login fields are invalid", async () => {
    const fetchMock = stubFetch(() => {
      throw new Error("fetch should not be called");
    });
    renderApp("/login");
    fireEvent.click(await screen.findByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the password rules when a visitor registers with a weak password", async () => {
    renderApp("/register");
    fillRegister("A", "not-an-email", "weak");
    fireEvent.click(await screen.findByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Name must be 2 to 100 characters.")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(screen.getByText("Password does not meet all the rules below.")).toBeTruthy();
  });

  it("signs up against a healthy backend and lands on the dashboard", async () => {
    const fetchMock = stubFetch((url) => {
      if (url.endsWith("/auth/register")) {
        return ok({ access_token: "live-access", refresh_token: "live-refresh" }, 201);
      }
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_1", name: "Ada Lovelace", email: "ada@example.com" });
      }
      if (url.endsWith("/subscriptions")) return ok({ items: [] });
      if (url.endsWith("/cards")) return ok({ items: [] });
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/register");
    fillRegister("Ada Lovelace", "ada@example.com", "Password123!");
    fireEvent.click(await screen.findByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Hi, Ada Lovelace" })).toBeTruthy();
    expect(readTokens()).toEqual({ accessToken: "live-access", refreshToken: "live-refresh" });
    expect(screen.queryByText(/Backend unavailable/)).toBeNull();
    expect(isFallbackActive()).toBe(false);

    const registerCall = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith("/auth/register"),
    );
    expect(registerCall).toBeTruthy();
    expect(JSON.parse(String(registerCall?.[1]?.body))).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "Password123!",
    });
  });

  it("signs up against a staging backend that returns no tokens and lists bare arrays", async () => {
    const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const fetchMock = stubFetch((url) => {
      if (url.endsWith("/auth/register")) {
        return ok({ id: "usr_2", name: "Alan Turing", email: "alan@example.com" }, 201);
      }
      if (url.endsWith("/auth/login")) {
        return ok({ access_token: "staging-access", refresh_token: "staging-refresh" });
      }
      if (url.endsWith("/auth/me")) {
        return ok({ id: "usr_2", name: "Alan Turing", email: "alan@example.com" });
      }
      if (url.endsWith("/subscriptions")) {
        return ok([
          {
            id: "sub_1",
            name: "Netflix",
            amount_minor: 1599,
            currency: "USD",
            billing_cycle: "monthly",
            next_billing_date: soon,
            is_trial: false,
            status: "active",
            created_at: new Date().toISOString(),
          },
        ]);
      }
      if (url.endsWith("/cards")) return ok([]);
      throw new Error(`unexpected fetch: ${url}`);
    });

    renderApp("/register");
    fillRegister("Alan Turing", "alan@example.com", "Password123!");
    fireEvent.click(await screen.findByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Hi, Alan Turing" })).toBeTruthy();
    expect(await screen.findByText("Netflix")).toBeTruthy();
    expect(readTokens()).toEqual({
      accessToken: "staging-access",
      refreshToken: "staging-refresh",
    });
    expect(isFallbackActive()).toBe(false);
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/auth/login")),
    ).toBe(true);
  });

  it("falls back to demo mode when the backend returns 500 on register", async () => {
    const fetchMock = stubFetch((url) => {
      if (url.endsWith("/auth/register")) return fail(500, "internal server error");
      throw new Error(`unexpected live fetch after fallback: ${url}`);
    });

    renderApp("/register");
    fillRegister("Grace Hopper", "grace@example.com", "Password123!");
    fireEvent.click(await screen.findByRole("button", { name: "Create account" }));

    // The mock register signs the new account in and opens the dashboard.
    expect(await screen.findByRole("heading", { name: "Hi, Grace Hopper" })).toBeTruthy();
    expect(await screen.findByText(/Backend unavailable/)).toBeTruthy();
    expect(isFallbackActive()).toBe(true);
    expect(readTokens()?.accessToken).toMatch(/^mock\.access\./);
    // Mock subscriptions load without touching the backend again.
    expect(await screen.findByText("Streaming Plus")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the rate-limit message and does not start fallback mode on 429", async () => {
    stubFetch(() => fail(429, "too many requests"));
    renderApp("/login");
    fillLogin("ada@example.com", "Password123!");
    fireEvent.click(await screen.findByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Too many attempts, try again later")).toBeTruthy();
    expect(screen.queryByText(/Backend unavailable/)).toBeNull();
    expect(isFallbackActive()).toBe(false);
  });

  it("lets a signed-in user log out from the dashboard", async () => {
    activateFallback("auth");
    saveTokens({
      accessToken: "mock.access.usr_mock_demo.1",
      refreshToken: "mock.refresh.usr_mock_demo.1",
    });
    renderApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Hi, Demo User" })).toBeTruthy();
    expect(screen.getByText(/Backend unavailable/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    await waitFor(() => expect(readTokens()).toBeNull());
  });
});
