/**
 * Frontend configuration. There are no secrets here: the backend holds all
 * provider keys and signs its own requests.
 */
export const env = {
  apiUrl: (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, ""),
  apiBasePath: "/api/v1",
  demoMode: __DEMO_MODE__,
  mockCards: import.meta.env.VITE_MOCK_CARDS === "true",
  /** Fall back to in-memory demo data when the backend is down. On by default. */
  fallbackEnabled: import.meta.env.VITE_MOCK_FALLBACK !== "false",
} as const;
