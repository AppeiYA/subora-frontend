import { DemoDisclaimer } from "../../../components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "../../../components/States";
import { Alert, PageHeader } from "../../../components/ui";
import { useMe } from "../../auth/hooks/useAuth";
import { useCards } from "../hooks/useCards";
import { CardItem } from "../components/CardItem";
import { OrderPanel } from "../components/OrderPanel";

export function CardsPage() {
  const cards = useCards();
  const me = useMe();

  return (
    <>
      <PageHeader
        title="Guard card"
        subtitle="A virtual card you keep frozen until you want a charge to go through."
      />

      <div className="space-y-4">
        <DemoDisclaimer />
        <Alert tone="warning" title="Honest limits">
          <p>Subora does not cancel subscriptions.</p>
          <p>
            We freeze cards by default, but whether a frozen card blocks every charge is not yet
            tested against real providers. Keep enough balance only for charges you intend to allow,
            and remember that loading money onto a card may not be refundable.
          </p>
        </Alert>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <OrderPanel key={me.data?.id ?? "anonymous"} />
        </div>

        <div className="space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-100">Your cards</h2>
            {cards.data && cards.data.length > 0 && (
              <span className="text-xs font-medium text-slate-500">
                {cards.data.length} {cards.data.length === 1 ? "card" : "cards"}
              </span>
            )}
          </div>
          {cards.isPending ? (
            <LoadingState label="Loading cards…" />
          ) : cards.isError ? (
            <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />
          ) : (cards.data ?? []).length === 0 ? (
            <EmptyState title="No cards yet">
              <p>Order a card on the left. It starts frozen once payment completes.</p>
            </EmptyState>
          ) : (
            cards.data!.map((card) => <CardItem key={card.id} card={card} />)
          )}
        </div>
      </div>
    </>
  );
}
