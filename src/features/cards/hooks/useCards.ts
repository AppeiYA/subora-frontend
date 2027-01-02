import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cardsService } from "../../../services";
import { isApiError } from "../../../services/http/errors";
import { TERMINAL_ORDER_STATUSES, type CreateOrderInput, type SandboxTransactionInput } from "../../../types/domain";
import { subscriptionKeys } from "../../subscriptions/hooks/useSubscriptions";

export const cardKeys = {
  pricing: ["cards", "pricing"] as const,
  all: ["cards"] as const,
  order: (id: string) => ["cards", "order", id] as const,
  transactions: (id: string) => ["cards", "transactions", id] as const,
};

export const useCardPricing = () =>
  useQuery({
    queryKey: cardKeys.pricing,
    queryFn: cardsService.getPricing,
    staleTime: 300_000,
  });

export const useCards = () =>
  useQuery({
    queryKey: cardKeys.all,
    queryFn: cardsService.listCards,
  });

export const useCreateOrder = () =>
  useMutation({
    mutationFn: (input: CreateOrderInput) => cardsService.createOrder(input),
  });

/** Polls an open order every 5 s; stops on completed/failed/expired/underpaid. */
export const useOrderStatus = (orderId: string | null) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: cardKeys.order(orderId ?? ""),
    queryFn: () => cardsService.getOrder(orderId!),
    enabled: Boolean(orderId),
    refetchInterval: (current) => {
      // Stop polling when the order is final or no longer exists.
      if (isApiError(current.state.error) && current.state.error.status === 404) return false;
      const status = current.state.data?.status;
      return status && TERMINAL_ORDER_STATUSES.includes(status) ? false : 5000;
    },
  });

  const status = query.data?.status;
  useEffect(() => {
    if (status && TERMINAL_ORDER_STATUSES.includes(status)) {
      void queryClient.invalidateQueries({ queryKey: cardKeys.all });
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.all });
    }
  }, [status, queryClient]);

  return query;
};

function useCardStatusMutation(mutate: (cardId: string) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cardId: string) => mutate(cardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cardKeys.all });
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.all });
    },
  });
}

export const useFreezeCard = () => useCardStatusMutation(cardsService.freeze);
export const useUnfreezeCard = () => useCardStatusMutation(cardsService.unfreeze);

export const useCardTransactions = (cardId: string | null) =>
  useQuery({
    queryKey: cardKeys.transactions(cardId ?? ""),
    queryFn: () => cardsService.listTransactions(cardId!),
    enabled: Boolean(cardId),
  });

export const useSimulatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => cardsService.simulatePayment(orderId),
    onSuccess: (_result, orderId) => {
      // Refetch the order now. Polling keeps going until the status is final,
      // and the status hook refreshes cards and subscriptions on a final status.
      void queryClient.invalidateQueries({ queryKey: cardKeys.order(orderId) });
    },
  });
};

export const useSimulatePurchase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, input }: { cardId: string; input: SandboxTransactionInput }) =>
      cardsService.simulatePurchase(cardId, input),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: cardKeys.transactions(variables.cardId) });
      void queryClient.invalidateQueries({ queryKey: cardKeys.all });
    },
  });
};
