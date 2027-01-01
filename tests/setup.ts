import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { resetMockCards } from "../src/services/cards.mock";

// Tests run as a staging backend so card mocks are allowed by default.
beforeEach(() => {
  vi.stubEnv("VITE_STAGING", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetMockCards();
});
