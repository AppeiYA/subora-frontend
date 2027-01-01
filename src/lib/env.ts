/**
 * Frontend configuration. There are no secrets here: the backend holds all
 * provider keys and signs its own requests.
 */
function readApiUrl(): string {
  return (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
}

/** True for a local or named staging/test backend origin. */
function looksLikeStaging(url: string): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.includes("staging") ||
      host.includes("test")
    );
  } catch {
    return false;
  }
}

export const env = {
  get apiUrl(): string {
    return readApiUrl();
  },
  apiBasePath: "/api/v1",
  demoMode: __DEMO_MODE__,
  mockCards: import.meta.env.VITE_MOCK_CARDS === "true",
  /** True when the app talks to a staging or test backend (not live production). */
  get staging(): boolean {
    return import.meta.env.VITE_STAGING === "true" || looksLikeStaging(readApiUrl());
  },
  /** Fall back to in-memory demo data when the backend is down. On by default. */
  fallbackEnabled: import.meta.env.VITE_MOCK_FALLBACK !== "false",
} as const;
