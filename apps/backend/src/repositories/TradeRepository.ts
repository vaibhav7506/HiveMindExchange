import { db, trades } from "db";
import { eq, or, desc } from "drizzle-orm";

export class TradeRepository {
  private static getClient(tx?: any) {
    return tx || db;
  }

  public static async create(
    tradeData: {
      id?: string;
      marketId: string;
      buyerId: string | null;
      sellerId: string | null;
      outcome: "Yes" | "No";
      price: number;
      qty: number;
      tradeType: "direct" | "split" | "merge";
    },
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.insert(trades).values(tradeData).returning();
    return result[0];
  }

  public static async findHistoryByUserId(userId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(trades)
      .where(
        or(
          eq(trades.buyerId, userId),
          eq(trades.sellerId, userId)
        )
      )
      .orderBy(desc(trades.executedAt));
  }

  public static async findByMarketId(marketId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(trades)
      .where(eq(trades.marketId, marketId))
      .orderBy(desc(trades.executedAt));
  }
}
