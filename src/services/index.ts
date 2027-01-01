import { env } from "../lib/env";
import type { Subscription } from "../types/domain";
import { liveAuthService } from "./auth.service";
import { cardsMockService, getMockLinkedCard, isMockCard, setMockLinkedCard } from "./cards.mock";
import { liveCardsService } from "./cards.service";
import { ApiError } from "./http/errors";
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

/** Services are selected exactly once here; screens never know which one is active. */
export const authService = liveAuthService;
export const cardsService = env.mockCards ? cardsMockService : liveCardsService;
export const subscriptionsService = env.mockCards
  ? withMockCardLinks(liveSubscriptionsService)
  : liveSubscriptionsService;
