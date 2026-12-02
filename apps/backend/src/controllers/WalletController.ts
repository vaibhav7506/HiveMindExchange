import { WalletService } from "../services/WalletService";
import { BadRequestError } from "../utils/CustomError";

export class WalletController {
  public static async getBalance({ userId }: { userId: string }) {
    const balance = await WalletService.getBalance(userId);
    return { balance };
  }

  public static async onramp({ userId, body }: { userId: string; body: { amount: number } }) {
    if (body.amount <= 0) {
      throw new BadRequestError("Amount must be greater than 0");
    }
    const balance = await WalletService.onramp(userId, body.amount);
    return { message: "Onramp successful", amount: body.amount, newBalance: balance };
  }

  public static async offramp({ userId, body }: { userId: string; body: { amount: number } }) {
    if (body.amount <= 0) {
      throw new BadRequestError("Amount must be greater than 0");
    }
    const balance = await WalletService.offramp(userId, body.amount);
    return { message: "Offramp successful", amount: body.amount, newBalance: balance };
  }
}
