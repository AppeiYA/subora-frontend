import { addDays, todayCalendarDate } from "../lib/dates";
import type { Subscription } from "../types/domain";
import { ApiError } from "./http/errors";
import type { SubscriptionsService } from "./subscriptions.service";

/**
 * In-memory stand-in for the subscriptions API, used when the backend is
 * unavailable. Data resets when the page reloads.
 */

function seedSubscriptions(): Subscription[] {
  const today = todayCalendarDate();
  const createdAt = new Date().toISOString();
  return [
    {
      id: "sub_demo_streaming",
      name: "Streaming Plus",
      amountMinor: 1599,
      currency: "USD",
      billingCycle: "monthly",
      nextBillingDate: addDays(today, 3),
      isTrial: false,
      status: "active",
      cardId: null,
      createdAt,
    },
    {
      id: "sub_demo_cloud",
      name: "Cloud Storage",
      amountMinor: 9900,
      currency: "USD",
      billingCycle: "yearly",
      nextBillingDate: addDays(today, 28),
      isTrial: false,
      status: "active",
      cardId: null,
      createdAt,
    },
    {
      id: "sub_demo_fitness",
      name: "Fitness Trial",
      amountMinor: 3999,
      currency: "USD",
      billingCycle: "monthly",
      nextBillingDate: addDays(today, 5),
      isTrial: true,
      status: "active",
      cardId: null,
      createdAt,
    },
  ];
}

let subscriptions: Subscription[] | null = null;

function store(): Subscription[] {
  if (!subscriptions) subscriptions = seedSubscriptions();
  return subscriptions;
}

const delay = (ms = import.meta.env.MODE === "test" ? 0 : 150) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Clears mock subscriptions. Tests call this between cases. */
export function resetMockSubscriptions(): void {
  subscriptions = null;
}

export const mockSubscriptionsService: SubscriptionsService = {
  async list() {
    await delay();
    return store().map((subscription) => ({ ...subscription }));
  },

  async create(input) {
    await delay();
    const name = input.name.trim();
    if (name.length < 1 || name.length > 100) {
      throw new ApiError(400, "validation failed", "VALIDATION_ERROR", [
        { field: "name", message: "this field is required" },
      ]);
    }
    if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new ApiError(400, "validation failed", "VALIDATION_ERROR", [
        { field: "amount_minor", message: "must be greater than 0" },
      ]);
    }

    const subscription: Subscription = {
      id: `sub_demo_${Date.now()}_${store().length + 1}`,
      name,
      amountMinor: input.amountMinor,
      currency: "USD",
      billingCycle: input.billingCycle,
      nextBillingDate: input.nextBillingDate,
      isTrial: input.isTrial,
      status: "active",
      cardId: null,
      createdAt: new Date().toISOString(),
    };
    store().unshift(subscription);
    return { ...subscription };
  },

  async assignCard(subscriptionId, cardId) {
    await delay();
    const subscription = store().find((item) => item.id === subscriptionId);
    if (!subscription) throw new ApiError(404, "subscription not found");
    subscription.cardId = cardId;
    return { ...subscription };
  },
};
