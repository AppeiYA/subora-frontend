import { Link, Navigate } from "react-router-dom";
import { BrandMark, Button } from "../../../components/ui";
import { hasSession } from "../../../services/http/session";

const STEPS = [
  {
    number: "01",
    title: "Track every plan",
    body: "Add subscriptions and free trials with their price and next billing date. See one monthly total.",
  },
  {
    number: "02",
    title: "Order a guard card",
    body: "Get a virtual card that starts frozen. Load only the balance you need for the charges you choose.",
  },
  {
    number: "03",
    title: "Unfreeze for one charge",
    body: "Keep the card frozen by default. Unfreeze it only when you want a specific charge to go through.",
  },
];

const FEATURES = [
  {
    title: "Trials in one view",
    body: "See which trials end soon and the price after the trial ends, before the first charge arrives.",
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75v5.25l3.25 2M20.25 12a8.25 8.25 0 1 1-16.5 0 8.25 8.25 0 0 1 16.5 0Z" />
    ),
  },
  {
    title: "Card frozen by default",
    body: "Every guard card starts frozen. Unfreezing shows a warning first so you do not open it by mistake.",
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7.5a4.5 4.5 0 0 0-8.9-.9M7.5 10.5h9A1.5 1.5 0 0 1 18 12v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18v-6a1.5 1.5 0 0 1 1.5-1.5Z" />
    ),
  },
  {
    title: "Clear limits, no surprises",
    body: "Subora shows what it cannot do yet. It does not cancel plans for you, and frozen-card blocking is not proven on every provider.",
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 3.5h.01M10.3 4.2 2.8 17.2A2 2 0 0 0 4.5 20.2h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
    ),
  },
];

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 4.5 4.5L19.5 6.75" />
    </svg>
  );
}

function HeroCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-emerald-400/15 blur-3xl" />
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-950 p-6 shadow-2xl shadow-black/50">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-emerald-400/25 blur-3xl" />
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
            Subora guard card
          </p>
          <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            frozen
          </span>
        </div>
        <p className="mt-8 font-mono text-xl tracking-[0.18em] text-slate-100">•••• •••• •••• 1480</p>
        <div className="mt-6 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">Balance</p>
            <p className="tabular-nums text-2xl font-bold text-slate-50">$25.00</p>
          </div>
          <p className="text-xs text-slate-400">Starts frozen</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur">
          <p className="text-xs text-slate-400">Monthly total</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-slate-50">$64.23</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur">
          <p className="text-xs text-slate-400">Renewals in 7 days</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-amber-300">2</p>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  if (hasSession()) return <Navigate to="/dashboard" replace />;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="fintech-grid pointer-events-none absolute inset-x-0 top-0 h-[620px]" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 rounded-xl">
          <BrandMark />
          <span className="text-lg font-bold tracking-tight text-slate-50">Subora</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/login">
            <Button variant="ghost" className="px-3">
              Log in
            </Button>
          </Link>
          <Link to="/register" className="hidden sm:inline-block">
            <Button className="px-4">Get started</Button>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        <section className="grid items-center gap-12 pb-16 pt-8 sm:pt-14 lg:grid-cols-2 lg:gap-10">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Subscription guard for free trials
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-slate-50 sm:text-5xl">
              Guard your free trials with a card you control.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Subora tracks your trials and subscriptions next to a virtual guard card. The card
              stays frozen until you choose to let a charge through. No more surprise renewals.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link to="/register">
                <Button className="w-full sm:w-auto">Create a free account</Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" className="w-full sm:w-auto">
                  I already have an account
                </Button>
              </Link>
            </div>
            <ul className="mt-7 grid gap-2 text-sm text-slate-400 sm:grid-cols-2">
              {["Frozen by default", "Clear monthly total", "No card cancellation promises", "Trial end dates up front"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckIcon />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HeroCard />
        </section>

        <section aria-labelledby="how-it-works" className="py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">How it works</p>
          <h2 id="how-it-works" className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Three steps to keep trials from turning into charges.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.number} className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 backdrop-blur-sm">
                <p className="tabular-nums text-sm font-semibold text-emerald-400">{step.number}</p>
                <h3 className="mt-3 text-lg font-semibold text-slate-100">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="features" className="py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">Built for control</p>
          <h2 id="features" className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Simple tools that keep money under your hand.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 backdrop-blur-sm">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/25">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
                    {feature.icon}
                  </svg>
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-100">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/15 via-slate-900/80 to-slate-950 p-8 text-center sm:p-12">
          <span aria-hidden="true" className="pointer-events-none absolute -top-20 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl" />
          <h2 className="relative text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Start tracking before the next trial ends.
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
            Create an account in a minute. Add a trial, order a guard card, and keep it frozen until
            you need it.
          </p>
          <div className="relative mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/register">
              <Button className="w-full sm:w-auto">Create an account</Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="w-full sm:w-auto">
                Log in
              </Button>
            </Link>
          </div>
        </section>

        <footer className="mt-12 border-t border-white/10 pt-6 text-xs leading-relaxed text-slate-500">
          <p className="font-semibold text-slate-400">Honest limits</p>
          <p className="mt-1 max-w-3xl">
            Subora does not cancel subscriptions for you. A frozen guard card is meant to stop
            charges, but that behaviour is not yet tested against real providers — do not rely on it
            to block every charge. Loading money onto a card may not be refundable.
          </p>
          <p className="mt-4">© {new Date().getFullYear()} Subora</p>
        </footer>
      </main>
    </div>
  );
}
