import { env } from "../lib/env";
import type { Subscription } from "../types/domain";
import { liveAuthService } from "./auth.service";
import { cardsMockService, getMockLinkedCard, isMockCard, setMockLinkedCard } from "./cards.mock";
import { liveCardsService } from "./cards.service";
import { ApiError } from "./http/errors";
import type { CardsService } from "./cards.service";
import { liveSubscriptionsService, type SubscriptionsService } from "./subscriptions.service";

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

/** Screens never know which service is active. Auth and subscriptions always use the live API. */
export const authService = liveAuthService;

/** Uses the card mock directly when VITE_MOCK_CARDS=true and mocks are allowed. */
export const cardsService: CardsService = new Proxy(liveCardsService, {
  get(target, property) {
    const source = env.mockCards ? cardsMockService : target;
    const member: unknown = Reflect.get(source, property, source);
    return typeof member === "function" ? member.bind(source) : member;
  },
});

export const subscriptionsService = withMockCardLinks(liveSubscriptionsService);
