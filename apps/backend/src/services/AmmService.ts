import { db } from "db";
import { UserRepository } from "../repositories/UserRepository";
import { MarketRepository } from "../repositories/MarketRepository";
import { PositionRepository } from "../repositories/PositionRepository";
import { TradeRepository } from "../repositories/TradeRepository";
import { calculateBuyCost, calculateSellRevenue } from "../utils/lmsr";
import {
  NotFoundError,
  BadRequestError,
  InsufficientBalanceError,
  InsufficientPositionError
} from "../utils/CustomError";

export class AmmService {
  /**
   * Executes a trade against the LMSR Automated Market Maker (AMM).
   */
  public static async executeTrade(
    userId: string,
    marketId: string,
    side: "yes" | "no",
    type: "buy" | "sell",
    qty: number
  ): Promise<{ message: string; value: number }> {
    if (qty <= 0) {
      throw new BadRequestError("Quantity must be greater than 0");
    }

    const outcome: "Yes" | "No" = side === "yes" ? "Yes" : "No";

    return await db.transaction(async (tx) => {
      const market = await MarketRepository.findById(marketId, tx);
      if (!market) throw new NotFoundError("Market not found");
      if (market.resolution) throw new BadRequestError("Market is already resolved");

      const user = await UserRepository.findById(userId, tx);
      if (!user) throw new NotFoundError("User not found");

      const qYes = market.lmsrQYes;
      const qNo = market.lmsrQNo;
      const b = market.lmsrB;

      if (type === "buy") {
        const costInCents = calculateBuyCost(side, qty, qYes, qNo, b);
        if (user.usdBalance < costInCents) {
          throw new InsufficientBalanceError("Insufficient USD balance for trade");
        }

        // Deduct user USD
        await UserRepository.updateBalance(userId, -costInCents, tx);

        // Update pool outstanding shares
        const newQYes = side === "yes" ? qYes + qty : qYes;
        const newQNo = side === "no" ? qNo + qty : qNo;
        await MarketRepository.updateLmsrState(marketId, newQYes, newQNo, market.totalQty + qty, tx);

        // Credit user position (1 share = 100 units)
        await PositionRepository.updatePosition(userId, marketId, outcome, qty * 100, tx);

        // Record trade history (User is buyer, seller is null for AMM)
        const avgPrice = Math.round(costInCents / qty);
        await TradeRepository.create({
          marketId,
          buyerId: userId,
          sellerId: null,
          outcome,
          price: avgPrice,
          qty,
          tradeType: "direct"
        }, tx);

        return {
          message: "AMM Trade executed successfully",
          value: costInCents / 100 // in USD
        };
      } else {
        // Selling position to the AMM
        const positionRequired = qty * 100;
        const userPos = await PositionRepository.findByUserMarketAndType(userId, marketId, outcome, tx);
        if (!userPos || userPos.qty < positionRequired) {
          throw new InsufficientPositionError("Insufficient position to sell to AMM");
        }

        // Check that pool outstanding shares is not negative after sell
        const poolShares = side === "yes" ? qYes : qNo;
        if (poolShares < qty) {
          throw new BadRequestError("AMM pool has insufficient shares for this sell");
        }

        const revenueInCents = calculateSellRevenue(side, qty, qYes, qNo, b);

        // Deduct user position
        await PositionRepository.updatePosition(userId, marketId, outcome, -positionRequired, tx);

        // Credit user USD balance
        await UserRepository.updateBalance(userId, revenueInCents, tx);

        // Update pool outstanding shares
        const newQYes = side === "yes" ? qYes - qty : qYes;
        const newQNo = side === "no" ? qNo - qty : qNo;
        const nextTotalQty = Math.max(0, market.totalQty - qty);
        await MarketRepository.updateLmsrState(marketId, newQYes, newQNo, nextTotalQty, tx);

        // Record trade history (Seller is user, buyer is null for AMM)
        const avgPrice = Math.round(revenueInCents / qty);
        await TradeRepository.create({
          marketId,
          buyerId: null,
          sellerId: userId,
          outcome,
          price: avgPrice,
          qty,
          tradeType: "direct"
        }, tx);

        return {
          message: "AMM Trade executed successfully",
          value: revenueInCents / 100 // in USD
        };
      }
    });
  }
}
