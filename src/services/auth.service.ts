import type { TokenPairDto, UserDto } from "../types/api";
import type { LoginInput, RegisterInput, TokenPair, User } from "../types/domain";
import { http } from "./http/client";
import { clearSession, readTokens, refreshSession, saveTokens } from "./http/session";

export interface AuthService {
  register(input: RegisterInput): Promise<TokenPair>;
  login(input: LoginInput): Promise<TokenPair>;
  logout(): Promise<void>;
  me(): Promise<User>;
  refresh(): Promise<TokenPair | null>;
}

function toUser(dto: UserDto): User {
  return { id: dto.id, name: dto.name, email: dto.email };
}

function toTokenPair(dto: TokenPairDto): TokenPair {
  return { accessToken: dto.access_token, refreshToken: dto.refresh_token };
}

export const liveAuthService: AuthService = {
  // POST /auth/register returns a token pair (201) and logs the user in.
  async register(input) {
    const dto = await http.post<TokenPairDto>("/auth/register", {
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
    });
    const tokens = toTokenPair(dto);
    saveTokens(tokens);
    return tokens;
  },

  async login(input) {
    const dto = await http.post<TokenPairDto>("/auth/login", {
      email: input.email.trim(),
      password: input.password,
    });
    const tokens = toTokenPair(dto);
    saveTokens(tokens);
    return tokens;
  },

  async logout() {
    const refreshToken = readTokens()?.refreshToken;
    try {
      if (refreshToken) {
        await http.post<void>("/auth/logout", { refresh_token: refreshToken });
      }
    } finally {
      clearSession();
    }
  },

  async me() {
    return toUser(await http.get<UserDto>("/auth/me"));
  },

  refresh() {
    return refreshSession((refreshToken) =>
      http.post<TokenPairDto>("/auth/refresh", { refresh_token: refreshToken }).then(toTokenPair),
    );
  },
};
