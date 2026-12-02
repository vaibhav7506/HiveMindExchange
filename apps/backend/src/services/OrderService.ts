import { db } from "db";
import { UserRepository } from "../repositories/UserRepository";
import { MarketRepository } from "../repositories/MarketRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { TradeRepository } from "../repositories/TradeRepository";
import { PositionRepository } from "../repositories/PositionRepository";
import { OrderBook } from "../matching-engine/OrderBook";
import { OrderMatcher } from "../matching-engine/OrderMatcher";
import type { MatchingOrder } from "../matching-engine/types";
import {
  NotFoundError,
  BadRequestError,
  InsufficientBalanceError,
  InsufficientPositionError,
  UnauthorizedError
} from "../utils/CustomError";

export class OrderService {
  /**
   * Places a limit order, locks collateral, runs the matching engine,
   * updates account balances/positions, and persists trades and order state.
   */
  public static async placeOrder(
    userId: string,
    marketId: string,
    side: "buy" | "sell",
    outcome: "Yes" | "No",
    price: number,
    qty: number
  ): Promise<{ orderId: string; message: string }> {
    if (price < 1 || price > 99) {
      throw new BadRequestError("Price must be between 1 and 99 cents");
    }
    if (qty <= 0) {
      throw new BadRequestError("Quantity must be greater than 0");
    }

    return await db.transaction(async (tx) => {
      // 1. Lock market and user to prevent concurrency issues
      const market = await MarketRepository.findById(marketId, tx);
      if (!market) throw new NotFoundError("Market not found");
      if (market.resolution) throw new BadRequestError("Market is already resolved");

      const user = await UserRepository.findById(userId, tx);
      if (!user) throw new NotFoundError("User not found");

      // 2. Lock collateral up front
      if (side === "buy") {
        const usdRequired = qty * price;
        if (user.usdBalance < usdRequired) {
          throw new InsufficientBalanceError("Insufficient USD balance");
        }
        // Deduct USD balance
        await UserRepository.updateBalance(userId, -usdRequired, tx);
      } else {
        const positionRequired = qty * 100; // stored in cents of a share
        const position = await PositionRepository.findByUserMarketAndType(userId, marketId, outcome, tx);
        if (!position || position.qty < positionRequired) {
          throw new InsufficientPositionError("Insufficient position balance");
        }
        // Deduct positions
        await PositionRepository.updatePosition(userId, marketId, outcome, -positionRequired, tx);
      }

      // 3. Create the taker order record in the DB (initially open)
      const takerOrderDb = await OrderRepository.create({
        marketId,
        userId,
        side,
        outcome,
        price,
        qty,
        remainingQty: qty,
        status: "open"
      }, tx);

      // 4. Fetch open orders for matching
      const openDbOrders = await OrderRepository.findOpenByMarketId(marketId, tx);
      
      // Exclude the taker order we just created from the book to match against it
      const openMatchingOrders: MatchingOrder[] = openDbOrders
        .filter(o => o.id !== takerOrderDb.id)
        .map(o => ({
          id: o.id,
          userId: o.userId,
          marketId: o.marketId,
          side: o.side,
          outcome: o.outcome,
          price: o.price,
          qty: o.qty,
          remainingQty: o.remainingQty,
          status: o.status
        }));

      const takerMatchingOrder: MatchingOrder = {
        id: takerOrderDb.id,
        userId: takerOrderDb.userId,
        marketId: takerOrderDb.marketId,
        side: takerOrderDb.side,
        outcome: takerOrderDb.outcome,
        price: takerOrderDb.price,
        qty: takerOrderDb.qty,
        remainingQty: takerOrderDb.qty,
        status: takerOrderDb.status
      };

      // 5. Construct book and execute match
      const book = new OrderBook(openMatchingOrders);
      const matchResult = OrderMatcher.match(takerMatchingOrder, book);

      // 6. Process match results (trades, maker updates, taker update)
      for (const trade of matchResult.trades) {
        // Create trade row
        await TradeRepository.create({
          marketId: trade.marketId,
          buyerId: trade.buyerId,
          sellerId: trade.sellerId,
          outcome: trade.outcome,
          price: trade.price,
          qty: trade.qty,
          tradeType: trade.tradeType
        }, tx);

        // Apply position and balance updates per trade type
        if (trade.tradeType === "direct") {
          // Buyer gets position
          if (trade.buyerId) {
            await PositionRepository.updatePosition(trade.buyerId, marketId, trade.outcome, trade.qty * 100, tx);
            // Refund buyer if buyer is Taker and paid more than maker's price
            if (trade.buyerId === userId) {
              const refund = trade.qty * (price - trade.price);
              if (refund > 0) {
                await UserRepository.updateBalance(userId, refund, tx);
              }
            }
          }
          // Seller gets USD
          if (trade.sellerId) {
            await UserRepository.updateBalance(trade.sellerId, trade.qty * trade.price, tx);
            // Refund seller if seller is Taker? Sell orders do not pay USD up front, so no USD refund.
          }
        } else if (trade.tradeType === "split") {
          // Both are buyers, system mints YES and NO.
          if (trade.buyerId) {
            await PositionRepository.updatePosition(trade.buyerId, marketId, trade.outcome, trade.qty * 100, tx);
            // Refund taker if they paid more than match price
            if (trade.buyerId === userId) {
              const refund = trade.qty * (price - trade.price);
              if (refund > 0) {
                await UserRepository.updateBalance(userId, refund, tx);
              }
            }
          }
        } else if (trade.tradeType === "merge") {
          // Both are sellers, system burns YES and NO.
          if (trade.sellerId) {
            await UserRepository.updateBalance(trade.sellerId, trade.qty * trade.price, tx);
          }
        }
      }

      // Update maker orders in the DB
      for (const maker of matchResult.makerOrdersToUpdate) {
        await OrderRepository.update(maker.id, {
          remainingQty: maker.remainingQty,
          status: maker.status
        }, tx);
      }

      // Update taker order in the DB
      await OrderRepository.update(takerOrderDb.id, {
        remainingQty: matchResult.takerOrder.remainingQty,
        status: matchResult.takerOrder.status
      }, tx);

      return {
        orderId: takerOrderDb.id,
        message: matchResult.takerOrder.status === "filled"
          ? "Order executed successfully"
          : "Order placed successfully"
      };
    });
  }

  /**
   * Cancels an open or partially filled order, and refunds locked collateral.
   */
  public static async cancelOrder(userId: string, orderId: string): Promise<void> {
    await db.transaction(async (tx) => {
      const order = await OrderRepository.findById(orderId, tx);
      if (!order) {
        throw new NotFoundError("Order not found");
      }
      if (order.userId !== userId) {
        throw new UnauthorizedError("You are not authorized to cancel this order");
      }
      if (order.status === "filled" || order.status === "cancelled") {
        throw new BadRequestError(`Cannot cancel order in status: ${order.status}`);
      }

      // Update order status
      await OrderRepository.update(orderId, {
        status: "cancelled",
        remainingQty: 0
      }, tx);

      // Refund collateral
      if (order.side === "buy") {
        const refundUsd = order.remainingQty * order.price;
        await UserRepository.updateBalance(userId, refundUsd, tx);
      } else {
        const refundPosition = order.remainingQty * 100;
        await PositionRepository.updatePosition(userId, order.marketId, order.outcome, refundPosition, tx);
      }
    });
  }
}
