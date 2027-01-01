import type {
  CreateSubscriptionDto,
  ListDto,
  SubscriptionDto,
} from "../types/api";
import type {
  CreateSubscriptionInput,
  Subscription,
} from "../types/domain";
import { http, toItems } from "./http/client";

export interface SubscriptionsService {
  list(): Promise<Subscription[]>;
  create(input: CreateSubscriptionInput): Promise<Subscription>;
  assignCard(subscriptionId: string, cardId: string): Promise<Subscription>;
}

export function toSubscription(dto: SubscriptionDto): Subscription {
  return {
    id: dto.id,
    name: dto.name,
    amountMinor: dto.amount_minor,
    currency: dto.currency,
    billingCycle: dto.billing_cycle,
    nextBillingDate: dto.next_billing_date,
    isTrial: dto.is_trial,
    status: dto.status,
    cardId: dto.card_id ?? null,
    createdAt: dto.created_at,
  };
}

function toDto(input: CreateSubscriptionInput): CreateSubscriptionDto {
  return {
    name: input.name.trim(),
    amount_minor: input.amountMinor,
    currency: "USD",
    billing_cycle: input.billingCycle,
    next_billing_date: input.nextBillingDate,
    is_trial: input.isTrial,
  };
}

export const liveSubscriptionsService: SubscriptionsService = {
  async list() {
    const dto = await http.get<ListDto<SubscriptionDto> | SubscriptionDto[]>("/subscriptions");
    return toItems(dto).map(toSubscription);
  },

  async create(input) {
    return toSubscription(await http.post<SubscriptionDto>("/subscriptions", toDto(input)));
  },

  // Live in the backend code (though listed as "not built yet" in the prompt).
  async assignCard(subscriptionId, cardId) {
    return toSubscription(
      await http.put<SubscriptionDto>(`/subscriptions/${encodeURIComponent(subscriptionId)}/card`, {
        card_id: cardId,
      }),
    );
  },
};
