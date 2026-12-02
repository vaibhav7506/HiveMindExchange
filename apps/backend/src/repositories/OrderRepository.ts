import { db, orders } from "db";
import { eq, and, or, desc } from "drizzle-orm";

export class OrderRepository {
  private static getClient(tx?: any) {
    return tx || db;
  }

  public static async findOpenByMarketId(marketId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(orders).where(
      and(
        eq(orders.marketId, marketId),
        or(
          eq(orders.status, "open"),
          eq(orders.status, "partially_filled")
        )
      )
    );
  }

  public static async findById(id: string, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.select().from(orders).where(eq(orders.id, id));
    return result[0] || null;
  }

  public static async create(
    orderData: {
      id?: string;
      marketId: string;
      userId: string;
      side: "buy" | "sell";
      outcome: "Yes" | "No";
      price: number;
      qty: number;
      remainingQty: number;
      status: "open" | "filled" | "partially_filled" | "cancelled";
    },
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.insert(orders).values(orderData).returning();
    return result[0];
  }

  public static async update(
    id: string,
    updateData: {
      remainingQty?: number;
      status?: "open" | "filled" | "partially_filled" | "cancelled";
    },
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return result[0];
  }

  public static async findHistoryByUserId(userId: string, tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
  }
}
