import { useEffect, useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, LoadingState } from "../../../components/States";
import { useToast } from "../../../components/Toast";
import { Alert, Badge, Button, FieldError, Input, Label, Panel, Select } from "../../../components/ui";
import { env } from "../../../lib/env";
import { formatDecimalUSD, formatMinor, parseMoneyToMinor } from "../../../lib/money";
import { clearOpenOrderId, readOpenOrderId, saveOpenOrderId } from "../../../lib/openOrder";
import { fieldErrors, isApiError } from "../../../services/http/errors";
import { useMe } from "../../auth/hooks/useAuth";
import { TERMINAL_ORDER_STATUSES, type CardOrder, type VirtualCard } from "../../../types/domain";
import {
  useCardPricing,
  useCards,
  useCreateOrder,
  useOrderStatus,
  useSimulatePayment,
} from "../hooks/useCards";

const STATUS_TONE: Record<string, "info" | "success" | "warning" | "danger" | "neutral"> = {
  waiting: "info",
  paid: "info",
  processing: "info",
  completed: "success",
  failed: "danger",
  expired: "danger",
  underpaid: "warning",
  pending: "info",
};

export function OrderPanel() {
  const me = useMe();
  const userId = me.data?.id ?? null;
  const pricing = useCardPricing();
  const cards = useCards();
  const createOrder = useCreateOrder();
  const simulatePay = useSimulatePayment();
  const toast = useToast();
  const [sessionOrder, setSessionOrder] = useState<{ userId: string; order: CardOrder } | null>(
    null,
  );
  // Read the saved order for the signed-in user on mount. The cards page remounts
  // this panel when the user changes, so a stored ID never moves between users.
  const [openOrderId, setOpenOrderId] = useState<string | null>(() =>
    userId ? readOpenOrderId(userId) : null,
  );
  const [target, setTarget] = useState<string>("new");
  const [amount, setAmount] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  // An order created in this session belongs to the user who created it.
  const order = sessionOrder && sessionOrder.userId === userId ? sessionOrder.order : null;
  const activeOrderId = order?.id ?? openOrderId;
  const orderStatus = useOrderStatus(activeOrderId);
  const latestStatus = orderStatus.data?.status ?? order?.status ?? null;
  const notFound =
    Boolean(activeOrderId) && isApiError(orderStatus.error) && orderStatus.error.status === 404;
  const previousStatus = useRef<string | null>(null);

  useEffect(() => {
    if (latestStatus && TERMINAL_ORDER_STATUSES.includes(latestStatus)) {
      if (userId) clearOpenOrderId(userId);
    }
    if (latestStatus && latestStatus !== previousStatus.current) {
      if (latestStatus === "completed") {
        toast({
          tone: "success",
          title: "Payment complete",
          message: "Your guard card is ready and starts frozen.",
        });
      } else if (latestStatus === "failed" || latestStatus === "expired") {
        toast({
          tone: "error",
          title: "Payment not completed",
          message: "The order ended without a card. Create a new order to try again.",
        });
      }
      previousStatus.current = latestStatus;
    }
  }, [latestStatus, toast, userId]);

  // A saved order that the backend no longer knows about is dropped.
  useEffect(() => {
    if (!notFound) return;
    if (userId) clearOpenOrderId(userId);
    toast({
      tone: "info",
      title: "Order not found",
      message: "The saved order is no longer on the server. Create a new order to continue.",
    });
  }, [notFound, userId, toast]);

  if (pricing.isPending || cards.isPending) {
    return <LoadingState label="Loading card prices…" />;
  }
  if (pricing.isError || cards.isError) {
    return (
      <ErrorState
        error={pricing.error ?? cards.error}
        onRetry={() => {
          if (pricing.isError) void pricing.refetch();
          if (cards.isError) void cards.refetch();
        }}
      />
    );
  }

  const price = pricing.data!;
  const cardList: VirtualCard[] = cards.data ?? [];
  const isTopup = target !== "new";
  const minMinor = isTopup ? price.topupMinMinor : price.cardIssueMinor;
  // Test tools and test-address notes belong to demo, staging and test mode only.
  const testTools = env.demoMode || env.mockCards || env.staging;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    const amountMinor = parseMoneyToMinor(amount);
    if (amountMinor === null) {
      setLocalError("Enter an amount in USD greater than 0 (for example 15.00).");
      return;
    }
    if (amountMinor < minMinor) {
      setLocalError(`Minimum for ${isTopup ? "a top-up" : "a new card"} is ${formatMinor(minMinor)}.`);
      return;
    }

    try {
      const created = await createOrder.mutateAsync({
        amountMinor,
        ...(isTopup ? { cardId: target } : {}),
      });
      setSessionOrder({ userId: userId ?? "", order: created });
      setOpenOrderId(created.id);
      if (userId) saveOpenOrderId(userId, created.id);
      toast({
        tone: "info",
        title: "Order created",
        message: "Complete the payment to get your card.",
      });
    } catch {
      // Shown below from mutation state.
    }
  };

  const createErrors = fieldErrors(createOrder.error);
  const createMessage =
    localError ??
    (createOrder.error
      ? isApiError(createOrder.error) && createOrder.error.details.length === 0
        ? createOrder.error.message
        : isApiError(createOrder.error)
          ? Object.values(createErrors)[0] ?? createOrder.error.message
          : String(createOrder.error)
      : null);

  const currentStatus = orderStatus.data?.status ?? order?.status ?? null;
  const isOpen =
    currentStatus !== "completed" &&
    currentStatus !== "failed" &&
    currentStatus !== "expired" &&
    currentStatus !== "underpaid";
  // GET /cards/orders/{id} returns payment fields while the order is not final,
  // so a reload can show the same details as the creation response.
  const payAmount = orderStatus.data?.payAmount ?? order?.payAmount ?? null;
  const payCurrency = orderStatus.data?.payCurrency ?? order?.payCurrency ?? null;
  const payNetwork = orderStatus.data?.payNetwork ?? order?.payNetwork ?? null;
  const expiresAt = orderStatus.data?.expiresAt ?? order?.expiresAt ?? null;
  const checkoutUrl = orderStatus.data?.checkoutUrl ?? order?.checkoutUrl ?? null;
  const payAddress = orderStatus.data?.payAddress ?? order?.payAddress ?? null;

  return (
    <Panel>
      <h2 className="text-lg font-semibold text-slate-100">Order a guard card</h2>
      <p className="mt-1 text-sm text-slate-400">
        Cards are issued frozen. You pay for the card and any top-ups yourself.
      </p>

      <div className="mt-4 rounded-xl bg-white/5 p-4 text-sm ring-1 ring-white/10">
        <p className="font-semibold text-slate-200">Price before ordering</p>
        <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-900/80 p-3 shadow-sm ring-1 ring-white/10">
            <dt className="text-xs text-slate-500">New online card</dt>
            <dd className="mt-0.5 font-semibold text-slate-100">{formatMinor(price.cardIssueMinor)}</dd>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-3 shadow-sm ring-1 ring-white/10">
            <dt className="text-xs text-slate-500">Top-up fee</dt>
            <dd className="mt-0.5 font-semibold text-slate-100">
              {price.topupFeePercent}% + {formatMinor(price.topupFixedFeeMinor)}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-900/80 p-3 shadow-sm ring-1 ring-white/10">
            <dt className="text-xs text-slate-500">Minimum top-up</dt>
            <dd className="mt-0.5 font-semibold text-slate-100">{formatMinor(price.topupMinMinor)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-4">
        <Alert tone="warning" title="Before you load money">
          {env.demoMode ? (
            <p>
              This is a demo with test money only. Loading money onto a live card costs real money
              and may not be refundable.
            </p>
          ) : testTools ? (
            <p>
              You are using a staging or test server. The deposit address is a test address: no real
              transfer is needed. Use Simulate payment below to finish the order with test money.
              Loading money onto a live card costs real money and may not be refundable.
            </p>
          ) : (
            <p>
              Loading money costs real money and may not be refundable. Pay the exact amount shown
              to finish the order.
            </p>
          )}
        </Alert>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div>
          <Label htmlFor="order-target">What do you need?</Label>
          <Select id="order-target" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="new">Buy a new frozen card</option>
            {cardList.map((card) => (
              <option key={card.id} value={card.id}>
                Top up {card.last4 ? `•••• ${card.last4}` : card.id} (
                {formatMinor(card.balanceMinor ?? 0)})
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="order-amount">
            {isTopup ? "Top-up amount (USD)" : "Amount to load onto the card (USD)"}
          </Label>
          <Input
            id="order-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            placeholder={formatDecimalUSD(minMinor)}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={Boolean(createMessage)}
          />
          <p className="mt-1 text-xs text-slate-500">
            Minimum: {formatMinor(minMinor)}. Fees are added by the provider.
          </p>
          <FieldError message={createMessage ?? createErrors.amount_minor} />
        </div>

        <Button type="submit" className="w-full sm:w-auto" disabled={createOrder.isPending}>
          {createOrder.isPending
            ? "Creating order…"
            : isTopup
              ? "Create top-up order"
              : "Create card order"}
        </Button>
      </form>

      {activeOrderId && !notFound && (
        <div className="mt-6 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-all font-semibold text-slate-100">
              Order {activeOrderId}
            </h3>
            {currentStatus && (
              <Badge tone={STATUS_TONE[currentStatus] ?? "neutral"}>{currentStatus}</Badge>
            )}
          </div>

          {orderStatus.isError && (
            <div className="mt-3">
              <ErrorState error={orderStatus.error} onRetry={() => void orderStatus.refetch()} />
            </div>
          )}

          {payAmount && (
            <p className="mt-3 rounded-xl bg-white/5 p-3 text-sm text-slate-300 ring-1 ring-white/10">
              Amount to pay:{" "}
              <strong>
                {payAmount} {payCurrency ?? "USDC"}
              </strong>
              {payNetwork ? ` on ${payNetwork}` : ""}
            </p>
          )}
          {expiresAt && (
            <p className="mt-2 text-xs text-slate-500">
              Expires: {new Date(expiresAt).toLocaleString()}
            </p>
          )}

          {testTools && !isOpen && orderStatus.data?.cardId && (
            <p className="mt-2 break-all text-sm font-medium text-emerald-400">
              Card ready: {orderStatus.data.cardId}
            </p>
          )}

          {/* Hidden in demo mode so nobody can send real money. */}
          {!env.demoMode && (checkoutUrl || payAddress) && isOpen && (
            <div className="mt-4 space-y-2 rounded-xl border border-white/10 p-4 text-sm">
              {checkoutUrl && (
                <a
                  href={checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-400 hover:underline"
                >
                  Open checkout →
                </a>
              )}
              {payAddress && (
                <p className="break-all text-slate-300">
                  Deposit address:{" "}
                  <code className="rounded bg-white/5 px-1 py-0.5">{payAddress}</code>
                </p>
              )}
              {payAddress &&
                (testTools ? (
                  <p className="text-xs text-slate-500">
                    This is a test address. Do not send real funds. Use Simulate payment below.
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Send the exact amount to this address before the order expires.
                  </p>
                ))}
            </div>
          )}

          {isOpen && (
            <p className="mt-3 text-xs text-slate-500">
              Checking order status every 5 seconds; polling stops when the order completes or ends.
            </p>
          )}

          {isOpen && testTools && (
            <div className="mt-4">
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => void simulatePay.mutateAsync(activeOrderId).catch(() => undefined)}
                disabled={simulatePay.isPending}
              >
                {simulatePay.isPending ? "Simulating…" : "Simulate payment"}
              </Button>
              <p className="mt-2 text-xs text-slate-500">
                Test and staging only: marks this order paid with no real money.
              </p>
              {simulatePay.isError && (
                <div className="mt-2">
                  <ErrorState error={simulatePay.error} />
                </div>
              )}
            </div>
          )}

          {!isOpen && currentStatus === "completed" && (
            <div className="mt-4">
              <Alert tone="success" title="Payment received">
                <p>
                  {orderStatus.data?.cardId
                    ? `Card ${orderStatus.data.cardId} is ready and starts frozen.`
                    : "Your card is being prepared and starts frozen."}
                </p>
              </Alert>
            </div>
          )}
        </div>
      )}

      {!order && cardList.length === 0 && (
        <div className="mt-5">
          <EmptyState title="No cards yet">
            <p>Your first order will create a frozen guard card once payment completes.</p>
          </EmptyState>
        </div>
      )}
    </Panel>
  );
}
