import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../eden";

export function useBalance(token: string) {
  return useQuery({
    queryKey: ["balance", token],
    queryFn: async () => {
      const data = await api.getBalance(token);
      return data.balance;
    },
    enabled: !!token,
    refetchInterval: 15000, // Refetch every 15 seconds
  });
}

export function usePositions(token: string) {
  return useQuery({
    queryKey: ["positions", token],
    queryFn: async () => {
      const data = await api.getPositions(token);
      return data.positions || [];
    },
    enabled: !!token,
    refetchInterval: 15000,
  });
}

export function useOrderHistory(token: string) {
  return useQuery({
    queryKey: ["orderHistory", token],
    queryFn: async () => {
      const data = await api.getOrderHistory(token);
      return data.history || [];
    },
    enabled: !!token,
  });
}

export function useOnramp() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, amount }: { token: string; amount: number }) => {
      return await api.onramp(token, amount);
    },
    onSuccess: (_, { token }) => {
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
    },
  });
}

export function useOfframp() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, amount }: { token: string; amount: number }) => {
      return await api.offramp(token, amount);
    },
    onSuccess: (_, { token }) => {
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
    },
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, orderData, headers }: { token?: string; orderData: any; headers?: any }) => {
      return await api.placeOrder(token, orderData, headers);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["markets"] });
      queryClient.invalidateQueries({ queryKey: ["positions"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

export function usePlaceAmmTrade() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, tradeData, headers }: { token: string; tradeData: any; headers?: any }) => {
      return await api.placeAmmTrade(token, tradeData, headers);
    },
    onSuccess: (_, { token }) => {
      queryClient.invalidateQueries({ queryKey: ["markets"] });
      queryClient.invalidateQueries({ queryKey: ["positions", token] });
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
      queryClient.invalidateQueries({ queryKey: ["orderHistory", token] });
    },
  });
}

export function useSplitPosition() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, data }: { token: string; data: { marketId: string; amount: number } }) => {
      return await api.splitPosition(token, data);
    },
    onSuccess: (_, { token }) => {
      queryClient.invalidateQueries({ queryKey: ["positions", token] });
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
      queryClient.invalidateQueries({ queryKey: ["orderHistory", token] });
    },
  });
}

export function useMergePosition() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ token, data }: { token: string; data: { marketId: string; amount: number } }) => {
      return await api.mergePosition(token, data);
    },
    onSuccess: (_, { token }) => {
      queryClient.invalidateQueries({ queryKey: ["positions", token] });
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
      queryClient.invalidateQueries({ queryKey: ["orderHistory", token] });
    },
  });
}

export function useResolveMarket() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ marketId, resolution }: { marketId: string; resolution: "Yes" | "No" }) => {
      return await api.triggerOracleResolve(marketId, resolution);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["markets"] });
      queryClient.invalidateQueries({ queryKey: ["positions"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

