import { env } from "../lib/env";
import type { Subscription } from "../types/domain";
import { liveAuthService } from "./auth.service";
import { mockAuthService } from "./auth.mock";
import { cardsMockService, getMockLinkedCard, isMockCard, setMockLinkedCard } from "./cards.mock";
import { liveCardsService } from "./cards.service";
import { withFallback } from "./fallback";
import { ApiError } from "./http/errors";
import { liveSubscriptionsService, type SubscriptionsService } from "./subscriptions.service";
import { mockSubscriptionsService } from "./subscriptions.mock";

/** When card endpoints are mocked, card linking to a mock card stays in memory too. */
export function withMockCardLinks(base: SubscriptionsService): SubscriptionsService {
  return {
    async list(): Promise<Subscription[]> {
      const subscriptions = await base.list();
      return subscriptions.map((sub) => {
        const linked = getMockLinkedCard(sub.id);
        return linked ? { ...sub, cardId: linked } : sub;
      });
    },
    create: (input) => base.create(input),
    async assignCard(subscriptionId, cardId) {
      if (isMockCard(cardId)) {
        setMockLinkedCard(subscriptionId, cardId);
        const subscription = (await base.list()).find((sub) => sub.id === subscriptionId);
        if (!subscription) throw new ApiError(404, "subscription not found");
        return { ...subscription, cardId };
      }
      return base.assignCard(subscriptionId, cardId);
    },
  };
}

const fallback = env.fallbackEnabled;

/**
 * Services are selected exactly once here; screens never know which one is
 * active. With fallback enabled (the default), live services switch the whole
 * app to the in-memory mocks when the backend is unreachable or returns 5xx.
 */
export const authService = withFallback(liveAuthService, mockAuthService, "auth", fallback);

export const cardsService = env.mockCards
  ? cardsMockService
  : withFallback(liveCardsService, cardsMockService, "cards", fallback);

const subscriptionsBase = withFallback(
  liveSubscriptionsService,
  mockSubscriptionsService,
  "subscriptions",
  fallback,
);

export const subscriptionsService = withMockCardLinks(subscriptionsBase);
