import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../../../components/States";
import { useToast } from "../../../components/Toast";
import { Alert, Badge, Label, PageHeader, Panel, Select } from "../../../components/ui";
import { useCards } from "../../cards/hooks/useCards";
import { formatCalendarDate } from "../../../lib/dates";
import { formatMinor } from "../../../lib/money";
import { isApiError } from "../../../services/http/errors";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { useAssignCard, useSubscriptions } from "../hooks/useSubscriptions";

export function SubscriptionsPage() {
  const subscriptions = useSubscriptions();
  const cards = useCards();
  const assignCard = useAssignCard();
  const toast = useToast();
  const [pendingSubId, setPendingSubId] = useState<string | null>(null);

  if (subscriptions.isPending || cards.isPending) {
    return <LoadingState label="Loading subscriptions…" />;
  }
  if (subscriptions.isError || cards.isError) {
    return (
      <ErrorState
        error={subscriptions.error ?? cards.error}
        onRetry={() => {
          if (subscriptions.isError) void subscriptions.refetch();
          if (cards.isError) void cards.refetch();
        }}
      />
    );
  }

  const items = subscriptions.data ?? [];
  const cardList = cards.data ?? [];

  const handleAssign = async (subscriptionId: string, cardId: string) => {
    if (!cardId) return;
    setPendingSubId(subscriptionId);
    try {
      await assignCard.mutateAsync({ subscriptionId, cardId });
      toast({
        tone: "success",
        title: "Guard card linked",
        message: "This subscription now uses the selected card.",
      });
    } catch {
      // Shown inline below.
    } finally {
      setPendingSubId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Subscriptions"
        subtitle="Track what you pay for and which guard card is attached."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-100">
                Your subscriptions ({items.length})
              </h2>
              {items.length > 0 && (
                <span className="text-xs font-medium text-slate-500">
                  {items.filter((sub) => sub.status !== "cancelled").length} active
                </span>
              )}
            </div>

            {items.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No subscriptions yet">
                  <p>Add a subscription or free trial using the form to get started.</p>
                </EmptyState>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-white/10">
                {items.map((sub) => {
                  const selectedCard = cardList.find((card) => card.id === sub.cardId);
                  const assignFailed =
                    assignCard.isError && assignCard.variables?.subscriptionId === sub.id;
                  return (
                    <li key={sub.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-sm font-bold text-emerald-400 ring-1 ring-emerald-400/20"
                          >
                            {sub.name.trim().charAt(0).toUpperCase() || "S"}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-100">{sub.name}</p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              <Badge tone={sub.status === "active" ? "success" : "neutral"}>
                                {sub.status}
                              </Badge>
                              {sub.isTrial && <Badge tone="info">Free trial</Badge>}
                            </div>
                          </div>
                        </div>
                        <p className="text-right font-semibold text-slate-100">
                          {formatMinor(sub.amountMinor)}
                          <span className="block text-xs font-normal text-slate-500">
                            {sub.isTrial ? "after trial · " : ""}
                            {sub.billingCycle}
                          </span>
                        </p>
                      </div>

                      <p className="mt-3 text-xs text-slate-400">
                        {sub.isTrial ? "Price after trial on " : "Next billing date: "}
                        {formatCalendarDate(sub.nextBillingDate)}
                      </p>

                      <div className="mt-3 w-full max-w-full sm:max-w-xs">
                        <Label htmlFor={`link-${sub.id}`}>Guard card</Label>
                        <Select
                          id={`link-${sub.id}`}
                          value={sub.cardId ?? ""}
                          disabled={pendingSubId === sub.id || cardList.length === 0}
                          onChange={(e) => void handleAssign(sub.id, e.target.value)}
                        >
                          <option value="">
                            {cardList.length === 0 ? "No cards available" : "No card linked"}
                          </option>
                          {cardList.map((card) => (
                            <option key={card.id} value={card.id}>
                              {card.last4 ? `•••• ${card.last4}` : card.id} ({card.status})
                            </option>
                          ))}
                        </Select>
                        {selectedCard && (
                          <p className="mt-1 text-xs text-slate-500">
                            Linked to{" "}
                            {selectedCard.last4 ? `•••• ${selectedCard.last4}` : selectedCard.id}.
                          </p>
                        )}
                        {assignFailed && (
                          <div className="mt-2">
                            <Alert tone="danger">
                              {isApiError(assignCard.error)
                                ? assignCard.error.message
                                : "Could not link the card."}
                            </Alert>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {cardList.length === 0 && (
            <Alert tone="info" title="No guard card yet">
              <p>
                You can still track subscriptions.{" "}
                <Link to="/cards" className="font-semibold underline">
                  Order a card
                </Link>{" "}
                to link one.
              </p>
            </Alert>
          )}
        </div>

        <div className="lg:col-span-2">
          <SubscriptionForm />
        </div>
      </div>
    </>
  );
}
