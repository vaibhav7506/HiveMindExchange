import { MarketRepository } from "../repositories/MarketRepository";
import { NotFoundError, BadRequestError } from "../utils/CustomError";

export class MarketController {
  public static async getMarkets() {
    const markets = await MarketRepository.findAll();
    return { markets };
  }

  public static async getMarket({ query }: { query: { marketId?: string } }) {
    if (!query.marketId) {
      throw new BadRequestError("Missing marketId");
    }
    const market = await MarketRepository.findById(query.marketId);
    if (!market) {
      throw new NotFoundError("Market not found");
    }
    return { market };
  }
}
