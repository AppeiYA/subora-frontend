/** camelCase domain types returned by services to hooks and screens. */

import type { CalendarDate } from "../lib/dates";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus = "active" | "paused" | "cancelled";

export interface Subscription {
  id: string;
  name: string;
  amountMinor: number;
  currency: "USD";
  billingCycle: BillingCycle;
  nextBillingDate: CalendarDate;
  isTrial: boolean;
  status: SubscriptionStatus;
  cardId: string | null;
  createdAt: string;
}

export interface CreateSubscriptionInput {
  name: string;
  amountMinor: number;
  billingCycle: BillingCycle;
  nextBillingDate: CalendarDate;
  isTrial: boolean;
}

export interface CardPricing {
  cardIssueMinor: number;
  topupFeePercent: string;
  topupFixedFeeMinor: number;
  topupMinMinor: number;
}

export type OrderStatus =
  | "pending"
  | "waiting"
  | "paid"
  | "processing"
  | "completed"
  | "failed"
  | "expired"
  | "underpaid";

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  "completed",
  "failed",
  "expired",
  "underpaid",
];

export interface CardOrder {
  id: string;
  status: OrderStatus;
  cardId: string | null;
  checkoutUrl: string | null;
  payAddress: string | null;
  /** Decimal USD string from the backend (no floats). */
  payAmount: string | null;
  payAmountMinor: number | null;
  payCurrency: string | null;
  payNetwork: string | null;
  expiresAt: string | null;
}

export interface CardOrderStatus {
  id: string;
  status: OrderStatus;
  cardId: string | null;
}

export type CardStatus = "pending" | "active" | "frozen" | "failed" | "closed";

export interface VirtualCard {
  id: string;
  status: CardStatus;
  last4: string | null;
  balanceMinor: number | null;
}

export interface CardReveal {
  number: string | null;
  cvv: string | null;
  expiry: string | null;
  billingAddress: string | null;
  detailsUrl: string | null;
}

export interface CardCode {
  code: string;
  kind: string;
  receivedAt: string;
}

export interface CardTransaction {
  id: string;
  description: string;
  amountMinor: number;
  status: string;
  declineReason: string | null;
  date: string;
}

export interface CreateOrderInput {
  amountMinor: number;
  cardId?: string;
}

export interface SandboxTransactionInput {
  amountMinor: number;
  merchant: string;
  outcome: "approved" | "declined";
}

export interface SandboxTransactionResult {
  id: string | null;
  status: string;
  declineReason: string | null;
}
