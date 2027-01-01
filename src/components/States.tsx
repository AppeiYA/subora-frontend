import type { ReactNode } from "react";
import { isApiError } from "../services/http/errors";
import { Alert, Button, Panel } from "./ui";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <Panel className="flex items-center gap-3 text-sm text-slate-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      <span>{label}</span>
    </Panel>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Panel className="border-dashed bg-white/[0.03] text-center">
      <p className="font-semibold text-slate-200">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-slate-400">{children}</div>}
    </Panel>
  );
}

export function ErrorState({
  error,
  onRetry,
  fallback = "Something went wrong.",
}: {
  error: unknown;
  onRetry?: () => void;
  fallback?: string;
}) {
  const message = isApiError(error) ? error.message : fallback;
  return (
    <Alert tone="danger" title="Could not load">
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-2" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Alert>
  );
}
