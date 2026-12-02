import { UserRepository } from "../repositories/UserRepository";
import { InsufficientBalanceError } from "../utils/CustomError";

export class WalletService {
  public static async getBalance(userId: string): Promise<number> {
    const user = await UserRepository.findById(userId);
    return user ? user.usdBalance : 0;
  }

  public static async onramp(userId: string, amount: number): Promise<number> {
    const amountInCents = Math.round(amount * 100);
    const user = await UserRepository.updateBalance(userId, amountInCents);
    return user.usdBalance;
  }

  public static async offramp(userId: string, amount: number): Promise<number> {
    const amountInCents = Math.round(amount * 100);
    const user = await UserRepository.findById(userId);
    if (!user || user.usdBalance < amountInCents) {
      throw new InsufficientBalanceError("Insufficient USD balance for offramp");
    }
    const updated = await UserRepository.updateBalance(userId, -amountInCents);
    return updated.usdBalance;
  }
}
