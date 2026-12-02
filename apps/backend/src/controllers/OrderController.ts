import { OrderService } from "../services/OrderService";
import { AmmService } from "../services/AmmService";
import { PositionRepository } from "../repositories/PositionRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { verifySolanaSignature } from "../utils/signature";
import { BadRequestError, UnauthorizedError } from "../utils/CustomError";

export class OrderController {
  public static async placeOrder({
    userId,
    body,
    headers
  }: {
    userId: string;
    body: {
      marketId: string;
      side: "yes" | "no";
      type: "buy" | "sell";
      price: number;
      qty: number;
    };
    headers: Record<string, string | undefined>;
  }) {
    const { marketId, side, type, price, qty } = body;

    const sig = headers["x-signature"];
    const ts = headers["x-timestamp"];
    const pk = headers["x-public-key"];
    if (sig && ts && pk) {
      const timestampMs = parseInt(ts, 10);
      if (Math.abs(Date.now() - timestampMs) > 5 * 60 * 1000) {
        throw new BadRequestError("Replay prevention: timestamp expired");
      }
      const message = `HiveMind Trade: marketId=${marketId}, side=${side}, qty=${qty}, timestamp=${ts}`;
      if (!verifySolanaSignature(pk, sig, message)) {
        throw new UnauthorizedError("Cryptographic signature verification failed");
      }
    }

    const outcome: "Yes" | "No" = side === "yes" ? "Yes" : "No";
    const result = await OrderService.placeOrder(userId, marketId, type, outcome, price, qty);
    return result;
  }

  public static async cancelOrder({
    userId,
    body
  }: {
    userId: string;
    body: { orderId: string };
  }) {
    await OrderService.cancelOrder(userId, body.orderId);
    return { message: "Order cancelled successfully" };
  }

  public static async placeAmmTrade({
    userId,
    body,
    headers
  }: {
    userId: string;
    body: {
      marketId: string;
      side: "yes" | "no";
      type: "buy" | "sell";
      qty: number;
    };
    headers: Record<string, string | undefined>;
  }) {
    const { marketId, side, type, qty } = body;

    const sig = headers["x-signature"];
    const ts = headers["x-timestamp"];
    const pk = headers["x-public-key"];
    if (sig && ts && pk) {
      const timestampMs = parseInt(ts, 10);
      if (Math.abs(Date.now() - timestampMs) > 5 * 60 * 1000) {
        throw new BadRequestError("Replay prevention: timestamp expired");
      }
      const message = `HiveMind AMM Trade: marketId=${marketId}, side=${side}, type=${type}, qty=${qty}, timestamp=${ts}`;
      if (!verifySolanaSignature(pk, sig, message)) {
        throw new UnauthorizedError("Cryptographic signature verification failed");
      }
    }

    const result = await AmmService.executeTrade(userId, marketId, side, type, qty);
    return result;
  }

  public static async getPositions({ userId }: { userId: string }) {
    const positions = await PositionRepository.findByUser(userId);
    return { positions };
  }

  public static async getOrderHistory({ userId }: { userId: string }) {
    const history = await OrderRepository.findHistoryByUserId(userId);
    return { history };
  }
}
