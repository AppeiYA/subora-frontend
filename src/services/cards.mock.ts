import { parsePercentToBasisPoints } from "../lib/money";
import { TERMINAL_ORDER_STATUSES } from "../types/domain";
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
import { ApiError } from "./http/errors";
import type { CardsService } from "./cards.service";

/**
 * Typed in-memory stand-in for the not-yet-built card endpoints.
 * Implements the exact same CardsService interface as liveCardsService.
 */

const PRICING: CardPricing = {
  cardIssueMinor: 1005,
  topupFeePercent: "3.8",
  topupFixedFeeMinor: 10,
  topupMinMinor: 500,
};

function seedCards(): VirtualCard[] {
  return [{ id: "vcard_demo_1480", status: "frozen", last4: "1480", balanceMinor: 1000 }];
}

function seedTransactions(): Record<string, CardTransaction[]> {
  return {
    vcard_demo_1480: [
      {
        id: "tx_demo_1",
        description: "Trial charge blocked (mock)",
        amountMinor: -999,
        status: "declined",
        declineReason: "Mock: card frozen",
        date: new Date().toISOString(),
      },
    ],
  };
}

let cards: VirtualCard[] = seedCards();

let orders: CardOrder[] = [];
const orderCredits = new Map<string, number>();
let transactionsByCard: Record<string, CardTransaction[]> = seedTransactions();

const mockLinks = new Map<string, string>();

/** Restores the seed card, orders, transactions and links. Tests call this between cases. */
export function resetMockCards(): void {
  cards = seedCards();
  orders = [];
  orderCredits.clear();
  transactionsByCard = seedTransactions();
  mockLinks.clear();
}

export function isMockCard(cardId: string): boolean {
  return cards.some((card) => card.id === cardId);
}

export function getMockLinkedCard(subscriptionId: string): string | null {
  return mockLinks.get(subscriptionId) ?? null;
}

export function setMockLinkedCard(subscriptionId: string, cardId: string): void {
  mockLinks.set(subscriptionId, cardId);
}

const delay = (ms = import.meta.env.MODE === "test" ? 0 : 120) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function requireCard(cardId: string): VirtualCard {
  const card = cards.find((item) => item.id === cardId);
  if (!card) throw new ApiError(404, "Card not found");
  return card;
}

function requireOrder(orderId: string): CardOrder {
  const order = orders.find((item) => item.id === orderId);
  if (!order) throw new ApiError(404, "Order not found");
  return order;
}

function orderStatus(order: CardOrder): CardOrderStatus {
  return { id: order.id, status: order.status, cardId: order.cardId };
}

function totalWithFees(amountMinor: number): number {
  const bp = parsePercentToBasisPoints(PRICING.topupFeePercent) ?? 0;
  const percentFee = Math.floor((amountMinor * bp) / 10_000);
  return amountMinor + percentFee + PRICING.topupFixedFeeMinor;
}

