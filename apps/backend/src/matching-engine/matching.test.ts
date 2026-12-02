import { describe, test, expect } from "bun:test";
import { OrderBook } from "./OrderBook";
import { OrderMatcher } from "./OrderMatcher";
import { TradeExecutor, type AccountState } from "./TradeExecutor";
import type { MatchingOrder } from "./types";

const marketId = "test-market-uuid";
const userA = "user-a";
const userB = "user-b";
const userC = "user-c";
const userD = "user-d";

function makeOrder(
  id: string,
  userId: string,
  side: "buy" | "sell",
  outcome: "Yes" | "No",
  price: number,
  qty: number
): MatchingOrder {
  return {
    id,
    userId,
    marketId,
    side,
    outcome,
    price,
    qty,
    remainingQty: qty,
    status: "open"
  };
}

describe("Prediction Market Matching Engine - Unit Tests", () => {
  test("1. Basic Direct Match - Buy YES matches Sell YES at maker price", () => {
    // Maker: Sell YES @ 60 for 100 qty
    const maker = makeOrder("maker-1", userB, "sell", "Yes", 60, 100);
    // Taker: Buy YES @ 65 for 100 qty
    const taker = makeOrder("taker-1", userA, "buy", "Yes", 65, 100);

    const book = new OrderBook([maker]);
    const result = OrderMatcher.match(taker, book)!;

    expect(result.trades.length).toBe(1);
    expect(result.trades[0]!.tradeType).toBe("direct");
    expect(result.trades[0]!.buyerId).toBe(userA);
    expect(result.trades[0]!.sellerId).toBe(userB);
    expect(result.trades[0]!.outcome).toBe("Yes");
    expect(result.trades[0]!.price).toBe(60); // matched at maker's price (60)
    expect(result.trades[0]!.qty).toBe(100);

    expect(result.takerOrder!.status).toBe("filled");
    expect(result.takerOrder!.remainingQty).toBe(0);

    expect(result.makerOrdersToUpdate.length).toBe(1);
    expect(result.makerOrdersToUpdate[0]!.id).toBe("maker-1");
    expect(result.makerOrdersToUpdate[0]!.status).toBe("filled");
    expect(result.makerOrdersToUpdate[0]!.remainingQty).toBe(0);
  });

  test("2. Partial Fill - Buy 100 YES, Sell 40 YES => Taker partially filled, Maker fully filled", () => {
    // Maker: Sell YES @ 60 for 40 qty
    const maker = makeOrder("maker-2", userB, "sell", "Yes", 60, 40);
    // Taker: Buy YES @ 60 for 100 qty
    const taker = makeOrder("taker-2", userA, "buy", "Yes", 60, 100);

    const book = new OrderBook([maker]);
    const result = OrderMatcher.match(taker, book);

    expect(result.trades.length).toBe(1);
    expect(result.trades[0]!.qty).toBe(40);
    expect(result.trades[0]!.price).toBe(60);

    expect(result.takerOrder.status).toBe("partially_filled");
    expect(result.takerOrder.remainingQty).toBe(60);

    expect(result.makerOrdersToUpdate.length).toBe(1);
    expect(result.makerOrdersToUpdate[0]!.status).toBe("filled");
    expect(result.makerOrdersToUpdate[0]!.remainingQty).toBe(0);
  });

  test("3. Multiple Matches - Buy 100 YES matches Sell 20, Sell 30, Sell 50 YES", () => {
    // Makers: Sell YES at different prices
    const maker1 = makeOrder("maker-3a", userB, "sell", "Yes", 55, 20);
    const maker2 = makeOrder("maker-3b", userC, "sell", "Yes", 58, 30);
    const maker3 = makeOrder("maker-3c", userD, "sell", "Yes", 60, 50);

    // Taker: Buy YES @ 60 for 100 qty
    const taker = makeOrder("taker-3", userA, "buy", "Yes", 60, 100);

    const book = new OrderBook([maker1, maker2, maker3]);
    const result = OrderMatcher.match(taker, book);

    expect(result.trades.length).toBe(3);
    
    // Check first match (lowest price asks)
    expect(result.trades[0]!.sellerId).toBe(userB);
    expect(result.trades[0]!.price).toBe(55);
    expect(result.trades[0]!.qty).toBe(20);

    // Check second match
    expect(result.trades[1]!.sellerId).toBe(userC);
    expect(result.trades[1]!.price).toBe(58);
    expect(result.trades[1]!.qty).toBe(30);

    // Check third match
    expect(result.trades[2]!.sellerId).toBe(userD);
    expect(result.trades[2]!.price).toBe(60);
    expect(result.trades[2]!.qty).toBe(50);

    // Taker fully filled
    expect(result.takerOrder.status).toBe("filled");
    expect(result.takerOrder.remainingQty).toBe(0);

    // All makers fully filled
    expect(result.makerOrdersToUpdate.length).toBe(3);
    expect(result.makerOrdersToUpdate.every(m => m.status === "filled")).toBe(true);
  });

  test("4. Split Match (Cross-Book) - Buy YES @ 60 matches Buy NO @ 40 => Mints shares", () => {
    // Maker: Buy NO @ 40 for 100 qty
    const maker = makeOrder("maker-4", userB, "buy", "No", 40, 100);
    // Taker: Buy YES @ 60 for 100 qty
    const taker = makeOrder("taker-4", userA, "buy", "Yes", 60, 100);

    const book = new OrderBook([maker]);
    const result = OrderMatcher.match(taker, book);

    // Should produce 2 split trade reports: one for YES buyer, one for NO buyer
    expect(result.trades.length).toBe(2);
    expect(result.trades[0]!.tradeType).toBe("split");
    expect(result.trades[0]!.outcome).toBe("Yes");
    expect(result.trades[0]!.price).toBe(60); // 100 - 40 = 60
    expect(result.trades[0]!.buyerId).toBe(userA);

    expect(result.trades[1]!.tradeType).toBe("split");
    expect(result.trades[1]!.outcome).toBe("No");
    expect(result.trades[1]!.price).toBe(40);
    expect(result.trades[1]!.buyerId).toBe(userB);

    expect(result.takerOrder.status).toBe("filled");
    expect(result.makerOrdersToUpdate[0]!.status).toBe("filled");
  });

  test("5. Merge Match (Cross-Book) - Sell YES @ 40 matches Sell NO @ 60 => Burns shares", () => {
    // Maker: Sell NO @ 60 for 100 qty
    const maker = makeOrder("maker-5", userB, "sell", "No", 60, 100);
    // Taker: Sell YES @ 40 for 100 qty
    const taker = makeOrder("taker-5", userA, "sell", "Yes", 40, 100);

    const book = new OrderBook([maker]);
    const result = OrderMatcher.match(taker, book);

    // Should produce 2 merge trades: burning YES and NO shares to release USD
    expect(result.trades.length).toBe(2);
    expect(result.trades[0]!.tradeType).toBe("merge");
    expect(result.trades[0]!.outcome).toBe("Yes");
    expect(result.trades[0]!.price).toBe(40); // 100 - 60 = 40
    expect(result.trades[0]!.sellerId).toBe(userA);

    expect(result.trades[1]!.tradeType).toBe("merge");
    expect(result.trades[1]!.outcome).toBe("No");
    expect(result.trades[1]!.price).toBe(60);
    expect(result.trades[1]!.sellerId).toBe(userB);

    expect(result.takerOrder.status).toBe("filled");
    expect(result.makerOrdersToUpdate[0]!.status).toBe("filled");
  });

  test("6. No Match - Buy price too low", () => {
    // Maker: Sell YES @ 60 for 100 qty
    const maker = makeOrder("maker-6", userB, "sell", "Yes", 60, 100);
    // Taker: Buy YES @ 55 for 100 qty
    const taker = makeOrder("taker-6", userA, "buy", "Yes", 55, 100);

    const book = new OrderBook([maker]);
    const result = OrderMatcher.match(taker, book);

    expect(result.trades.length).toBe(0);
    expect(result.takerOrder.status).toBe("open");
    expect(result.takerOrder.remainingQty).toBe(100);
  });

  test("7. Balance & Position Updates Simulation - Split Trade", () => {
    const trades = [
      {
        marketId,
        buyerId: userA,
        sellerId: null,
        outcome: "Yes" as const,
        price: 60,
        qty: 100,
        tradeType: "split" as const
      },
      {
        marketId,
        buyerId: userB,
        sellerId: null,
        outcome: "No" as const,
        price: 40,
        qty: 100,
        tradeType: "split" as const
      }
    ];

    const initialAccounts: Record<string, AccountState> = {
      [userA]: { usdBalance: 10000, positions: {} },
      [userB]: { usdBalance: 10000, positions: {} }
    };

    const finalAccounts = TradeExecutor.simulateUpdates(trades, initialAccounts);

    // User A paid 60 * 100 = 6000 cents, got 100 Yes positions
    expect(finalAccounts[userA]!.usdBalance).toBe(4000);
    expect(finalAccounts[userA]!.positions[marketId]!.Yes).toBe(100);
    expect(finalAccounts[userA]!.positions[marketId]!.No).toBe(0);

    // User B paid 40 * 100 = 4000 cents, got 100 No positions
    expect(finalAccounts[userB]!.usdBalance).toBe(6000);
    expect(finalAccounts[userB]!.positions[marketId]!.Yes).toBe(0);
    expect(finalAccounts[userB]!.positions[marketId]!.No).toBe(100);
  });

  test("8. Balance & Position Updates Simulation - Merge Trade", () => {
    const trades = [
      {
        marketId,
        buyerId: null,
        sellerId: userA,
        outcome: "Yes" as const,
        price: 40,
        qty: 100,
        tradeType: "merge" as const
      },
      {
        marketId,
        buyerId: null,
        sellerId: userB,
        outcome: "No" as const,
        price: 60,
        qty: 100,
        tradeType: "merge" as const
      }
    ];

    const initialAccounts: Record<string, AccountState> = {
      [userA]: { usdBalance: 1000, positions: { [marketId]: { Yes: 100, No: 0 } } },
      [userB]: { usdBalance: 1000, positions: { [marketId]: { Yes: 0, No: 100 } } }
    };

    const finalAccounts = TradeExecutor.simulateUpdates(trades, initialAccounts);

    // User A got 40 * 100 = 4000 cents, lost 100 Yes positions
    expect(finalAccounts[userA]?.usdBalance).toBe(5000);
    expect(finalAccounts[userA]?.positions[marketId]?.Yes).toBe(0);

    // User B got 60 * 100 = 6000 cents, lost 100 No positions
    expect(finalAccounts[userB]?.usdBalance).toBe(7000);
    expect(finalAccounts[userB]?.positions[marketId]?.No).toBe(0);
  });
});
