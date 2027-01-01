import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { subscriptionsService } from "../../../services";
import type { CreateSubscriptionInput } from "../../../types/domain";

export const subscriptionKeys = {
  all: ["subscriptions"] as const,
};

export const useSubscriptions = () =>
  useQuery({
    queryKey: subscriptionKeys.all,
    queryFn: subscriptionsService.list,
  });

export const useCreateSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSubscriptionInput) => subscriptionsService.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.all });
    },
  });
};

export const useAssignCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ subscriptionId, cardId }: { subscriptionId: string; cardId: string }) =>
      subscriptionsService.assignCard(subscriptionId, cardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.all });
    },
  });
};
