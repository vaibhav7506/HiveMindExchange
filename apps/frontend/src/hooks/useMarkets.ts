import { useQuery } from "@tanstack/react-query";
import { api } from "../eden";

export function useMarkets() {
  return useQuery({
    queryKey: ["markets"],
    queryFn: async () => {
      const data = await api.getMarkets();
      return data.markets || [];
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useMarket(marketId: string) {
  return useQuery({
    queryKey: ["market", marketId],
    queryFn: async () => {
      const data = await api.getMarket(marketId);
      return data.market;
    },
    enabled: !!marketId,
  });
}
