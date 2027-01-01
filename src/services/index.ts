import { env } from "../lib/env";
import type { Subscription } from "../types/domain";
import { liveAuthService } from "./auth.service";
import { mockAuthService } from "./auth.mock";
import { cardsMockService, getMockLinkedCard, isMockCard, setMockLinkedCard } from "./cards.mock";
import { liveCardsService } from "./cards.service";
import { withFallback } from "./fallback";
import { ApiError } from "./http/errors";
import type { CardsService } from "./cards.service";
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

const fallbackAllowed = () => env.allowMocks && env.fallbackEnabled;

/**
 * Screens never know which service is active. Mocks and mock fallback work
 * only in demo, staging and test mode (see env.allowMocks). On a live
 * production backend the live services are used and errors are shown as-is.
 */
export const authService = withFallback(
  liveAuthService,
  mockAuthService,
  "auth",
  fallbackAllowed,
);

const cardsBase = withFallback(
  liveCardsService,
  cardsMockService,
  "cards",
  fallbackAllowed,
);

/** Uses the card mock directly when VITE_MOCK_CARDS=true and mocks are allowed. */
export const cardsService: CardsService = new Proxy(cardsBase, {
  get(target, property) {
    const source = env.mockCards ? cardsMockService : target;
    const member: unknown = Reflect.get(source, property, source);
    return typeof member === "function" ? member.bind(source) : member;
  },
});

const subscriptionsBase = withFallback(
  liveSubscriptionsService,
  mockSubscriptionsService,
  "subscriptions",
  fallbackAllowed,
);

export const subscriptionsService = withMockCardLinks(subscriptionsBase);
