import { db, users } from "db";
import { eq, sql } from "drizzle-orm";

export class UserRepository {
  private static getClient(tx?: any) {
    return tx || db;
  }

  public static async findById(id: string, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.select().from(users).where(eq(users.id, id));
    return result[0] || null;
  }

  public static async findByAddress(address: string, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.select().from(users).where(eq(users.address, address));
    return result[0] || null;
  }

  public static async create(address: string, startingBalance = 100000, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.insert(users).values({
      address,
      usdBalance: startingBalance
    }).returning();
    return result[0];
  }

  public static async updateBalance(id: string, amountChangeInCents: number, tx?: any) {
    const client = this.getClient(tx);
    const result = await client.update(users)
      .set({
        usdBalance: sql`usd_balance + ${amountChangeInCents}`
      })
      .where(eq(users.id, id))
      .returning();
    return result[0];
  }
}
