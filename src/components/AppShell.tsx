import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useLogout } from "../features/auth/hooks/useAuth";
import { env } from "../lib/env";
import { Alert, Button } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/subscriptions", label: "Subscriptions" },
  { to: "/cards", label: "Guard card" },
];

export function AppShell({ userName, children }: { userName: string; children: ReactNode }) {
  const navigate = useNavigate();
  const logout = useLogout();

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

      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/" className="text-lg font-bold tracking-tight text-indigo-700">
            Subora
          </NavLink>

          <div className="order-3 flex w-full gap-1 overflow-x-auto sm:order-2 sm:w-auto">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="order-2 flex items-center gap-3 sm:order-3">
            <span className="hidden text-sm text-slate-600 sm:inline">{userName}</span>
            <Button variant="ghost" onClick={handleLogout} disabled={logout.isPending}>
              {logout.isPending ? "Signing out…" : "Log out"}
            </Button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-16 sm:px-6 sm:py-8">
        {children}

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500">
          <p className="font-medium text-slate-700">Honest limits</p>
          <p className="mt-1">
            Subora does not cancel subscriptions for you. A frozen guard card is meant to stop
            charges, but that behaviour is not yet tested against real providers — do not rely on it
            to block every charge. Loading money onto a card may not be refundable.
          </p>
        </footer>
      </main>
    </div>
  );
}

export function DemoDisclaimer() {
  if (!env.demoMode) return null;
  return (
    <Alert tone="warning" title="Demo mode">
      <p>No real money is used. Payment addresses and checkout links are hidden.</p>
    </Alert>
  );
}
