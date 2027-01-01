import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { ErrorState, LoadingState } from "../components/States";
import { useMe } from "../features/auth/hooks/useAuth";
import { hasSession, invalidateSession } from "../services/http/session";
import { isApiError } from "../services/http/errors";

/** Loads the current user once and wraps all private screens in the app shell. */
export function ProtectedRoute() {
  const location = useLocation();
  const me = useMe();

  if (!hasSession()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (me.isPending) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState label="Checking your session…" />
      </div>
    );
  }

  if (me.isError) {
    if (isApiError(me.error) && me.error.status === 401) {
      invalidateSession();
      return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <ErrorState
          error={me.error}
          onRetry={() => void me.refetch()}
          fallback="Could not verify your session."
        />
      </div>
    );
  }

  if (!me.data) return <Navigate to="/login" replace />;

  return (
    <AppShell userName={me.data.name}>
      <Outlet context={{ user: me.data }} />
    </AppShell>
  );
}

/** Keeps signed-in users out of the login and register screens. */
export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  if (hasSession()) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
