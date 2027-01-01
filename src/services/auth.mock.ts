import { isValidEmail, isValidName, isValidPassword } from "../lib/validation";
import type { TokenPair, User } from "../types/domain";
import type { AuthService } from "./auth.service";
import { ApiError } from "./http/errors";
import { clearSession, readTokens, saveTokens } from "./http/session";

/**
 * In-memory stand-in for the auth API, used when the backend is unavailable.
 * Accounts live for the current page session only. The demo account works
 * without registering.
 */

export const MOCK_DEMO_EMAIL = "demo@subora.app";
export const MOCK_DEMO_PASSWORD = "Demo1234!";

const DEMO_USER: User = {
  id: "usr_mock_demo",
  name: "Demo User",
  email: MOCK_DEMO_EMAIL,
};

const CURRENT_USER_KEY = "subora.mock_user";

interface MockAccount {
  user: User;
  password: string;
}

let accounts: Map<string, MockAccount> | null = null;
let tokenCounter = 0;

function accountStore(): Map<string, MockAccount> {
  if (!accounts) {
    accounts = new Map([[DEMO_USER.email, { user: DEMO_USER, password: MOCK_DEMO_PASSWORD }]]);
  }
  return accounts;
}

const delay = (ms = import.meta.env.MODE === "test" ? 0 : 150) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function persistUser(user: User): void {
  try {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  } catch {
    // Storage may be unavailable; the in-memory flow still works.
  }
}

export function getMockCurrentUser(): User | null {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    if (
      typeof parsed.id !== "string" ||
      typeof parsed.name !== "string" ||
      typeof parsed.email !== "string"
    ) {
      return null;
    }
    return { id: parsed.id, name: parsed.name, email: parsed.email };
  } catch {
    return null;
  }
}

function issueTokens(user: User): TokenPair {
  tokenCounter += 1;
  return {
    accessToken: `mock.access.${user.id}.${tokenCounter}`,
    refreshToken: `mock.refresh.${user.id}.${tokenCounter}`,
  };
}

/** Clears mock accounts and sessions. Tests call this between cases. */
export function resetMockAuth(): void {
  accounts = null;
  tokenCounter = 0;
  try {
    localStorage.removeItem(CURRENT_USER_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

function validationError(field: string, message: string): ApiError {
  return new ApiError(400, "validation failed", "VALIDATION_ERROR", [{ field, message }]);
}

export const mockAuthService: AuthService = {
  async register(input) {
    await delay();
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();

    if (!isValidName(name)) throw validationError("name", "this field is required");
    if (!isValidEmail(email)) throw validationError("email", "must be a valid email address");
    if (!isValidPassword(input.password)) {
      throw validationError("password", "password does not meet the password rules");
    }
    if (accountStore().has(email)) {
      throw new ApiError(409, "email is already registered");
    }

    const user: User = {
      id: `usr_mock_${accountStore().size + 1}_${Date.now()}`,
      name,
      email,
    };
    accountStore().set(email, { user, password: input.password });
    const tokens = issueTokens(user);
    saveTokens(tokens);
    persistUser(user);
    return tokens;
  },

  async login(input) {
    await delay();
    const email = input.email.trim().toLowerCase();
    const account = accountStore().get(email);
    if (!account || account.password !== input.password) {
      throw new ApiError(401, "invalid email or password");
    }
    const tokens = issueTokens(account.user);
    saveTokens(tokens);
    persistUser(account.user);
    return tokens;
  },

  async logout() {
    await delay();
    clearSession();
    try {
      localStorage.removeItem(CURRENT_USER_KEY);
    } catch {
      // Ignore unavailable storage.
    }
  },

  async me() {
    await delay();
    if (!readTokens()) {
      throw new ApiError(401, "missing or invalid authorization header");
    }
    // A live session that reached fallback mode has no mock user yet; show the
    // demo user instead of signing the visitor out.
    const stored = getMockCurrentUser();
    if (stored) return stored;
    persistUser(DEMO_USER);
    return { ...DEMO_USER };
  },

  async refresh() {
    await delay();
    if (!readTokens()) return null;
    const user = getMockCurrentUser() ?? DEMO_USER;
    const tokens = issueTokens(user);
    saveTokens(tokens);
    persistUser(user);
    return tokens;
  },
};
