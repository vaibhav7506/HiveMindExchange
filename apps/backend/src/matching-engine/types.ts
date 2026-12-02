export interface MatchingOrder {
  id: string;
  userId: string;
  marketId: string;
  side: "buy" | "sell";
  outcome: "Yes" | "No";
  price: number; // in cents, 1-99
  qty: number;
  remainingQty: number;
  status: "open" | "filled" | "partially_filled" | "cancelled";
  createdAt?: Date;
}

export interface MatchingTrade {
  id?: string;
  marketId: string;
  buyerId: string | null; // Nullable for AMM trades
  sellerId: string | null; // Nullable for AMM trades
  outcome: "Yes" | "No";
  price: number; // in cents
  qty: number;
  tradeType: "direct" | "split" | "merge";
}

export interface MatchResult {
  trades: MatchingTrade[];
  makerOrdersToUpdate: MatchingOrder[];
  takerOrder: MatchingOrder;
}
