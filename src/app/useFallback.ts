import { useSyncExternalStore } from "react";
import { isFallbackActive, subscribeFallback } from "../services/fallback";

/** Re-renders when the app enters or leaves mock fallback mode. */
export function useFallbackActive(): boolean {
  return useSyncExternalStore(subscribeFallback, isFallbackActive, () => false);
}