export const cardsMockService: CardsService = {
  async getPricing() {
    await delay();
    return { ...PRICING };
  },

  async createOrder(input: CreateOrderInput) {
    await delay();
    if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new ApiError(400, "validation failed", "VALIDATION_ERROR", [
        { field: "amount_minor", message: "must be greater than 0" },
      ]);
    }
    if (input.cardId) {
      const card = requireCard(input.cardId);
      if (card.status !== "active" && card.status !== "frozen") {
        throw new ApiError(409, "card is not ready for top-ups");
      }
      if (input.amountMinor < PRICING.topupMinMinor) {
        throw new ApiError(400, "amount below the minimum top-up");
      }
    } else if (input.amountMinor < PRICING.cardIssueMinor) {
      throw new ApiError(400, "amount below the online card issue price");
    }

    const payMinor = totalWithFees(input.amountMinor);
    const order: CardOrder = {
      id: `cord_demo_${orders.length + 1}`,
      status: "waiting",
      cardId: input.cardId ?? null,
      checkoutUrl: "https://demo.invalid/checkout",
      payAddress: "DEMO_ONLY_DO_NOT_SEND_FUNDS",
      payAmount: (payMinor / 100).toFixed(2),
      payAmountMinor: payMinor,
      payCurrency: "USDC",
      payNetwork: "Solana",
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
    orders = [order, ...orders];
    orderCredits.set(order.id, input.amountMinor);
    return { ...order };
  },

  async getOrder(orderId) {
    await delay();
    const order = requireOrder(orderId);
    if (TERMINAL_ORDER_STATUSES.includes(order.status)) {
      // The backend omits payment fields once the order is final.
      return {
        ...order,
        checkoutUrl: null,
        payAddress: null,
        payAmount: null,
        payAmountMinor: null,
        payCurrency: null,
        payNetwork: null,
        expiresAt: null,
      };
    }
    return { ...order };
  },

  async listCards() {
    await delay();
    return cards.map((card) => ({ ...card }));
  },

  async getCard(cardId) {
    await delay();
    return { ...requireCard(cardId) };
  },

  async freeze(cardId) {
    await delay();
    const card = requireCard(cardId);
    if (card.status === "failed" || card.status === "closed") {
      throw new ApiError(409, "card cannot be frozen");
    }
    card.status = "frozen";
    return { ...card };
  },

  async unfreeze(cardId) {
    await delay();
    const card = requireCard(cardId);
    if (card.status !== "frozen") {
      throw new ApiError(409, "card is not frozen");
    }
    card.status = "active";
    return { ...card };
  },

  async reveal(cardId): Promise<CardReveal> {
    await delay();
    const card = requireCard(cardId);
    if (card.status === "pending" || card.status === "failed" || card.status === "closed") {
      throw new ApiError(409, "card is not ready to be revealed");
    }
    return {
      number: `4242 4242 4242 ${card.last4 ?? "1480"}`,
      cvv: "123",
      expiry: "12/29",
      billingAddress: "123 Demo Street, Test City, US",
      detailsUrl: null,
    };
  },

  async getCodes(cardId): Promise<CardCode[]> {
    await delay();
    requireCard(cardId);
    return [
      { code: "123456", kind: "3ds", receivedAt: new Date().toISOString() },
      { code: "654321", kind: "wallet", receivedAt: new Date().toISOString() },
    ];
  },

  async listTransactions(cardId) {
    await delay();
    requireCard(cardId);
    return [...(transactionsByCard[cardId] ?? [])];
  },

  async simulatePayment(orderId) {
    await delay();
    const order = requireOrder(orderId);
    if (order.status === "completed") return orderStatus(order);

    order.status = "completed";
    const creditMinor = orderCredits.get(order.id) ?? 0;
    if (order.cardId) {
      const card = requireCard(order.cardId);
      card.balanceMinor = (card.balanceMinor ?? 0) + creditMinor;
    } else {
      const card: VirtualCard = {
        id: `vcard_demo_${cards.length + 1}`,
        status: "frozen",
        last4: String(1000 + cards.length).slice(-4),
        balanceMinor: creditMinor,
      };
      cards = [card, ...cards];
      order.cardId = card.id;
      transactionsByCard[card.id] = [];
    }
    return orderStatus(order);
  },

  async simulatePurchase(cardId, input: SandboxTransactionInput): Promise<SandboxTransactionResult> {
    await delay();
    const card = requireCard(cardId);
    if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new ApiError(400, "validation failed", "VALIDATION_ERROR", [
        { field: "amount_minor", message: "must be greater than 0" },
      ]);
    }

    const blockedByFreeze = card.status === "frozen" && input.outcome === "approved";
    const declined = input.outcome === "declined" || blockedByFreeze;
    const reason = input.outcome === "declined"
      ? "Mock: declined by simulator"
      : blockedByFreeze
        ? "Mock: card frozen"
        : null;

    const tx: CardTransaction = {
      id: `tx_demo_${Date.now()}`,
      description: input.merchant.trim() || "Demo merchant",
      amountMinor: -input.amountMinor,
      status: declined ? "declined" : "approved",
      declineReason: reason,
      date: new Date().toISOString(),
    };
    transactionsByCard[card.id] = [tx, ...(transactionsByCard[card.id] ?? [])];
    if (!declined) {
      card.balanceMinor = Math.max(0, (card.balanceMinor ?? 0) - input.amountMinor);
    }
    return { id: tx.id, status: tx.status, declineReason: reason };
  },
};
