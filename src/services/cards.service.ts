import type {
  CardDto,
  CardOrderDto,
  CodeDto,
  CodesDto,
  ListDto,
  OrderStatusResponseDto,
  PricingDto,
  RevealDto,
  SandboxTransactionDto,
  TransactionDto,
} from "../types/api";
import type {
  CardCode,
  CardOrder,
  CardOrderStatus,
  CardPricing,
  CardReveal,
  CardTransaction,
  CreateOrderInput,
  SandboxTransactionInput,
  SandboxTransactionResult,
  VirtualCard,
} from "../types/domain";
import { http, toItems } from "./http/client";

export interface CardsService {
  getPricing(): Promise<CardPricing>;
  createOrder(input: CreateOrderInput): Promise<CardOrder>;
  getOrder(id: string): Promise<CardOrderStatus>;
  listCards(): Promise<VirtualCard[]>;
  getCard(id: string): Promise<VirtualCard>;
  freeze(id: string): Promise<VirtualCard>;
  unfreeze(id: string): Promise<VirtualCard>;
  reveal(id: string): Promise<CardReveal>;
  getCodes(id: string): Promise<CardCode[]>;
  listTransactions(id: string): Promise<CardTransaction[]>;
  /** Test/staging only: marks an order paid with test money (POST /dev/cards/orders/{id}/pay). */
  simulatePayment(id: string): Promise<CardOrderStatus>;
  simulatePurchase(id: string, input: SandboxTransactionInput): Promise<SandboxTransactionResult>;
}

const idPath = (id: string) => encodeURIComponent(id);

function toPricing(dto: PricingDto): CardPricing {
  const online = dto.online_card;
  return {
    cardIssueMinor: online.card_issue_minor,
    topupFeePercent: online.topup_fee_percent,
    topupFixedFeeMinor: online.topup_fixed_fee_minor,
    topupMinMinor: online.topup_min_minor,
  };
}

function toOrder(dto: CardOrderDto): CardOrder {
  return {
    id: dto.id,
    status: dto.status,
    cardId: dto.card_id ?? null,
    checkoutUrl: dto.checkout_url ?? null,
    payAddress: dto.pay_address ?? null,
    payAmount: dto.pay_amount ?? null,
    payAmountMinor: dto.pay_amount_minor ?? null,
    payCurrency: dto.pay_currency ?? null,
    payNetwork: dto.pay_network ?? null,
    expiresAt: dto.expires_at ?? null,
  };
}

function toOrderStatus(dto: OrderStatusResponseDto): CardOrderStatus {
  return { id: dto.id, status: dto.status, cardId: dto.card_id ?? null };
}

function toCard(dto: CardDto): VirtualCard {
  return {
    id: dto.id,
    status: dto.status,
    last4: dto.last4 ?? null,
    balanceMinor: dto.balance_minor ?? null,
  };
}

function toReveal(dto: RevealDto): CardReveal {
  return {
    number: dto.number ?? null,
    cvv: dto.cvv ?? null,
    expiry: dto.expiry ?? null,
    billingAddress: dto.billing_address ?? null,
    detailsUrl: dto.details_url ?? null,
  };
}

function toCode(dto: CodeDto): CardCode {
  return { code: dto.code, kind: dto.kind, receivedAt: dto.received_at };
}

function toTransaction(dto: TransactionDto): CardTransaction {
  return {
    id: dto.id,
    description: dto.description,
    amountMinor: dto.amount_minor,
    status: dto.status,
    declineReason: dto.decline_reason ?? null,
    date: dto.date,
  };
}

export const liveCardsService: CardsService = {
  async getPricing() {
    return toPricing(await http.get<PricingDto>("/cards/pricing"));
  },

  async createOrder(input) {
    return toOrder(
      await http.post<CardOrderDto>("/cards/orders", {
        amount_minor: input.amountMinor,
        ...(input.cardId ? { card_id: input.cardId } : {}),
      }),
    );
  },

  async getOrder(orderId) {
    return toOrderStatus(await http.get<OrderStatusResponseDto>(`/cards/orders/${idPath(orderId)}`));
  },

  async listCards() {
    const dto = await http.get<ListDto<CardDto> | CardDto[]>("/cards");
    return toItems(dto).map(toCard);
  },

  async getCard(cardId) {
    return toCard(await http.get<CardDto>(`/cards/${idPath(cardId)}`));
  },

  async freeze(cardId) {
    return toCard(await http.post<CardDto>(`/cards/${idPath(cardId)}/freeze`));
  },

  async unfreeze(cardId) {
    return toCard(await http.post<CardDto>(`/cards/${idPath(cardId)}/unfreeze`));
  },

  async reveal(cardId) {
    return toReveal(await http.post<RevealDto>(`/cards/${idPath(cardId)}/reveal`));
  },

  async getCodes(cardId) {
    const dto = await http.get<CodesDto>(`/cards/${idPath(cardId)}/codes`);
    return (dto.codes ?? []).map(toCode);
  },

  async listTransactions(cardId) {
    const dto = await http.get<ListDto<TransactionDto> | TransactionDto[]>(
      `/cards/${idPath(cardId)}/transactions`,
    );
    return toItems(dto).map(toTransaction);
  },

  async simulatePayment(orderId) {
    return toOrderStatus(
      await http.post<OrderStatusResponseDto>(`/dev/cards/orders/${idPath(orderId)}/pay`),
    );
  },

  async simulatePurchase(cardId, input) {
    const dto = await http.post<SandboxTransactionDto>(`/dev/cards/${idPath(cardId)}/transactions`, {
      amount_minor: input.amountMinor,
      merchant: input.merchant,
      outcome: input.outcome,
    });
    return {
      id: dto.id ?? null,
      status: dto.status,
      declineReason: dto.decline_reason ?? null,
    };
  },
};
