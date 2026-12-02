import type { MatchingTrade } from "./types";

export interface AccountState {
  usdBalance: number; // in cents
  positions: Record<string, { Yes: number; No: number }>; // marketId -> { Yes, No }
}

export class TradeExecutor {
  /**
   * Purely simulates the balance/position updates for a list of trades.
   * Useful for testing matching engine outcomes before persisting to the DB.
   */
  public static simulateUpdates(
    trades: MatchingTrade[],
    initialAccounts: Record<string, AccountState>
  ): Record<string, AccountState> {
    const accounts = JSON.parse(JSON.stringify(initialAccounts)) as Record<string, AccountState>;

    const getOrCreateAccount = (userId: string): AccountState => {
      if (!accounts[userId]) {
        accounts[userId] = { usdBalance: 0, positions: {} };
      }
      return accounts[userId];
    };

    const getOrCreatePosition = (userId: string, marketId: string) => {
      const acc = getOrCreateAccount(userId);
      if (!acc.positions[marketId]) {
        acc.positions[marketId] = { Yes: 0, No: 0 };
      }
      return acc.positions[marketId];
    };

    for (const trade of trades) {
      const { buyerId, sellerId, marketId, outcome, price, qty, tradeType } = trade;

      if (tradeType === "direct") {
        if (buyerId && sellerId) {
          const buyer = getOrCreateAccount(buyerId);
          const seller = getOrCreateAccount(sellerId);
          const buyerPos = getOrCreatePosition(buyerId, marketId);
          const sellerPos = getOrCreatePosition(sellerId, marketId);

          buyer.usdBalance -= price * qty;
          seller.usdBalance += price * qty;

          if (outcome === "Yes") {
            sellerPos.Yes -= qty;
            buyerPos.Yes += qty;
          } else {
            sellerPos.No -= qty;
            buyerPos.No += qty;
          }
        }
      } else if (tradeType === "split") {
        if (buyerId) {
          const buyer = getOrCreateAccount(buyerId);
          const buyerPos = getOrCreatePosition(buyerId, marketId);

          buyer.usdBalance -= price * qty;
          if (outcome === "Yes") {
            buyerPos.Yes += qty;
          } else {
            buyerPos.No += qty;
          }
        }
      } else if (tradeType === "merge") {
        if (sellerId) {
          const seller = getOrCreateAccount(sellerId);
          const sellerPos = getOrCreatePosition(sellerId, marketId);

          seller.usdBalance += price * qty;
          if (outcome === "Yes") {
            sellerPos.Yes -= qty;
          } else {
            sellerPos.No -= qty;
          }
        }
      }
    }

    return accounts;
  }
}
