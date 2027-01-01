import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { resetMockAuth } from "../src/services/auth.mock";
import { resetMockCards } from "../src/services/cards.mock";
import { resetFallback } from "../src/services/fallback";
import { resetMockSubscriptions } from "../src/services/subscriptions.mock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetFallback();
  resetMockAuth();
  resetMockSubscriptions();
  resetMockCards();
});
