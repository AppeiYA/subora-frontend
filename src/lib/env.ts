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

/**
 * Card mocks are for demo, staging and test mode only.
 * A live production build never uses them, even if VITE_MOCK_CARDS is set.
 */
function allowsMocks(): boolean {
  return __DEMO_MODE__ || readStaging();
}

function readStaging(): boolean {
  return import.meta.env.VITE_STAGING === "true" || looksLikeStaging(readApiUrl());
}

export const env = {
  get apiUrl(): string {
    return readApiUrl();
  },
  apiBasePath: "/api/v1",
  demoMode: __DEMO_MODE__,
  /** True when the app talks to a staging or test backend (not live production). */
  get staging(): boolean {
    return readStaging();
  },
  /** True only when card mocks are allowed (demo, staging, test). */
  get allowMocks(): boolean {
    return allowsMocks();
  },
  /** Use the in-memory card mock. Ignored on a live production backend. */
  get mockCards(): boolean {
    return import.meta.env.VITE_MOCK_CARDS === "true" && allowsMocks();
  },
} as const;
