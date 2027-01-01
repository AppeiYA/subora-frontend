import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { resetMockAuth } from "../src/services/auth.mock";
import { resetMockCards } from "../src/services/cards.mock";
import { resetFallback } from "../src/services/fallback";
import { resetMockSubscriptions } from "../src/services/subscriptions.mock";

// Tests run as a staging backend so mocks and fallback are allowed by default.
beforeEach(() => {
  vi.stubEnv("VITE_STAGING", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetFallback();
  resetMockAuth();
  resetMockSubscriptions();
  resetMockCards();
});
