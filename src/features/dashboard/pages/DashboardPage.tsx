import type { ReactNode } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../../../components/States";
import { Alert, Badge, Button, PageHeader, Panel } from "../../../components/ui";
import { daysUntil, formatCalendarDate } from "../../../lib/dates";
import { formatMinor, toMonthlyMinor } from "../../../lib/money";
import type { User } from "../../../types/domain";
import { useCards } from "../../cards/hooks/useCards";
import { useSubscriptions } from "../../subscriptions/hooks/useSubscriptions";

function StatCard({
  label,
  value,
  hint,
  accent,
  className = "",
}: {
  label: string;
  value: ReactNode;
  hint: ReactNode;
  accent: string;
  className?: string;
}) {
  return (
    <Panel className={`relative overflow-hidden ${className}`}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl ${accent}`}
      />
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Panel>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-lg font-semibold text-slate-900">{children}</h2>;
}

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
      <PageHeader
        title={`Hi, ${user.name}`}
        subtitle="Your subscriptions and guard card at a glance."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          className="sm:col-span-2"
          label="Monthly total"
          value={formatMinor(monthlyTotalMinor)}
          hint={`Yearly plans divided by 12${trials.length > 0 ? "; includes trial prices after the trial ends" : ""}.`}
          accent="bg-indigo-400/25"
        />
        <StatCard
          label="Renewals in 7 days"
          value={renewals.length}
          hint="Active billing dates coming up."
          accent="bg-amber-400/25"
        />
        <StatCard
          label="Free trials"
          value={trials.length}
          hint="Tracked with their price after trial."
          accent="bg-emerald-400/25"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle>Guard card</SectionTitle>
            <Link to="/cards" className="text-sm font-semibold text-indigo-700 hover:underline">
              Manage →
            </Link>
          </div>

          {guardCard ? (
            <div className="mt-4 space-y-3">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-800 p-5 text-white shadow-lg shadow-indigo-900/20">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-indigo-400/25 blur-2xl"
                />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-200">
                      Subora guard card
                    </p>
                    <p className="mt-4 font-mono text-base tracking-[0.16em] sm:text-lg">
                      •••• •••• •••• {guardCard.last4 ?? "????"}
                    </p>
                    <p className="mt-2 text-sm text-indigo-100">
                      Balance{" "}
                      <span className="font-semibold text-white">
                        {formatMinor(guardCard.balanceMinor ?? 0)}
                      </span>
                    </p>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold capitalize text-white ring-1 ring-white/25">
                    {guardCard.status}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Cards start frozen. Unfreeze only when you want a specific charge to go through.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
                No guard card yet. Order one to keep your trials and subscriptions on a card you
                control.
              </div>
              <Link to="/cards" className="inline-block">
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
            <SectionTitle>Upcoming renewals</SectionTitle>
            <Link
              to="/subscriptions"
              className="text-sm font-semibold text-indigo-700 hover:underline"
            >
              All subscriptions →
            </Link>
          </div>

          {subs.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No subscriptions yet">
                <p>Add your first subscription or free trial to see upcoming renewals here.</p>
                <Link
                  to="/subscriptions"
                  className="mt-3 inline-block font-semibold text-indigo-700 hover:underline"
                >
                  Add a subscription
                </Link>
              </EmptyState>
            </div>
          ) : renewals.length === 0 ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              Nothing renews in the next 7 days.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {renewals.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{sub.name}</p>
                    <p className="text-xs text-slate-500">{formatCalendarDate(sub.nextBillingDate)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="warning">{sub.isTrial ? "trial" : sub.billingCycle}</Badge>
                    <span className="font-semibold text-slate-800">{formatMinor(sub.amountMinor)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {trials.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-800">Trials in progress</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {trials.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-indigo-50/60 px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-slate-700">
                      {sub.name}{" "}
                      <span className="text-xs text-slate-500">
                        · {formatCalendarDate(sub.nextBillingDate)}
                      </span>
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
