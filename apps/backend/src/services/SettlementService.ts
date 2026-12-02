import { db } from "db";
import { MarketRepository } from "../repositories/MarketRepository";
import { PositionRepository } from "../repositories/PositionRepository";
import { UserRepository } from "../repositories/UserRepository";
import { NotFoundError, BadRequestError } from "../utils/CustomError";

export class SettlementService {
  public static async resolve(marketId: string, resolution: "Yes" | "No"): Promise<void> {
    await db.transaction(async (tx) => {
      const market = await MarketRepository.findById(marketId, tx);
      if (!market) {
        throw new NotFoundError("Market not found");
      }
      if (market.resolution) {
        throw new BadRequestError("Market already resolved");
      }

      // Resolve positions: Pay 1 cent per winning unit of position (1 YES unit = 1 cent payout)
      // We retrieve deleted positions to credit winners
      const allPositions = await PositionRepository.deleteByMarketId(marketId, tx);

      for (const pos of allPositions) {
        if (pos.type === resolution && pos.qty > 0) {
          const payout = pos.qty; // 1 unit of position = 1 cent payout
          await UserRepository.updateBalance(pos.userId, payout, tx);
        }
      }

      // Update market resolution state
      await MarketRepository.resolveMarket(marketId, resolution, tx);
    });
  }
}
