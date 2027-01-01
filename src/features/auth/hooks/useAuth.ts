import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authService } from "../../../services";
import { hasSession } from "../../../services/http/session";
import type { LoginInput, RegisterInput } from "../../../types/domain";

export const authKeys = {
  me: ["auth", "me"] as const,
};

export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: authService.me,
    enabled: hasSession(),
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => authService.login(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    // The backend's /auth/register returns a User, not tokens, so sign in right after.
    mutationFn: async (input: RegisterInput) => {
      const user = await authService.register(input);
      await authService.login({ email: input.email, password: input.password });
      return user;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
