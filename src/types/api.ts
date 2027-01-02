/** Wire DTOs only. Every field is snake_case exactly as the backend returns it. */

export interface Envelope<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  details?: FieldErrorDto[];
}

export interface FieldErrorDto {
  field: string;
  message: string;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
}

export interface TokenPairDto {
  access_token: string;
  refresh_token: string;
}

/** List endpoints wrap the array in `data.items`. */
export interface ListDto<T> {
  items: T[];
}

export type BillingCycleDto = "monthly" | "yearly";
export type SubscriptionStatusDto = "active" | "paused" | "cancelled";

export interface SubscriptionDto {
  id: string;
  name: string;
  amount_minor: number;
  currency: "USD";
  billing_cycle: BillingCycleDto;
  next_billing_date: string;
  is_trial: boolean;
  status: SubscriptionStatusDto;
  card_id?: string | null;
  created_at: string;
}

export interface CreateSubscriptionDto {
  name: string;
  amount_minor: number;
  currency: "USD";
  billing_cycle: BillingCycleDto;
  next_billing_date: string;
  is_trial: boolean;
}

export interface OnlinePricingDto {
  card_issue_minor: number;
  topup_fee_percent: string;
  topup_fixed_fee_minor: number;
  topup_min_minor: number;
}

/** GET /cards/pricing wraps the online card prices in `online_card`. */
export interface PricingDto {
  online_card: OnlinePricingDto;
}

export type OrderStatusDto =
  | "pending"
  | "waiting"
  | "paid"
  | "processing"
  | "completed"
  | "failed"
  | "expired"
  | "underpaid";

export interface CardOrderDto {
  id: string;
  status: OrderStatusDto;
  card_id?: string | null;
  checkout_url?: string;
  pay_address?: string;
  pay_amount?: string;
  pay_amount_minor?: number;
  pay_currency?: string;
  pay_network?: string;
  expires_at?: string;
}

/**
 * GET /cards/orders/{id} returns the order with its payment fields while the
 * order is not final. Final orders omit the payment fields.
 */
export type OrderStatusResponseDto = CardOrderDto;

export type CardStatusDto = "pending" | "active" | "frozen" | "failed" | "closed";

export interface CardDto {
  id: string;
  status: CardStatusDto;
  last4?: string | null;
  balance_minor?: number | null;
}

export interface RevealDto {
  number?: string;
  cvv?: string;
  expiry?: string;
  billing_address?: string;
  details_url?: string;
}

export interface CodeDto {
  code: string;
  kind: string;
  received_at: string;
}

export interface CodesDto {
  codes: CodeDto[];
  wallet_code_status?: string;
}

export interface TransactionDto {
  id: string;
  description: string;
  amount_minor: number;
  status: string;
  decline_reason?: string | null;
  date: string;
}

export interface SandboxTransactionDto {
  id?: string;
  status: string;
  decline_reason?: string | null;
}
