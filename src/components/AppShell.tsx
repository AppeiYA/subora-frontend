import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useFallbackActive } from "../app/useFallback";
import { useLogout } from "../features/auth/hooks/useAuth";
import { env } from "../lib/env";
import { FallbackBanner } from "./FallbackBanner";
import { Alert, BrandMark, Button } from "./ui";

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75A1.5 1.5 0 0 1 5.25 5.25h4.5a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5v-4.5Zm9 0a1.5 1.5 0 0 1 1.5-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v2.25a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5V6.75Zm-9 8.25a1.5 1.5 0 0 1 1.5-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v2.25a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5v-2.25Zm9-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v3.75a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  );
}

function SubscriptionsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7.5h16M4 12h16M4 16.5h10M6.5 4.5h11A2.5 2.5 0 0 1 20 7v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17V7a2.5 2.5 0 0 1 2.5-2.5Z" />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 8.25A2.25 2.25 0 0 1 6 6h12a2.25 2.25 0 0 1 2.25 2.25v7.5A2.25 2.25 0 0 1 18 18H6a2.25 2.25 0 0 1-2.25-2.25v-7.5Zm0 2.25h16.5M7.5 14.25h3" />
    </svg>
  );
}

const NAV = [
  { to: "/", label: "Dashboard", end: true, icon: DashboardIcon },
  { to: "/subscriptions", label: "Subscriptions", end: false, icon: SubscriptionsIcon },
  { to: "/cards", label: "Guard card", end: false, icon: CardIcon },
];

export function AppShell({ userName, children }: { userName: string; children: ReactNode }) {
  const navigate = useNavigate();
  const logout = useLogout();
  const initial = userName.trim().charAt(0).toUpperCase() || "U";

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen">
      {env.demoMode && (
        <div className="bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          Demo: no real money
        </div>
      )}
      <FallbackBanner />

      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2.5 rounded-xl">
            <BrandMark />
            <span className="text-lg font-bold tracking-tight text-slate-900">Subora</span>
          </NavLink>

          <nav aria-label="Main" className="hidden items-center gap-1 rounded-xl bg-slate-100/80 p-1 sm:flex">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 md:flex">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700"
              >
                {initial}
              </span>
              <span className="max-w-40 truncate text-sm font-medium text-slate-700">{userName}</span>
            </div>
            <Button
              variant="ghost"
              className="px-3 text-sm"
              onClick={handleLogout}
              disabled={logout.isPending}
            >
              {logout.isPending ? "Signing out…" : "Log out"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 sm:py-8 sm:pb-16">
        {children}

        <footer className="mt-12 rounded-2xl border border-slate-200/80 bg-white/70 p-5 text-xs leading-relaxed text-slate-500">
          <p className="font-semibold text-slate-700">Honest limits</p>
          <p className="mt-1">
            Subora does not cancel subscriptions for you. A frozen guard card is meant to stop
            charges, but that behaviour is not yet tested against real providers — do not rely on it
            to block every charge. Loading money onto a card may not be refundable.
          </p>
        </footer>
      </main>

      <nav
        aria-label="Main mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 px-2 py-2.5 text-[11px] font-medium transition ${
                    isActive ? "text-indigo-700" : "text-slate-500 hover:text-slate-800"
                  }`
                }
              >
                <Icon />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function DemoDisclaimer() {
  const fallbackActive = useFallbackActive();
  if (!env.demoMode && !fallbackActive) return null;

  if (fallbackActive) {
    return (
      <Alert tone="warning" title="Fallback demo data">
        <p>
          The backend is not available, so this screen uses in-memory demo data. No real money is
          used. Payment addresses and checkout links are hidden.
        </p>
      </Alert>
    );
  }

  return (
    <Alert tone="warning" title="Demo mode">
      <p>No real money is used. Payment addresses and checkout links are hidden.</p>
    </Alert>
  );
}
