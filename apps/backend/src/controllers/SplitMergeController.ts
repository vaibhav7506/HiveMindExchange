import { SplitService } from "../services/SplitService";
import { MergeService } from "../services/MergeService";
import { BadRequestError } from "../utils/CustomError";

export class SplitMergeController {
  public static async split({ userId, body }: { userId: string; body: { marketId: string; amount: number } }) {
    if (body.amount <= 0) {
      throw new BadRequestError("Amount must be greater than 0");
    }
    await SplitService.split(userId, body.marketId, body.amount);
    return { message: "Split completed successfully" };
  }

  public static async merge({ userId, body }: { userId: string; body: { marketId: string; amount: number } }) {
    if (body.amount <= 0) {
      throw new BadRequestError("Amount must be greater than 0");
    }
    await MergeService.merge(userId, body.marketId, body.amount);
    return { message: "Merge completed successfully" };
  }
}
