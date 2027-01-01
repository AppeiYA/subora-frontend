import { useState, type FormEvent } from "react";
import { useFallbackActive } from "../../../app/useFallback";
import { ErrorState, LoadingState } from "../../../components/States";
import { useToast } from "../../../components/Toast";
import { Alert, Badge, Button, FieldError, Input, Label, Panel, Select } from "../../../components/ui";
import { formatTimestamp } from "../../../lib/dates";
import { env } from "../../../lib/env";
import { formatMinor, parseMoneyToMinor } from "../../../lib/money";
import { isApiError } from "../../../services/http/errors";
import type { VirtualCard } from "../../../types/domain";
import { useCardCodes, useCardReveal } from "../hooks/useCardSecrets";
import {
  useCardTransactions,
  useFreezeCard,
  useSimulatePurchase,
  useUnfreezeCard,
} from "../hooks/useCards";

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  frozen: "success",
  active: "warning",
  pending: "info",
  failed: "danger",
  closed: "danger",
};

const STATUS_DOT: Record<string, string> = {
  frozen: "bg-emerald-400/100",
  active: "bg-amber-400/100",
  pending: "bg-emerald-400/100",
  failed: "bg-rose-500/100",
  closed: "bg-rose-500/100",
};

export function CardItem({ card }: { card: VirtualCard }) {
  const freeze = useFreezeCard();
  const unfreeze = useUnfreezeCard();
  const reveal = useCardReveal(card.id);
  const codes = useCardCodes(card.id);
  const transactions = useCardTransactions(card.id);
  const simulatePurchase = useSimulatePurchase();
  const fallbackActive = useFallbackActive();
  const toast = useToast();

  const [showUnfreezeWarning, setShowUnfreezeWarning] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState("5.00");
  const [purchaseMerchant, setPurchaseMerchant] = useState("Demo merchant");
  const [purchaseOutcome, setPurchaseOutcome] = useState<"approved" | "declined">("approved");
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const statusMutation = freeze.isPending ? freeze : unfreeze.isPending ? unfreeze : null;
  const statusError = freeze.isError ? freeze.error : unfreeze.isError ? unfreeze.error : null;
  const showSimulate = env.demoMode || fallbackActive;
  const terminal = card.status === "pending" || card.status === "failed" || card.status === "closed";
  const cardLabel = card.last4 ? `•••• ${card.last4}` : card.id;

  const submitPurchase = async (event: FormEvent) => {
    event.preventDefault();
    setPurchaseError(null);
    const amountMinor = parseMoneyToMinor(purchaseAmount);
    if (amountMinor === null) {
      setPurchaseError("Enter an amount greater than 0.");
      return;
    }
    try {
      const result = await simulatePurchase.mutateAsync({
        cardId: card.id,
        input: {
          amountMinor,
          merchant: purchaseMerchant,
          outcome: purchaseOutcome,
        },
      });
      if (result.status === "approved") {
        toast({
          tone: "success",
          title: "Purchase approved",
          message: `${purchaseMerchant} was charged ${formatMinor(amountMinor)}.`,
        });
      } else {
        toast({
          tone: "error",
          title: "Purchase declined",
          message: result.declineReason ?? "The card declined this charge.",
        });
      }
    } catch (error) {
      setPurchaseError(isApiError(error) ? error.message : "Could not simulate purchase.");
    }
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-cyan-500 text-emerald-950 shadow-sm shadow-emerald-500/25"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 8.25A2.25 2.25 0 0 1 6 6h12a2.25 2.25 0 0 1 2.25 2.25v7.5A2.25 2.25 0 0 1 18 18H6a2.25 2.25 0 0 1-2.25-2.25v-7.5Zm0 2.25h16.5M7.5 14.25h3" />
            </svg>
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 truncate font-semibold text-slate-100">
                Guard card {cardLabel}
              </h3>
              <Badge tone={STATUS_TONE[card.status] ?? "neutral"}>
                <span
                  aria-hidden="true"
                  className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${STATUS_DOT[card.status] ?? "bg-slate-400"}`}
                />
                {card.status}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Balance:{" "}
              <strong className="text-slate-100">{formatMinor(card.balanceMinor ?? 0)}</strong>
            </p>
          </div>
        </div>
      </div>

      {card.status === "active" && (
        <div className="mt-3">
          <Alert tone="warning" title="Card is unfrozen">
            <p>
              Charges may go through while this card is active. Freeze it again when you are done.
            </p>
          </Alert>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {card.status === "frozen" ? (
          <>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              disabled={Boolean(statusMutation)}
              onClick={() => setShowUnfreezeWarning((v) => !v)}
            >
              Unfreeze…
            </Button>
            {showUnfreezeWarning && (
              <div className="w-full">
                <Alert tone="warning" title="Unfreeze this card?">
                  <p>
                    Unfreezing allows a charge to go through. Only do this for a charge you intend to
                    pay; a frozen card is not yet proven to block every charge.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="danger"
                      disabled={Boolean(statusMutation)}
                      onClick={async () => {
                        try {
                          await unfreeze.mutateAsync(card.id);
                          toast({
                            tone: "success",
                            title: "Card unfrozen",
                            message: "Freeze it again when you are done.",
                          });
                        } catch {
                          // Shown above from the mutation state.
                        }
                        setShowUnfreezeWarning(false);
                      }}
                    >
                      Yes, unfreeze
                    </Button>
                    <Button variant="secondary" onClick={() => setShowUnfreezeWarning(false)}>
                      Keep frozen
                    </Button>
                  </div>
                </Alert>
              </div>
            )}
          </>
        ) : (
          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            disabled={Boolean(statusMutation) || card.status === "failed" || card.status === "closed"}
            onClick={() => {
              void freeze
                .mutateAsync(card.id)
                .then(() => {
                  toast({
                    tone: "success",
                    title: "Card frozen",
                    message: "New charges will be declined.",
                  });
                })
                .catch(() => undefined);
            }}
          >
            {freeze.isPending ? "Freezing…" : "Freeze"}
          </Button>
        )}

        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          disabled={reveal.isLoading || terminal}
          onClick={() => void reveal.load()}
        >
          {reveal.isLoading ? "Loading…" : "Reveal card details"}
        </Button>
        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          disabled={codes.isLoading || terminal}
          onClick={() => void codes.load()}
        >
          {codes.isLoading ? "Loading…" : "Get verification codes"}
        </Button>
      </div>

      {statusError && (
        <div className="mt-3">
          <ErrorState error={statusError} />
        </div>
      )}

      {reveal.error ? (
        <div className="mt-3">
          <ErrorState error={reveal.error} />
        </div>
      ) : null}
      {reveal.value && (
        <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-emerald-100">Card details</p>
            <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-xs font-medium text-emerald-400">
              Hides in {reveal.secondsLeft}s
            </span>
          </div>
          {reveal.value.detailsUrl ? (
            <a
              href={reveal.value.detailsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block font-semibold underline"
            >
              Open provider details page →
            </a>
          ) : (
            <dl className="mt-2 space-y-1 break-words text-emerald-50">
              {reveal.value.number && (
                <div>
                  <dt className="inline text-emerald-400">Number: </dt>
                  <dd className="inline font-mono font-semibold">{reveal.value.number}</dd>
                </div>
              )}
              {reveal.value.cvv && (
                <div>
                  <dt className="inline text-emerald-400">CVV: </dt>
                  <dd className="inline font-mono font-semibold">{reveal.value.cvv}</dd>
                </div>
              )}
              {reveal.value.expiry && (
                <div>
                  <dt className="inline text-emerald-400">Expiry: </dt>
                  <dd className="inline font-mono font-semibold">{reveal.value.expiry}</dd>
                </div>
              )}
              {reveal.value.billingAddress && (
                <div>
                  <dt className="inline text-emerald-400">Billing address: </dt>
                  <dd className="inline">{reveal.value.billingAddress}</dd>
                </div>
              )}
            </dl>
          )}
          <Button variant="ghost" className="mt-2 px-0" onClick={reveal.clear}>
            Hide now
          </Button>
        </div>
      )}

      {codes.error ? (
        <div className="mt-3">
          <ErrorState error={codes.error} />
        </div>
      ) : null}
      {codes.value && (
        <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-emerald-100">Verification codes</p>
            <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-xs font-medium text-emerald-400">
              Hides in {codes.secondsLeft}s
            </span>
          </div>
          {codes.value.length === 0 ? (
            <p className="mt-2 text-emerald-200">No codes received yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 break-all font-mono text-emerald-50">
              {codes.value.map((code, index) => (
                <li key={`${code.kind}-${index}`}>
                  <span className="font-semibold">{code.code}</span>{" "}
                  <span className="font-sans text-xs text-emerald-400">
                    · {code.kind} · {formatTimestamp(code.receivedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button variant="ghost" className="mt-2 px-0" onClick={codes.clear}>
            Hide now
          </Button>
        </div>
      )}

      {showSimulate && (
        <form
          onSubmit={submitPurchase}
          className="mt-5 rounded-xl border border-dashed border-amber-400/40 bg-amber-400/10 p-4"
        >
          <p className="text-sm font-semibold text-amber-100">
            {fallbackActive ? "Simulate purchase (fallback demo)" : "Simulate purchase (demo only)"}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor={`purchase-amount-${card.id}`}>Amount (USD)</Label>
              <Input
                id={`purchase-amount-${card.id}`}
                inputMode="decimal"
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`purchase-merchant-${card.id}`}>Merchant</Label>
              <Input
                id={`purchase-merchant-${card.id}`}
                value={purchaseMerchant}
                onChange={(e) => setPurchaseMerchant(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`purchase-outcome-${card.id}`}>Outcome</Label>
              <Select
                id={`purchase-outcome-${card.id}`}
                value={purchaseOutcome}
                onChange={(e) => setPurchaseOutcome(e.target.value as "approved" | "declined")}
              >
                <option value="approved">Approved</option>
                <option value="declined">Declined</option>
              </Select>
            </div>
          </div>
          <FieldError message={purchaseError} />
          {simulatePurchase.isError && (
            <div className="mt-2">
              <ErrorState error={simulatePurchase.error} />
            </div>
          )}
          {simulatePurchase.isSuccess && (
            <p className="mt-2 text-sm text-amber-200">
              Result: <strong>{simulatePurchase.data.status}</strong>
              {simulatePurchase.data.declineReason ? ` — ${simulatePurchase.data.declineReason}` : ""}
            </p>
          )}
          <Button
            variant="secondary"
            type="submit"
            className="mt-3 w-full sm:w-auto"
            disabled={simulatePurchase.isPending}
          >
            {simulatePurchase.isPending ? "Simulating…" : "Simulate purchase"}
          </Button>
        </form>
      )}

      <div className="mt-5 border-t border-white/10 pt-4">
        <h4 className="text-sm font-semibold text-slate-200">Transactions</h4>
        {transactions.isPending ? (
          <div className="mt-2">
            <LoadingState label="Loading transactions…" />
          </div>
        ) : transactions.isError ? (
          <div className="mt-2">
            <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
          </div>
        ) : (transactions.data ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No transactions yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10 text-sm">
            {transactions.data!.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{tx.description}</p>
                  <p className="text-xs text-slate-500">
                    {formatTimestamp(tx.date)} · {tx.status}
                    {tx.declineReason ? ` · ${tx.declineReason}` : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${
                    tx.amountMinor < 0
                      ? "bg-rose-500/10 text-rose-400"
                      : "bg-emerald-400/10 text-emerald-400"
                  }`}
                >
                  {formatMinor(tx.amountMinor)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
