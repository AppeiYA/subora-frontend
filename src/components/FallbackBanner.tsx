import { useQueryClient } from "@tanstack/react-query";
import { useFallbackActive } from "../app/useFallback";
import { resetFallback } from "../services/fallback";
import { Button } from "./ui";

/**
 * Shown when the backend is unreachable or returns 5xx and the app is running
 * on in-memory demo data. Tells the user clearly that this is not live data.
 */
export function FallbackBanner() {
  const active = useFallbackActive();
  const queryClient = useQueryClient();

  if (!active) return null;

  const retryLive = () => {
    resetFallback();
    queryClient.clear();
    try {
      window.location.reload();
    } catch {
      // Reload is unavailable in some test environments; state is already reset.
    }
  };

  return (
    <div
      role="status"
      className="border-b border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-amber-100"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-sm">
        <p className="leading-snug">
          <strong className="font-semibold">Backend unavailable.</strong>{" "}
          You are seeing demo data. Nothing is saved to the server.
        </p>
        <Button
          variant="secondary"
          className="min-h-9 shrink-0 px-3 py-1.5 text-xs"
          onClick={retryLive}
        >
          Try live again
        </Button>
      </div>
    </div>
  );
}
