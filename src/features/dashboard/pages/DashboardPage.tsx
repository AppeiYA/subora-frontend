import { Link, useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../../../components/States";
import { Alert, Badge, Button, Panel, PageHeader } from "../../../components/ui";
import { daysUntil, formatCalendarDate } from "../../../lib/dates";
import { formatMinor, toMonthlyMinor } from "../../../lib/money";
import type { User } from "../../../types/domain";
import { useCards } from "../../cards/hooks/useCards";
import { useSubscriptions } from "../../subscriptions/hooks/useSubscriptions";

const GUARD_TONE: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  frozen: "success",
  active: "warning",
  pending: "info",
  failed: "danger",
  closed: "danger",
};

export function DashboardPage() {
  const { user } = useOutletContext<{ user: User }>();
  const subscriptions = useSubscriptions();
  const cards = useCards();

  if (subscriptions.isPending || cards.isPending) {
    return <LoadingState label="Loading your dashboard…" />;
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

  const subs = subscriptions.data ?? [];
  const activeSubs = subs.filter((sub) => sub.status !== "cancelled");
  const monthlyTotalMinor = activeSubs.reduce(
    (sum, sub) => sum + toMonthlyMinor(sub.amountMinor, sub.billingCycle),
    0,
  );
  const renewals = activeSubs
    .filter((sub) => {
      const days = daysUntil(sub.nextBillingDate);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));
  const trials = activeSubs.filter((sub) => sub.isTrial);
  const guardCard = cards.data?.[0] ?? null;

  return (
    <>
      <PageHeader title={`Hi, ${user.name}`} subtitle="Your subscriptions and guard card at a glance." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel className="sm:col-span-2">
          <p className="text-sm font-medium text-slate-500">Monthly total</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {formatMinor(monthlyTotalMinor)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Yearly plans divided by 12{trials.length > 0 ? "; includes trial prices after the trial ends" : ""}.
          </p>
        </Panel>

        <Panel>
          <p className="text-sm font-medium text-slate-500">Renewals in 7 days</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{renewals.length}</p>
          <p className="mt-1 text-xs text-slate-500">Active billing dates coming up.</p>
        </Panel>

        <Panel>
          <p className="text-sm font-medium text-slate-500">Free trials</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{trials.length}</p>
          <p className="mt-1 text-xs text-slate-500">Tracked with their price after trial.</p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Guard card</h2>
            <Link to="/cards" className="text-sm font-semibold text-indigo-700 hover:underline">
              Manage →
            </Link>
          </div>

          {guardCard ? (
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <Badge tone={GUARD_TONE[guardCard.status] ?? "neutral"}>{guardCard.status}</Badge>
                {guardCard.last4 && <span className="text-slate-600">•••• {guardCard.last4}</span>}
              </div>
              <p className="text-slate-700">
                Balance: <span className="font-semibold">{formatMinor(guardCard.balanceMinor ?? 0)}</span>
              </p>
              <p className="text-xs text-slate-500">
                Cards start frozen. Unfreeze only when you want a specific charge to go through.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-slate-600">
                No guard card yet. Order one to keep your trials and subscriptions on a card you control.
              </p>
              <Link to="/cards">
                <Button>Go to guard cards</Button>
              </Link>
            </div>
          )}

          <div className="mt-4">
            <Alert tone="warning" title="What this does not do">
              <p>Subora does not cancel subscriptions.</p>
              <p>
                A frozen card is intended to block charges, but that behaviour is not yet tested —
                do not promise or rely on it blocking every charge.
              </p>
            </Alert>
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Upcoming renewals</h2>
            <Link to="/subscriptions" className="text-sm font-semibold text-indigo-700 hover:underline">
              All subscriptions →
            </Link>
          </div>

          {subs.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No subscriptions yet">
                <p>Add your first subscription or free trial to see upcoming renewals here.</p>
                <Link to="/subscriptions" className="mt-3 inline-block font-semibold text-indigo-700 hover:underline">
                  Add a subscription
                </Link>
              </EmptyState>
            </div>
          ) : renewals.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">Nothing renews in the next 7 days.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {renewals.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{sub.name}</p>
                    <p className="text-xs text-slate-500">{formatCalendarDate(sub.nextBillingDate)}</p>
                  </div>
                  <span className="font-semibold text-slate-800">{formatMinor(sub.amountMinor)}</span>
                </li>
              ))}
            </ul>
          )}

          {trials.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-800">Trials in progress</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {trials.map((sub) => (
                  <li key={sub.id} className="flex items-center justify-between gap-3">
                    <span className="text-slate-700">
                      {sub.name} <span className="text-xs text-slate-500">· {formatCalendarDate(sub.nextBillingDate)}</span>
                    </span>
                    <span className="text-xs text-slate-600">
                      After trial: <strong>{formatMinor(sub.amountMinor)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
