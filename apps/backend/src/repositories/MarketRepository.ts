import { db, markets } from "db";
import { eq } from "drizzle-orm";

export class MarketRepository {
  private static getClient(tx?: any) {
    return tx || db;
  }

  public static async findAll(tx?: any) {
    const client = this.getClient(tx);
    return client.select().from(markets);
  }

  public static async findById(id: string, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.select().from(markets).where(eq(markets.id, id));
    return result[0] || null;
  }

  public static async updateLmsrState(
    id: string,
    qYes: number,
    qNo: number,
    totalQty: number,
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.update(markets)
      .set({
        lmsrQYes: qYes,
        lmsrQNo: qNo,
        totalQty: totalQty
      })
      .where(eq(markets.id, id))
      .returning();
    return result[0];
  }

  public static async resolveMarket(
    id: string,
    resolution: "Yes" | "No",
    tx?: any
  ) {
    const client = this.getClient(tx);
    const result = await client.update(markets)
      .set({
        resolution: resolution
      })
      .where(eq(markets.id, id))
      .returning();
    return result[0];
  }
}
