import { SettlementService } from "../services/SettlementService";
import { BadRequestError } from "../utils/CustomError";

export class OracleController {
  public static async resolve({ body }: { body: { marketId: string; resolution: "Yes" | "No" } }) {
    const { marketId, resolution } = body;
    if (!marketId) {
      throw new BadRequestError("Missing marketId");
    }
    if (resolution !== "Yes" && resolution !== "No") {
      throw new BadRequestError("Resolution must be 'Yes' or 'No'");
    }

    await SettlementService.resolve(marketId, resolution);
    return { message: `Market resolved successfully to ${resolution}` };
  }
}
