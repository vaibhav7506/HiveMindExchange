import { db, positions } from "db";
import { eq, and, sql } from "drizzle-orm";

export class PositionRepository {
  private static getClient(tx?: any) {
    return tx || db;
  }

  public static async findByUser(userId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(positions).where(eq(positions.userId, userId));
  }

  public static async findByUserAndMarket(userId: string, marketId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(positions)
      .where(
        and(
          eq(positions.userId, userId),
          eq(positions.marketId, marketId)
        )
      );
  }

  public static async findByUserMarketAndType(
    userId: string,
    marketId: string,
    type: "Yes" | "No",
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.select().from(positions)
      .where(
        and(
          eq(positions.userId, userId),
          eq(positions.marketId, marketId),
          eq(positions.type, type)
        )
      );
    return result[0] || null;
  }

  public static async updatePosition(
    userId: string,
    marketId: string,
    type: "Yes" | "No",
    qtyChange: number,
    tx?: any
  ) {
    const client = this.getClient(tx);
    
    const result = await client.insert(positions)
      .values({
        userId,
        marketId,
        type,
        qty: qtyChange
      })
      .onConflictDoUpdate({
        target: [positions.userId, positions.marketId, positions.type],
        set: {
          qty: sql`positions.qty + ${qtyChange}`
        }
      })
      .returning();
    
    return result[0];
  }

  public static async deleteByMarketId(marketId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.delete(positions).where(eq(positions.marketId, marketId)).returning();
  }
}
