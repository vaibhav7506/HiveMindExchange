import { edenTreaty } from "@elysiajs/eden";
import type { Market, Position, OrderHistory } from "./types";

// Create Elysia Eden client with custom fetcher for automatic Privy authentication.
// We cast the generic type to any to prevent monorepo-specific type resolution mismatches
// regarding private Elysia property declarations.
const edenClient = edenTreaty<any>("http://localhost:3000", {
  fetcher: ((input: any, init: any) => {
    const headers = new Headers(init?.headers);

    // Only inject Authorization if not already explicitly provided in the request
    if (!headers.has("Authorization")) {
      let token = typeof window !== "undefined" ? localStorage.getItem("privy:token") : null;
      if (token) {
        try {
          if (token.startsWith('"') && token.endsWith('"')) {
            token = JSON.parse(token);
          }
        } catch (e) {
          // Fallback if parsing fails
        }
      }

      // Fallback to mock token if in mock mode and mock user is present
      if (!token && typeof window !== "undefined") {
        const mockUser = localStorage.getItem("mock_user");
        if (mockUser) {
          try {
            const parsed = JSON.parse(mockUser);
            if (parsed && parsed.wallet && parsed.wallet.address) {
              token = `mock_token_${parsed.wallet.address}`;
            }
          } catch (e) {
            // Ignore parsing errors
          }
        }
      }

      if (token) {
        const authHeader = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
        headers.set("Authorization", authHeader);
      }
    }

    return fetch(input, {
      ...init,
      headers
    });
  }) as typeof fetch
});

export const eden = edenClient as any;

export const api = {
  // Public endpoints
  getMarkets: async (): Promise<{ markets: Market[] }> => {
    const res = await eden.markets.get();
    if (res.error) throw new Error(res.error.value?.message || "Failed to fetch markets");
    return res.data;
  },

  getMarket: async (marketId: string): Promise<{ market: Market }> => {
    const res = await eden.market.get({ $query: { marketId } });
    if (res.error) throw new Error(res.error.value?.message || "Failed to fetch market");
    return res.data;
  },

  // Protected endpoints (require auth token)
  placeOrder: async (
    token: string | undefined,
    orderData: {
      marketId: string;
      side: "yes" | "no";
      type: "buy" | "sell";
      price: number;
      qty: number;
    },
    headers?: Record<string, string>
  ): Promise<any> => {
    const res = await eden.order.post(orderData, {
      headers: {
        ...(token ? { Authorization: token } : {}),
        ...headers
      }
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to place order");
    return res.data;
  },

  placeAmmTrade: async (
    token: string | undefined,
    tradeData: {
      marketId: string;
      side: "yes" | "no";
      type: "buy" | "sell";
      qty: number;
    },
    headers?: Record<string, string>
  ): Promise<any> => {
    const res = await eden["amm/trade"].post(tradeData, {
      headers: {
        ...(token ? { Authorization: token } : {}),
        ...headers
      }
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to execute AMM trade");
    return res.data;
  },

  getBalance: async (token?: string): Promise<{ balance: number }> => {
    const res = await eden.balance.get({
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to fetch balance");
    return res.data;
  },

  getPositions: async (token?: string): Promise<{ positions: Position[] }> => {
    const res = await eden.positions.get({
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to fetch positions");
    return res.data;
  },

  getOrderHistory: async (token?: string): Promise<{ history: OrderHistory[] }> => {
    const res = await eden.history.post({}, {
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to fetch order history");
    return res.data;
  },

  splitPosition: async (
    token: string | undefined,
    data: {
      marketId: string;
      amount: number;
    }
  ): Promise<any> => {
    const res = await eden.split.post(data, {
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to split position");
    return res.data;
  },

  mergePosition: async (
    token: string | undefined,
    data: {
      marketId: string;
      amount: number;
    }
  ): Promise<any> => {
    const res = await eden.merge.post(data, {
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to merge position");
    return res.data;
  },

  onramp: async (token: string | undefined, amount: number): Promise<any> => {
    const res = await eden.onramp.post({ amount }, {
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to process onramp");
    return res.data;
  },

  offramp: async (token: string | undefined, amount: number): Promise<any> => {
    const res = await eden.offramp.post({ amount }, {
      headers: token ? { Authorization: token } : undefined
    });
    if (res.error) throw new Error(res.error.value?.message || "Failed to process offramp");
    return res.data;
  },

  triggerOracleResolve: async (marketId: string, resolution: "Yes" | "No"): Promise<any> => {
    const res = await eden.oracle.resolve.post({ marketId, resolution });
    if (res.error) throw new Error(res.error.value?.message || "Failed to resolve market");
    return res.data;
  }
};