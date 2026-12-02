import { db } from "db";
import { UserRepository } from "../repositories/UserRepository";
import { PositionRepository } from "../repositories/PositionRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { InsufficientBalanceError } from "../utils/CustomError";

export class SplitService {
  public static async split(userId: string, marketId: string, amount: number): Promise<void> {
    const amountInCents = Math.round(amount * 100);

    await db.transaction(async (tx) => {
      const user = await UserRepository.findById(userId, tx);
      if (!user || user.usdBalance < amountInCents) {
        throw new InsufficientBalanceError("Insufficient USD balance");
      }

      // Deduct USD balance
      await UserRepository.updateBalance(userId, -amountInCents, tx);

      // Increment YES and NO positions
      await PositionRepository.updatePosition(userId, marketId, "Yes", amountInCents, tx);
      await PositionRepository.updatePosition(userId, marketId, "No", amountInCents, tx);

      // Create a virtual order record for split for historical logs
      await OrderRepository.create({
        marketId,
        userId,
        side: "buy",
        outcome: "Yes",
        price: 0,
        qty: amountInCents,
        remainingQty: 0,
        status: "filled"
      }, tx);
    });
  }
}
