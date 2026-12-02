import { db } from "db";
import { UserRepository } from "../repositories/UserRepository";
import { PositionRepository } from "../repositories/PositionRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { InsufficientPositionError } from "../utils/CustomError";

export class MergeService {
  public static async merge(userId: string, marketId: string, amount: number): Promise<void> {
    const amountInCents = Math.round(amount * 100);

    await db.transaction(async (tx) => {
      const yesPos = await PositionRepository.findByUserMarketAndType(userId, marketId, "Yes", tx);
      const noPos = await PositionRepository.findByUserMarketAndType(userId, marketId, "No", tx);

      if (!yesPos || yesPos.qty < amountInCents || !noPos || noPos.qty < amountInCents) {
        throw new InsufficientPositionError("Insufficient positions for merge");
      }

      // Deduct positions
      await PositionRepository.updatePosition(userId, marketId, "Yes", -amountInCents, tx);
      await PositionRepository.updatePosition(userId, marketId, "No", -amountInCents, tx);

      // Credit USD balance
      await UserRepository.updateBalance(userId, amountInCents, tx);

      // Create a virtual order record for merge
      await OrderRepository.create({
        marketId,
        userId,
        side: "sell",
        outcome: "Yes",
        price: 0,
        qty: amountInCents,
        remainingQty: 0,
        status: "filled"
      }, tx);
    });
  }
}
